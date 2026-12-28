# AL-Aldo

App do sítio e da lojinha. O plano e as etapas estão em [PLANO.md](PLANO.md).

## Ligar a nuvem
1. Crie um projeto no Supabase, de preferência na região de São Paulo.
2. **Authentication > Users:** crie o usuário do Aldo e **depois** o da Lívia.
3. **Authentication > Sign In / Providers:** ligue *Allow new users to sign up* e desligue *Confirm email*.
4. **SQL Editor:** cole `supabase/instalar.sql` e rode. Deve aparecer Aldo e Lívia.
5. Copie a URL e a chave **pública** para `app/config.js`. Nunca use a `service_role`.
6. Rode `npm run versao` e publique a pasta em uma hospedagem https.

Com `app/config.js` vazio, o app abre em modo teste, só naquele aparelho.

## Instalar
- Aldo: abrir `/aldo/` no Chrome e tocar em Instalar.
- Lívia: abrir `/livia/` no Safari, Compartilhar, Adicionar à Tela de Início. Entrar com a senha **pelo ícone**.

## Mexer no código
- `app/nucleo.js`: contas e regras. `app/banco.js`: celular e nuvem. `app/telas.js`: telas.
- `npm install`, depois `npm test`. Depois de mudar qualquer arquivo do app: `npm run versao`.
- `npm run previa` gera `previa.html`, com dados de exemplo.
