-- Rode depois de criar os dois usuários em Authentication > Users.
-- Troque os e-mails pelos verdadeiros.
insert into public.membros (user_id, nome)
select id, case email when 'aldo@exemplo.com' then 'Aldo' else 'Lívia' end
from auth.users where email in ('aldo@exemplo.com', 'livia@exemplo.com')
on conflict (user_id) do update set nome = excluded.nome;
