# Plano do app do sítio e da lojinha

Um sistema só, com dois ícones: **Aldo** (Android) e **Lívia** (iPhone). Mesmos dados, tela inicial diferente. Instala pelo navegador, sem App Store nem Play Store.

## Etapas
1. **Loja (programada, falta usar nos celulares reais):** vender, fiado, estoque, compras, despesas, lucro, mais vendidos, comprovante sem valor fiscal.
2. **Produção:** leite, ovos, queijo (litros usados e peças feitas), custo do produto próprio.
3. **Animais:** nascimento, compra, venda, vacina, ração.
4. **Banco e maquininhas:** testar conexão por Open Finance (InfinitePay e Mercado Pago). O banco confere a venda já lançada, não cria outra. Plano B: ler o relatório baixado. Testar também o InfiniteTap.
5. **Nota fiscal:** depois de definir com o contador.

## Regras que não mudam
- Tudo é lançamento com código único. Nada é apagado: corrigir é cancelar e lançar de novo.
- Estoque, dívida e lucro são recalculados a partir dos lançamentos.
- Funciona sem internet. O que não foi enviado existe só naquele celular, e a tela avisa.
- Mesma venda lançada pelos dois em até 15 minutos: o app pergunta se é a mesma.
- Senha de banco nunca entra no app.

## Antes do uso de verdade
- [ ] Ligar a nuvem (Supabase) e criar os dois logins
- [ ] Hospedar o app em um endereço https
- [ ] Testar nos dois celulares reais, com e sem internet
- [ ] Definir a cópia de segurança automática da nuvem
- [ ] Cadastrar produtos, custos e as dívidas do caderno
- [ ] Quatro semanas de uso junto com o controle atual

## Perguntas ao contador
- A inscrição estadual é de produtor rural ou de comércio?
- Cobre a revenda de queijo e ovos comprados?
- Já existe certificado digital?

## Entregue depois da vistoria (dez/2026)
- Loja: busca, categorias, filtros, barra de baixo, correções de cancelamento, duplicados e conferências.
- Sítio: animais e grupos, vacina/remédio com retorno, carência do leite, lembretes, calendário do celular.
- Compras: lojas com WhatsApp, preços, lista, mais barato e pedido pronto.

## Ainda não feito
- Aviso com o app fechado (depende do calendário do celular).
- Leite e ovos do dia, produção de queijo, cria/prenhez, estoque de ração.
- Venda com data anterior; contas a pagar com vencimento.
- Teste em celulares reais e com o Supabase de verdade.
