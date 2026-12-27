-- INSTALAÇÃO EM UMA COLADA SÓ
-- Antes: em Authentication > Users, crie primeiro o login do ALDO e depois o da LÍVIA.
-- Depois: cole tudo no SQL Editor e clique em Run.

-- Quem pode usar o app
create table if not exists public.membros (
  user_id uuid primary key references auth.users (id) on delete cascade,
  nome text not null
);

-- Tudo o que acontece na loja. Nunca se altera nem se apaga: corrigir é lançar um "anula".
create table if not exists public.lancamentos (
  id uuid primary key,
  tipo text not null,
  dados jsonb not null,
  criado_em timestamptz not null,
  autor text not null,
  autor_id uuid not null,
  seq bigint not null unique,
  recebido_em timestamptz not null default now()
);
create sequence if not exists public.lancamentos_seq;

-- A nuvem é quem carimba o autor e o número de ordem; o celular não escolhe.
-- A trava faz os números aparecerem na ordem certa, para nenhum celular pular um lançamento.
create or replace function public.carimbar() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(727001);
  new.seq := nextval('public.lancamentos_seq');
  new.autor_id := auth.uid();
  new.autor := (select nome from public.membros where user_id = auth.uid());
  new.recebido_em := now();
  return new;
end $$;
drop trigger if exists carimbar on public.lancamentos;
create trigger carimbar before insert on public.lancamentos for each row execute function public.carimbar();

-- Só membros leem e lançam. Ninguém altera nem apaga.
alter table public.membros enable row level security;
alter table public.lancamentos enable row level security;
revoke all on public.membros, public.lancamentos from anon, authenticated;
grant select on public.membros to authenticated;
grant select, insert on public.lancamentos to authenticated;

drop policy if exists "ver o proprio cadastro" on public.membros;
create policy "ver o proprio cadastro" on public.membros for select to authenticated
  using (user_id = (select auth.uid()));
-- Depois do equipe.sql, as regras por área é que valem.
do $regras$ begin
  if to_regprocedure('public.posso_ler(text,jsonb)') is null then
drop policy if exists "membro le" on public.lancamentos;
create policy "membro le" on public.lancamentos for select to authenticated
  using (exists (select 1 from public.membros m where m.user_id = (select auth.uid())));
drop policy if exists "membro lanca" on public.lancamentos;
create policy "membro lanca" on public.lancamentos for insert to authenticated
  with check (exists (select 1 from public.membros m where m.user_id = (select auth.uid())));
  end if;
end $regras$;

-- Libera os dois logins: o mais antigo é o Aldo, o segundo é a Lívia.
-- Se já houver algum membro, não mexe em nada.
insert into public.membros (user_id, nome)
select id, case ordem when 1 then 'Aldo' else 'Lívia' end
from (select id, row_number() over (order by created_at) as ordem from auth.users) u
where ordem <= 2 and not exists (select 1 from public.membros);

select nome from public.membros order by nome;
