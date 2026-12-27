-- EQUIPE: cadastro pelo app, liberação pelo administrador e permissão por área.
-- Cole tudo no SQL Editor (depois do instalar.sql) e clique em Run. Pode rodar de novo.
-- Quem já estava liberado vira administrador.

do $$ begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'membros' and column_name = 'ativo') then
    alter table public.membros add column admin boolean not null default false, add column areas text[] not null default '{}',
      add column ativo boolean not null default false, add column pedido text not null default '',
      add column email text not null default '';
    update public.membros set admin = true, ativo = true, areas = '{vender,loja,sitio}';
  end if;
end $$;

-- Cadastro novo entra bloqueado, esperando liberação.
create or replace function public.novo_cadastro() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.membros (user_id, email, nome, pedido)
  values (new.id, new.email, left(coalesce(nullif(trim(new.raw_user_meta_data->>'nome'), ''), split_part(new.email, '@', 1)), 40),
    left(coalesce(new.raw_user_meta_data->>'pedido', ''), 60))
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

-- O que cada área enxerga. Dinheiro da loja não vai para o celular de quem é só do sítio.
create or replace function public.posso_ler(tipo text, dados jsonb) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.tenho_area('loja')
    or (public.sou_membro() and (tipo = 'anula'
      or (tipo = 'tarefa' and (not dados ? 'texto' or coalesce(dados->>'para', '') in ('', auth.uid()::text)))))
    or (public.tenho_area('vender') and tipo in ('venda','cliente','recebimento','bonus','encomenda','produto','categoria','ajuste','entrada','producao','config','distintas','animal','animal_mov'))
    or (public.tenho_area('sitio') and (tipo in ('animal','animal_mov','tratamento','lembrete','producao','produto','categoria','item','preco','loja','ajuste','config','distintas')
      or (tipo = 'despesa' and dados->>'area' = 'sitio')))
$$;
-- volatile: o Desfazer precisa enxergar o que veio no mesmo envio.
create or replace function public.posso_lancar(tipo text, dados jsonb) returns boolean
language sql volatile security definer set search_path = '' as $$
  select public.sou_admin() or (public.posso_ler(tipo, dados) and case
    when tipo = 'tarefa' then not dados ?| array['texto','data','hora','prioridade','apagada','mais']
    when tipo = 'anula' then exists (select 1 from public.lancamentos l where l.id::text = posso_lancar.dados->>'alvo' and l.autor_id = auth.uid())
    when tipo = 'config' then public.tenho_area('loja')
    else true end)
$$;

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
create policy "le pela area" on public.lancamentos for select to authenticated using (public.posso_ler(tipo, dados));
drop policy if exists "lanca pela area" on public.lancamentos;
create policy "lanca pela area" on public.lancamentos for insert to authenticated with check (public.posso_lancar(tipo, dados));

select nome, admin, ativo from public.membros order by ativo desc, nome;
