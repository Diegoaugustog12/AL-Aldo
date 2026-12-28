-- EQUIPE: cadastro pelo app, liberação pelo administrador e permissão por área.
-- Cole tudo no SQL Editor (depois do instalar.sql) e clique em Run. Pode rodar de novo.
-- Quem já estava liberado vira administrador.

do $$ begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'membros' and column_name = 'ativo') then
    alter table public.membros add column admin boolean not null default false, add column areas text[] not null default '{}',
      add column ativo boolean not null default false, add column pedido text not null default '',
      add column email text not null default '';
    update public.membros set admin = true, ativo = true, areas = '{vender,estoque,encomendas,dinheiro,producao,animais}';
  end if;
end $$;

-- Convites: o administrador cadastra o e-mail; o código vai no link e impede que outra pessoa use o e-mail.
create table if not exists public.convites (
  email text primary key,
  codigo text not null,
  nome text not null,
  admin boolean not null default false,
  areas text[] not null default '{}',
  criado_em timestamptz not null default now()
);

-- Grupos de trabalho (Obras, Queijaria…): só servem para receber tarefas.
alter table public.membros add column if not exists grupos text[] not null default '{}';
alter table public.convites add column if not exists grupos text[] not null default '{}';
grant update (grupos) on public.membros to authenticated;
create index if not exists lancamentos_tarefa on public.lancamentos ((dados->>'tid'), seq) where tipo = 'tarefa';

-- Com convite certo entra liberado; sem convite entra bloqueado.
create or replace function public.novo_cadastro() returns trigger
language plpgsql security definer set search_path = '' as $$
declare c public.convites;
begin
  delete from public.convites x where x.email = lower(new.email) and x.codigo = new.raw_user_meta_data->>'convite' returning * into c;
  -- Link errado não pode criar login: a pessoa ficaria presa com um e-mail "já usado".
  if coalesce(new.raw_user_meta_data->>'convite', '') <> '' and c.email is null then raise exception 'convite_invalido'; end if;
  insert into public.membros (user_id, email, nome, admin, areas, grupos, ativo)
  values (new.id, new.email, coalesce(c.nome, left(split_part(new.email, '@', 1), 40)),
    coalesce(c.admin, false), coalesce(c.areas, '{}'), coalesce(c.grupos, '{}'), c.email is not null)
  on conflict (user_id) do nothing;
  return new;
end $$;
drop trigger if exists novo_cadastro on auth.users;
create trigger novo_cadastro after insert on auth.users for each row execute function public.novo_cadastro();
insert into public.membros (user_id, nome) select id, left(split_part(email, '@', 1), 40) from auth.users on conflict (user_id) do nothing;

update public.membros m set email = u.email from auth.users u where u.id = m.user_id and m.email = '';

create or replace function public.sou_membro() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.membros where user_id = auth.uid() and ativo) $$;
create or replace function public.sou_admin() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.membros where user_id = auth.uid() and ativo and admin) $$;
create or replace function public.tenho_area(area text) returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.membros where user_id = auth.uid() and ativo and (admin or area = any (areas))) $$;

-- Tarefa é para quem foi marcado: eu, um grupo meu ou todos.
create or replace function public.para_mim(dados jsonb) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.membros m where m.user_id = auth.uid() and m.ativo
    and (dados->>'todos' = 'true' or dados->'pessoas' ? m.user_id::text or dados->>'para' = m.user_id::text or dados->'grupos' ?| m.grupos))
$$;
-- Marcar "feito" não repete o destino: vale o da primeira vez que a tarefa foi lançada.
create or replace function public.minha_tarefa(tid text) returns boolean
language sql volatile security definer set search_path = '' as $$
  select coalesce((select l.autor_id = auth.uid() or public.para_mim(l.dados) from public.lancamentos l
    where l.tipo = 'tarefa' and l.dados->>'tid' = tid and l.dados ? 'texto' order by l.seq limit 1), false) and public.sou_membro()
$$;
-- O que cada permissão enxerga. Os valores da loja só vão para quem precisa deles.
create or replace function public.posso_ler(tipo text, dados jsonb) returns boolean
language sql volatile security definer set search_path = '' as $$
  select case when tipo = 'tarefa' then
    public.sou_admin() or (case when dados ? 'texto' then public.para_mim(dados) else public.minha_tarefa(dados->>'tid') end)
  else public.tenho_area('dinheiro')
    or (public.sou_membro() and tipo = 'anula')
    or (public.tenho_area('vender') and tipo in ('venda','cliente','recebimento','bonus','encomenda','produto','categoria','ajuste','entrada','producao','config','distintas','animal','animal_mov','tratamento'))
    or (public.tenho_area('estoque') and tipo in ('produto','categoria','entrada','ajuste','producao','venda','config','distintas','loja'))
    or (public.tenho_area('encomendas') and tipo in ('encomenda','cliente','venda','recebimento','produto','categoria','entrada','ajuste','producao','config','distintas'))
    or (public.tenho_area('producao') and tipo in ('producao','produto','categoria','ajuste','config','animal','animal_mov','tratamento'))
    or (public.tenho_area('animais') and (tipo in ('animal','animal_mov','tratamento','lembrete','producao','produto','categoria','item','preco','loja','ajuste','config','distintas')
      or (tipo = 'despesa' and dados->>'area' = 'sitio')))
  end
$$;
-- volatile: o Desfazer precisa enxergar o que veio no mesmo envio.
create or replace function public.posso_lancar(tipo text, dados jsonb) returns boolean
language sql volatile security definer set search_path = '' as $$
  select public.sou_admin() or (public.sou_membro() and case
    -- Funcionário cria tarefa só para si ou para o próprio grupo.
    when tipo = 'tarefa' and dados ? 'texto' then
      coalesce(dados->>'todos', '') <> 'true' and not dados ? 'para'
      and coalesce(dados->'pessoas', '[]') <@ jsonb_build_array(auth.uid()::text)
      and coalesce(dados->'grupos', '[]') <@ (select to_jsonb(m.grupos) from public.membros m where m.user_id = auth.uid())
      and not exists (select 1 from public.lancamentos l where l.tipo = 'tarefa' and l.dados->>'tid' = posso_lancar.dados->>'tid' and l.autor_id <> auth.uid())
    -- Nas dos outros, só marca; nas que criou, também muda e apaga.
    when tipo = 'tarefa' then public.minha_tarefa(dados->>'tid') and
      (dados - array['tid','feito','marca'] = '{}'::jsonb or exists (select 1 from public.lancamentos l
        where l.tipo = 'tarefa' and l.dados->>'tid' = posso_lancar.dados->>'tid' and l.dados ? 'texto' and l.autor_id = auth.uid()))
    when not public.posso_ler(tipo, dados) then false
    when tipo = 'anula' then exists (select 1 from public.lancamentos l where l.id::text = posso_lancar.dados->>'alvo' and l.autor_id = auth.uid())
    else public.tenho_area('dinheiro')
      or (public.tenho_area('vender') and (tipo in ('venda','cliente','recebimento','bonus','animal_mov') or (tipo = 'config' and dados ? 'pix')))
      or (public.tenho_area('estoque') and tipo in ('produto','categoria','entrada','ajuste','producao','loja','distintas'))
      or (public.tenho_area('encomendas') and tipo in ('encomenda','cliente','venda','recebimento'))
      or (public.tenho_area('producao') and tipo in ('producao','ajuste','produto','categoria','animal'))
      or (public.tenho_area('animais') and tipo in ('animal','animal_mov','tratamento','lembrete','producao','item','preco','loja','ajuste','despesa','produto','categoria'))
    end)
$$;

alter table public.convites enable row level security;
revoke all on public.convites from anon, authenticated;
grant select, insert, update, delete on public.convites to authenticated;
drop policy if exists "admin cuida dos convites" on public.convites;
create policy "admin cuida dos convites" on public.convites for all to authenticated using (public.sou_admin()) with check (public.sou_admin());

drop policy if exists "ver o proprio cadastro" on public.membros;
create policy "ver o proprio cadastro" on public.membros for select to authenticated
  using (user_id = (select auth.uid()) or public.sou_admin() or (ativo and public.sou_membro()));
drop policy if exists "admin muda a equipe" on public.membros;
create policy "admin muda a equipe" on public.membros for update to authenticated
  using (public.sou_admin() and user_id <> (select auth.uid())) with check (public.sou_admin() and user_id <> (select auth.uid()));
grant update (nome, admin, areas, ativo, pedido) on public.membros to authenticated;

drop policy if exists "membro le" on public.lancamentos;
drop policy if exists "membro lanca" on public.lancamentos;
drop policy if exists "le pela area" on public.lancamentos;
create policy "le pela area" on public.lancamentos for select to authenticated
  using (public.posso_ler(tipo, dados) or (autor_id = (select auth.uid()) and public.sou_membro()));
drop policy if exists "lanca pela area" on public.lancamentos;
create policy "lanca pela area" on public.lancamentos for insert to authenticated with check (public.posso_lancar(tipo, dados));

-- Perfil: o administrador troca e-mail e senha de qualquer pessoa; cada um troca a própria senha.
update public.membros m set email = u.email from auth.users u where u.id = m.user_id and m.email = '';
create or replace function public.mudar_acesso(alvo uuid, novo_email text default null, nova_senha text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare mail text := lower(trim(novo_email));
begin
  if not exists (select 1 from public.membros where user_id = alvo) then raise exception 'sem_permissao'; end if;
  if not coalesce(public.sou_admin() or (alvo = auth.uid() and public.sou_membro() and mail is null), false) then raise exception 'sem_permissao'; end if;
  if mail is not null then
    if mail !~ '^[^@ ]+@[^@ ]+[.][^@ ]+$' then raise exception 'email_invalido'; end if;
    if exists (select 1 from auth.users where lower(email) = mail and id <> alvo) then raise exception 'email_em_uso'; end if;
    update auth.users set email = mail, updated_at = now() where id = alvo;
    update auth.identities set identity_data = jsonb_set(identity_data, '{email}', to_jsonb(mail)), updated_at = now() where user_id = alvo and provider = 'email';
    update public.membros set email = mail where user_id = alvo;
  end if;
  if nova_senha is not null then
    if length(nova_senha) < 6 then raise exception 'senha_curta'; end if;
    update auth.users set encrypted_password = extensions.crypt(nova_senha, extensions.gen_salt('bf')), updated_at = now() where id = alvo;
    -- Quem teve a senha trocada por outra pessoa precisa entrar de novo.
    if alvo <> auth.uid() then delete from auth.sessions where user_id = alvo; end if;
  end if;
end $$;

-- "Zerar e começar de verdade": apaga os lançamentos e avisa os celulares.
create table if not exists public.zeragem (id int primary key default 1 check (id = 1), quando timestamptz not null);
alter table public.zeragem enable row level security;
revoke all on public.zeragem from anon, authenticated;
grant select on public.zeragem to authenticated;
drop policy if exists "membro ve a zeragem" on public.zeragem;
create policy "membro ve a zeragem" on public.zeragem for select to authenticated using (public.sou_membro());
create or replace function public.zerar_tudo() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not coalesce(public.sou_admin(), false) then raise exception 'sem_permissao'; end if;
  delete from public.lancamentos where true;
  insert into public.zeragem (id, quando) values (1, now()) on conflict (id) do update set quando = excluded.quando;
end $$;
revoke all on function public.mudar_acesso(uuid, text, text), public.zerar_tudo() from public, anon;
grant execute on function public.mudar_acesso(uuid, text, text), public.zerar_tudo() to authenticated;

-- Foto do perfil (imagem pequena, cada um muda a própria).
alter table public.membros add column if not exists foto text not null default '';
create or replace function public.salvar_foto(foto text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not coalesce(public.sou_membro(), false) then raise exception 'sem_permissao'; end if;
  if foto <> '' and (length(foto) > 150000 or foto !~ '^data:image/(jpeg|png);base64,[A-Za-z0-9+/=]+$') then raise exception 'foto_invalida'; end if;
  update public.membros set foto = salvar_foto.foto where user_id = auth.uid();
end $$;
revoke all on function public.salvar_foto(text) from public, anon;
grant execute on function public.salvar_foto(text) to authenticated;

-- Arquivar pessoa, apelidos (cada um dá o seu) e excluir conta.
alter table public.membros add column if not exists arquivado boolean not null default false;
grant update (arquivado) on public.membros to authenticated;

create table if not exists public.apelidos (
  dono uuid not null references auth.users (id) on delete cascade,
  alvo uuid not null references auth.users (id) on delete cascade,
  nome text not null check (length(nome) between 1 and 40),
  primary key (dono, alvo)
);
alter table public.apelidos enable row level security;
revoke all on public.apelidos from anon, authenticated;
grant select, insert, update, delete on public.apelidos to authenticated;
drop policy if exists "cada um cuida dos seus apelidos" on public.apelidos;
create policy "cada um cuida dos seus apelidos" on public.apelidos for all to authenticated
  using (dono = (select auth.uid()) and public.sou_membro()) with check (dono = (select auth.uid()) and public.sou_membro());

create or replace function public.excluir_conta(alvo uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.membros where user_id = alvo) then raise exception 'sem_permissao'; end if;
  if not coalesce(public.sou_admin() or alvo = auth.uid(), false) then raise exception 'sem_permissao'; end if;
  if exists (select 1 from public.membros where user_id = alvo and admin and ativo)
     and not exists (select 1 from public.membros where user_id <> alvo and admin and ativo) then raise exception 'ultimo_admin'; end if;
  delete from public.convites where email = (select email from public.membros where user_id = alvo);
  delete from auth.users where id = alvo;
end $$;
revoke all on function public.excluir_conta(uuid) from public, anon;
grant execute on function public.excluir_conta(uuid) to authenticated;

select nome, admin, ativo from public.membros order by ativo desc, nome;
