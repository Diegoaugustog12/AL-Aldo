-- Testa a troca de acesso com as permissões reais e desfaz tudo no fim.
begin;
do $$
declare quem uuid; mail text;
begin
  select m.user_id, u.email into quem, mail from public.membros m join auth.users u on u.id = m.user_id where m.admin and m.ativo limit 1;
  if quem is null then return; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', quem)::text, true);
  perform set_config('request.jwt.claim.sub', quem::text, true);
  perform public.mudar_acesso(quem, mail, 'senha-de-conferencia');
end $$;
rollback;
