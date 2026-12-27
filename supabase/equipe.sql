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

select nome, admin, ativo from public.membros order by ativo desc, nome;
