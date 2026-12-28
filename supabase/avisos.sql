-- Avisos com o app fechado. Rodado pelo GitHub junto com os outros arquivos; pode rodar de novo.
create table if not exists public.avisos_push (
  endpoint text primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  sub jsonb not null
);
-- A chave pública o celular lê; a secreta e o que já foi enviado, só o robô (nenhuma permissão).
create table if not exists public.push_chaves (id int primary key default 1, publica text not null);
create table if not exists public.push_segredo (id int primary key default 1, privada text not null);
create table if not exists public.push_enviados (chave text primary key, em timestamptz not null default now());

alter table public.avisos_push enable row level security;
alter table public.push_chaves enable row level security;
alter table public.push_segredo enable row level security;
alter table public.push_enviados enable row level security;
revoke all on public.avisos_push, public.push_chaves, public.push_segredo, public.push_enviados from anon, authenticated;
grant select on public.push_chaves to authenticated;
drop policy if exists "membro le a chave" on public.push_chaves;
create policy "membro le a chave" on public.push_chaves for select to authenticated using (public.sou_membro());

-- Um celular é de quem entrou por último nele, por isso passa por função.
create or replace function public.guardar_push(dados jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.sou_membro() or coalesce(dados->>'endpoint', '') not like 'https://%' then raise exception 'sem_permissao'; end if;
  insert into public.avisos_push (endpoint, user_id, sub) values (dados->>'endpoint', auth.uid(), dados)
  on conflict (endpoint) do update set user_id = auth.uid(), sub = excluded.sub;
end $$;
revoke all on function public.guardar_push(jsonb) from public, anon;
grant execute on function public.guardar_push(jsonb) to authenticated;
