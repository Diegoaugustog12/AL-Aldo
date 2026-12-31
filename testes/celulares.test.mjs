// Dois celulares de mentira usando o app de verdade: um Android (Aldo) e um iPhone (Lívia).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { globSync, existsSync } from 'node:fs';
import { chromium, devices } from 'playwright';
import { criarBanco, servidor, ALDO, LIVIA } from './nuvem.mjs';

const tipos = { js: 'text/javascript', css: 'text/css', html: 'text/html', png: 'image/png', webmanifest: 'application/manifest+json' };
const site = createServer(async (q, r) => {
  let c = new URL(q.url, 'http://x').pathname; if (c.endsWith('/')) c += 'index.html';
  try {
    const corpo = c === '/app/config.js' ? `export const CONFIG={url:'http://localhost:5601',chave:'publica'};` : await readFile('.' + c);
    r.writeHead(200, { 'Content-Type': tipos[c.split('.').pop()] || 'text/plain' }).end(corpo);
  } catch { r.writeHead(404).end(); }
});
await new Promise((ok) => site.listen(5600, ok));
const db = await criarBanco(), nuvem = await servidor(db, 5601);
const exe = globSync('/opt/pw-browsers/chromium-*/chrome-linux*/chrome').find(existsSync);
const nav = await chromium.launch(exe ? { executablePath: exe } : {});
await mkdir('testes/telas', { recursive: true });
const erros = [];
async function celular(quem, aparelho) {
  const { defaultBrowserType, ...d } = devices[aparelho];
  const ctx = await nav.newContext({ ...d, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' });
  const p = await ctx.newPage(); p.setDefaultTimeout(8000);
  p.on('pageerror', (e) => erros.push(`${quem}: ${e}`));
  await p.goto(`http://localhost:5600/${quem}/`);
  await p.fill('[name=email]', `${quem}@exemplo.com`); await p.fill('[name=senha]', 'senha'); await p.click('text=Entrar >> visible=true');
  await p.waitForSelector('.principal');
  await p.evaluate(() => navigator.serviceWorker.ready);
  return { ctx, p };
}
const A = await celular('aldo', 'Pixel 7'), L = await celular('livia', 'iPhone 13');
// A folga deixa o toque virar lançamento antes de olhar a situação.
const sinal = (p, t) => p.waitForTimeout(300).then(() => p.waitForFunction((x) => document.querySelector('#sinal')?.textContent === x, t));
const inicio = async (p) => { while (await p.locator('.voltar').count()) { const t = await p.textContent('h1'); await p.click('.voltar'); await p.waitForFunction((x) => document.querySelector('h1').textContent !== x, t); } };
const puxar = (p) => p.evaluate(() => dispatchEvent(new Event('online')));
const total = async () => Number((await db.query(`select count(*) n from lancamentos where tipo='venda'`)).rows[0].n);
const abrir = async (p, t) => { await inicio(p); await p.click('#nav [data-tela=areaLoja]'); 
  if (t === 'fiado' || t === 'contas') await p.click(`main .saldo[data-tela=${t}]`); else await p.click(`main [data-tela=${t}]:visible >> nth=0`); };
const noSitio = async (p, t) => { await inicio(p); await p.click('#nav [data-tela=areaSitio]'); await p.click(`main [data-tela=${t}]`); };
const vender = async (p, vezes, forma) => { await inicio(p); await p.click('.principal'); for (let i = 0; i < vezes; i++) await p.locator('.produto .tocar').first().click(); await p.click('.cobrar'); await p.click(`.pagar >> text=${forma}`); if (forma === 'Dinheiro') await p.click('text=Valor exato'); };
const estoque = async (p) => { await abrir(p, 'estoque'); const t = await p.textContent('.lista .valor'); await inicio(p); return t; };

test('do cadastro à venda, com e sem internet', async (t) => {
  await t.test('Lívia cadastra e Aldo recebe', async () => {
    await abrir(L.p, 'estoque'); await L.p.click('text=Novo produto');
    await L.p.fill('[name=nome]', 'Queijo <b>minas</b>'); await L.p.fill('[name=preco]', '35'); await L.p.fill('[name=custo]', '18,00'); await L.p.fill('[name=estoque]', '10');
    await L.p.click('text=Salvar'); await L.p.waitForSelector('text=Salvar receita'); await sinal(L.p, 'Salvo');
    await puxar(A.p);
    await A.p.waitForTimeout(500);
    assert.equal(await estoque(A.p), '10 un');
  });
  await t.test('venda em 3 toques; Desfazer devolve', async () => {
    await vender(A.p, 1, 'Dinheiro'); await A.p.click('.torrada button'); await A.p.waitForSelector('text=Desfeito');
    assert.equal(await estoque(A.p), '10 un');
  });
  await t.test('os dois sem internet: app abre, vende e guarda', async () => {
    await sinal(A.p, 'Salvo');
    const antes = await total();
    // O Chrome de teste deixa passar pedidos com service worker, então a rede também cai do lado de lá.
    nuvem.estado.semRede.add(ALDO).add(LIVIA);
    await A.ctx.setOffline(true); await L.ctx.setOffline(true);
    await A.p.reload(); await L.p.reload(); await A.p.waitForSelector('.principal'); await L.p.waitForSelector('.principal');
    await vender(A.p, 2, 'Pix'); await sinal(A.p, '1 esperando');
    await vender(L.p, 3, 'Fiado'); await L.p.fill('dialog [name=nome]', 'João'); await L.p.click('text=Vender para cliente novo'); await L.p.click('text=Confirmar fiado'); await sinal(L.p, '2 esperando');
    await A.p.reload(); await sinal(A.p, '1 esperando');
    assert.equal(await total(), antes);
  });
  await t.test('internet volta, resposta se perde no caminho: reenvia sem duplicar', async () => {
    const antes = await total();
    nuvem.estado.perderResposta = 1;
    nuvem.estado.semRede.delete(ALDO); await A.ctx.setOffline(false); await A.p.waitForTimeout(800); await puxar(A.p); await sinal(A.p, 'Salvo');
    nuvem.estado.semRede.delete(LIVIA); nuvem.estado.vencer.add(LIVIA); // login da Lívia vence nesse meio-tempo
    await L.ctx.setOffline(false); await puxar(L.p); await sinal(L.p, 'Salvo');
    await puxar(A.p); await A.p.waitForTimeout(500);
    assert.equal(await total(), antes + 2);
    assert.equal(await estoque(A.p), '5 un'); assert.equal(await estoque(L.p), '5 un');
    await abrir(A.p, 'fiado'); assert.match(await A.p.textContent('main'), /João.*105,00/s); await inicio(A.p);
  });
  await t.test('mesma venda lançada pelos dois vira pergunta, e a resposta vale nos dois', async () => {
    await vender(A.p, 1, 'Dinheiro'); await sinal(A.p, 'Salvo'); await vender(L.p, 1, 'Pix'); await sinal(L.p, 'Salvo');
    await inicio(L.p); await L.p.click('button:has-text("É a mesma")'); await sinal(L.p, 'Salvo');
    await puxar(A.p); await A.p.waitForTimeout(500);
    assert.equal(await estoque(A.p), '4 un'); assert.equal(await A.p.locator('text=É a mesma venda?').count(), 0);
  });
  await t.test('receber parte do fiado, cartão e pagar conta', async () => {
    await abrir(L.p, 'fiado'); await L.p.click('.dobra summary'); await L.p.click('text="Recebi"');
    await L.p.fill('dialog [name=valor]', 'abc'); await L.p.click('dialog >> text="Receber"'); await L.p.waitForSelector('dialog .torrada >> text=Confira');
    await L.p.fill('dialog [name=valor]', '50'); await L.p.click('dialog >> text="Receber"'); await L.p.waitForFunction(() => /55,00/.test(document.querySelector('.grande').textContent));
    await vender(L.p, 1, 'Cartão'); await L.p.click('text=InfinitePay');
    await abrir(L.p, 'estoque'); await L.p.click('.lista button'); await L.p.click('text=Chegou mais');
    await L.p.check('[name=origem][value=compra]'); await L.p.fill('[name=qtd]', '4'); await L.p.fill('[name=valor]', '80'); await L.p.check('[name=forma][value=depois]'); await L.p.click('text=Salvar');
    await abrir(L.p, 'contas'); await L.p.click('text=toque para pagar'); await L.p.click('text=Já paguei');
    await L.p.waitForSelector('text=Nenhuma conta em aberto'); await abrir(L.p, 'dinheiro');
    await L.p.waitForFunction(() => /Saiu\s*R\$\s80,00/.test(document.querySelector('main').textContent.replace(/\u00a0/g, ' ')));
    assert.equal(await L.p.locator('text=toque para pagar').count(), 0);
  });
  await t.test('sítio: animal, vacina com lembrete, preços e pedido chegam no outro celular', async () => {
    await noSitio(A.p, 'animais'); await A.p.click('text=Cadastrar animal');
    await A.p.fill('[name=nome]', 'Mimosa'); await A.p.click('text=Salvar'); await A.p.waitForSelector('.busca');
    await noSitio(A.p, 'lembretes'); await A.p.click('text=Dei vacina ou remédio'); await A.p.fill('[name=remedio]', 'Vermífugo'); await A.p.getByRole('checkbox', { name: 'Mimosa' }).check();
    await A.p.getByRole('radio', { name: '15 dias' }).check(); await A.p.click('button:has-text("Salvar")');
    await A.p.click('dialog >> button:has-text("Voltar")'); await A.p.waitForSelector('text=Repetir Vermífugo');
    await noSitio(A.p, 'lista'); await A.p.click('.abas >> text=Fornecedores'); await A.p.click('text=Cadastrar fornecedor');
    await A.p.fill('[name=nome]', 'Agro Um'); await A.p.fill('[name=tel]', '(24) 99999-0000'); await A.p.click('button:has-text("Salvar")');
    await A.p.click('.abas >> text=Preços'); await A.p.click('text=Anotar um preço'); await A.p.fill('[name=nome]', 'Ração'); await A.p.getByRole('radio', { name: 'quilo' }).check(); await A.p.fill('[name=tam]', '25'); await A.p.fill('[name=preco]', '68'); await A.p.click('button:has-text("Salvar")');
    await A.p.click('.abas >> text=Lista'); await A.p.click('.lista button:has-text("Ração")'); await A.p.fill('dialog [name=qtd]', '40'); await A.p.click('dialog >> button.botao:text-is("Pôr na lista")');
    await A.p.click('text=Ver pedido para o WhatsApp');
    const link = decodeURIComponent(await A.p.getAttribute('#zap', 'href'));
    assert.match(link, /wa\.me\/5524999990000/); assert.match(link, /Ração: 2 x 25 kg/);
    await A.p.click('dialog >> button:has-text("Voltar")'); await sinal(A.p, 'Salvo');
    await puxar(L.p); await L.p.waitForTimeout(600); await noSitio(L.p, 'lembretes');
    await L.p.waitForSelector('text=Repetir Vermífugo');
  });
  await t.test('produção, parto, conta com vencimento, venda de outro dia e comprovante', async () => {
    await abrir(L.p, 'estoque'); await L.p.click('text=Novo produto'); await L.p.fill('[name=nome]', 'Leite da roça');
    await L.p.click('summary:has-text("Categoria")'); await L.p.getByRole('radio', { name: 'Leite', exact: true }).check(); await L.p.getByRole('radio', { name: 'litro' }).check();
    await L.p.fill('[name=preco]', '6'); await L.p.click('text=Salvar'); await L.p.waitForSelector('text=Leite da roça');
    await inicio(L.p); await L.p.click('#nav [data-tela=areaSitio]');
    await L.p.click('main button:has-text("Tirei leite")'); await L.p.fill('dialog [name=qtd]', '25'); await L.p.click('dialog >> button.botao:text-is("Salvar")');
    await noSitio(L.p, 'producao');
    await L.p.waitForSelector('main >> text=25 L · 25 L');
    await noSitio(L.p, 'animais'); await L.p.click('.lista button:has-text("Mimosa")'); await L.p.click('text=Cobriu ou inseminou');
    await L.p.click('dialog >> button.botao:text-is("Salvar")'); await L.p.waitForSelector('dialog >> text=Avisar no celular');
    await L.p.click('dialog >> button:has-text("Voltar")'); await L.p.waitForSelector('text=Prenhe');
    await L.p.click('button:has-text("Pariu")'); await L.p.click('dialog >> button:has-text("Voltar")'); await L.p.waitForSelector('text=Cobriu ou inseminou');
    await abrir(L.p, 'contas'); await L.p.click('text=Nova conta para pagar'); await L.p.fill('dialog [name=descricao]', 'Luz'); await L.p.fill('dialog [name=valor]', '120');
    await L.p.fill('dialog [name=vence]', '2030-01-10'); await L.p.click('dialog >> button.botao:text-is("Salvar")'); await L.p.waitForSelector('text=vence 10/01/2030');
    await inicio(L.p); await L.p.click('.principal'); await L.p.click('.produto:has-text("Leite da roça") .tocar'); await L.p.click('.cobrar'); await L.p.click('button:text-is("Hoje")');
    await L.p.fill('dialog [name=dia]', '2020-05-05'); await L.p.click('dialog >> button.botao:text-is("Pronto")'); await L.p.waitForSelector('text=Dia 05/05');
    await L.p.click('.pagar >> text=Dinheiro'); await L.p.click('text=Valor exato'); await L.p.waitForSelector('text=Mandar comprovante');
    await inicio(L.p); await sinal(L.p, 'Salvo');
  });
  await t.test('extrato mostra o que entrou, o que saiu, a receber e a pagar', async () => {
    await abrir(L.p, 'extrato');
    await L.p.waitForSelector('.saldo >> text=A receber'); await L.p.waitForSelector('.saldo >> text=A pagar');
    await L.p.click('.filtros >> text=Saiu');
    assert.equal(await L.p.locator('.lista button:visible .barato').count(), 0);
    await L.p.click('.saldo:has-text("A pagar")'); await L.p.waitForSelector('text=Total a pagar');
  });
  await t.test('cada um fixa os próprios atalhos, e eles ficam depois de reabrir', async () => {
    await inicio(A.p); await A.p.click('text=Mudar'); await A.p.getByRole('checkbox', { name: 'Gastei' }).uncheck(); await A.p.getByRole('checkbox', { name: 'Animais' }).check();
    await A.p.click('dialog >> button.botao:text-is("Salvar")'); await A.p.reload(); await A.p.waitForSelector('.atalhos >> text=Animais');
    assert.equal(await A.p.locator('.atalhos >> text=Gastei').count(), 0);
  });
  await t.test('clientes: achar pela Loja, cadastrar e procurar', async () => {
    await inicio(A.p); await A.p.click('#nav [data-tela=areaLoja]'); await A.p.click('main .blocos [data-tela=fiado]');
    await A.p.click('text=+ Cadastrar cliente'); await A.p.fill('dialog [name=nome]', 'Zulmira'); await A.p.click('dialog >> button:has-text("Salvar")');
    await A.p.waitForSelector('main summary >> text=Zulmira');
    await A.p.fill('main input[type=search]', 'zul'); assert.equal(await A.p.locator('main details.dobra:visible').count(), 1);
    await A.p.screenshot({ path: '/tmp/cl.png' });
    await A.p.fill('main input[type=search]', '');
  });

  await t.test('segurar: cliente arquivado sai da lista e volta', async () => {
    await inicio(A.p); await A.p.click('#nav [data-tela=areaLoja]'); await A.p.click('main .blocos [data-tela=fiado]');
    const linha = A.p.locator('main summary [data-segurar]:has-text("Zulmira")'), c = await linha.boundingBox();
    await A.p.mouse.move(c.x + 20, c.y + 10); await A.p.mouse.down(); await A.p.waitForTimeout(700); await A.p.mouse.up();
    await A.p.click('dialog >> button:has-text("Arquivar")'); await A.p.click('summary:has-text("Arquivados")');
    await A.p.click('[data-a=itemVoltar]:has-text("Zulmira")'); await linha.waitFor();
  });

  await t.test('retirada: com motivo e sem, aparece detalhada no fechamento e não mexe no lucro', async () => {
    const abrirR = async () => { await inicio(A.p); await A.p.click('#nav [data-tela=areaLoja]'); await A.p.click('main [data-tela=retirada]'); };
    await abrirR(); await A.p.fill('[name=valor]', '30'); await A.p.click('main summary'); await A.p.getByRole('radio', { name: 'Lanche' }).check(); await A.p.click('button:has-text("Salvar")');
    await A.p.waitForSelector('text=Retirada anotada');
    await abrirR(); await A.p.fill('[name=valor]', '12'); await A.p.click('button:has-text("Salvar")'); await A.p.waitForSelector('main [data-tela=fechamento]');
    await A.p.click('main [data-tela=fechamento]'); await A.p.click('summary:has-text("Retiradas pessoais")');
    const txt = await A.p.textContent('main');
    assert.match(txt, /Retiradas pessoais\s*R\$\s*42,00/); assert.match(txt, /Lanche/); assert.match(txt, /Sem categoria/);
    await abrirR(); await A.p.click('main summary'); await A.p.click('main label:has-text("+ Adicionar")'); await A.p.fill('[name=novoMotivo]', 'Feira'); await A.p.fill('[name=valor]', '5'); await A.p.click('button:has-text("Salvar")'); await A.p.waitForSelector('main [data-tela=retirada]');
    await abrirR(); await A.p.click('main summary');
    const ficha = A.p.locator('main .fichas label:has-text("Feira")'), caixa = await ficha.boundingBox();
    await A.p.mouse.move(caixa.x + 10, caixa.y + 10); await A.p.mouse.down(); await A.p.waitForTimeout(700); await A.p.mouse.up();
    await A.p.click('dialog.menu-cat >> button:has-text("Excluir")');
    await ficha.waitFor({ state: 'detached' });
    await A.p.screenshot({ path: '/tmp/re.png', fullPage: true });
  });

  await t.test('queijo em lote e estoque mínimo', async () => {
    await inicio(A.p); await A.p.click('#nav [data-tela=areaLoja]'); await A.p.click('main [data-a=produzir][data-id=queijo]');
    if (!(await A.p.locator('dialog [name^=q_]').count())) {
      await A.p.click('dialog >> text=+ Outro queijo').catch(() => A.p.click('dialog >> text=Cadastrar produto'));
    }
    for (const nome of ['Queijo grande', 'Queijo pequeno']) {
      await A.p.click('dialog >> text=+ Outro queijo'); await A.p.fill('dialog [name=nome]', nome); await A.p.click('dialog >> button:has-text("Criar")');
      await A.p.waitForSelector(`dialog >> text=${nome}`);
    }
    await A.p.locator('dialog label:has-text("Queijo grande") input').fill('5'); await A.p.locator('dialog label:has-text("Queijo pequeno") input').fill('2');
    await A.p.click('dialog >> button:has-text("Salvar")'); await A.p.waitForSelector('text=Queijos anotados');
    await inicio(A.p); await A.p.click('#nav [data-tela=areaLoja]'); await A.p.click('main [data-tela=estoque]:visible >> nth=0');
    await A.p.click('main .lista button:has-text("Queijo grande")'); await A.p.click('text=Pôr estoque mínimo'); await A.p.fill('dialog [name=minimo]', '10'); await A.p.click('dialog >> button:has-text("Salvar")');
    await A.p.waitForSelector('text=Estoque baixo');
    await inicio(A.p); await A.p.waitForSelector('text=Estoque muito baixo: Queijo grande');
    await A.p.screenshot({ path: '/tmp/mi.png' });
  });

  await t.test('animal: grupo e aviso de 8 em 8 horas', async () => {
    await noSitio(A.p, 'animais'); await A.p.click('text=Cadastrar animal'); await A.p.fill('[name=nome]', 'Estrela');
    await A.p.click('summary:has-text("Grupo")'); await A.p.click('main label:has-text("Curral 1")'); await A.p.click('text=Salvar'); await A.p.waitForSelector('text=Estrela');
    await A.p.click('main .lista button:has-text("Estrela")'); await A.p.click('text=Anotar aviso ou observação');
    await A.p.click('dialog summary'); await A.p.click('dialog label:has-text("Dar remédio")'); await A.p.fill('dialog [name=nota]', 'Antibiótico');
    await A.p.click('dialog label:has-text("8 em 8 h")'); await A.p.click('dialog >> button:has-text("Salvar")');
    await A.p.waitForSelector('text=Dar remédio: Estrela'); await A.p.waitForSelector('text=de 8 em 8 horas');
    await A.p.click('main .carta button:has-text("Feito")'); await A.p.waitForSelector('text=Próximo:');
    await A.p.screenshot({ path: '/tmp/av.png' });
  });

  await t.test('tarefa que se repete com dois horários', async () => {
    await inicio(A.p); await noSitio(A.p, 'tarefas'); await A.p.click('main >> text=Nova tarefa');
    await A.p.fill('[name=texto]', 'Aplicar remédio');
    await A.p.click('summary:has-text("Para quem")'); await A.p.screenshot({ path: '/tmp/novatarefa.png', fullPage: true });
    await A.p.fill('[name=hora]', '15:00'); await A.p.click('text=+ Outro horário'); await A.p.locator('[name=hora]').nth(1).fill('18:00');
    await A.p.click('main label:has-text("A cada X dias")'); await A.p.fill('[name=repDias]', '3'); await A.p.click('button.botao:text-is("Salvar"):visible');
    await A.p.waitForSelector('#porCalendario'); await A.p.keyboard.press('Escape'); await A.p.waitForSelector('#porCalendario', { state: 'hidden' });
    const t = A.p.locator('main .tarefa:has-text("Aplicar remédio")');
    await t.waitFor(); assert.match(await t.innerText(), /15:00[^]*a cada 3 dias \(15:00 e 18:00\)/);
    await t.locator('.marca').click(); await A.p.waitForSelector('main .tarefa:has-text("18:00 · a cada")');
    await t.locator('.marca').click(); await A.p.waitForSelector('main .tarefa:has-text("em 3 dias")');
    await A.p.screenshot({ path: '/tmp/rep.png' });
  });

  await t.test('mensagem do cliente vira encomenda; entrega parte paga e parte fiada', async () => {
    await inicio(A.p); await A.p.click('#nav [data-tela=areaLoja]'); await A.p.click('main button:has-text("Encomendas")'); await A.p.click('text=Responder mensagem do cliente');
    const nomes = await A.p.$$eval('.pedido-linha .campo', (l) => l.slice(0, 2).map((x) => x.textContent.split(' · ')[0].trim()));
    await A.p.fill('[name=msg]', `Oi! Quero um ${nomes[0]} e um ${nomes[1]}. O ${nomes[1]} vou pagar daqui a 15 dias.`);
    await A.p.fill('[name=nome]', 'Maria da Coab');
    assert.match(await A.p.inputValue('[name=resposta]'), /Oi, Maria![^]*Pagar na entrega[^]*Pagar em 15 dias/);
    await A.p.screenshot({ path: '/tmp/mensagem.png', fullPage: true });
    await A.p.click('text=Confirmar e responder'); await A.p.waitForSelector('text=Abrir no WhatsApp'); await A.p.keyboard.press('Escape');
    const carta = A.p.locator('main .carta:has-text("Maria da Coab")');
    await carta.locator('text=Entreguei').click(); await A.p.screenshot({ path: '/tmp/entrega.png' });
    await A.p.click('dialog >> button.botao:text-is("Entreguei")'); await carta.waitFor({ state: 'detached' });
    // Entregas por bairro, aviso de produto novo e o resumo do Início.
    await inicio(A.p); await A.p.click('#nav [data-tela=areaLoja]'); await A.p.click('main button:has-text("Encomendas")'); await A.p.click('text=Responder mensagem do cliente');
    await A.p.fill('[name=msg]', 'quero um queijo pra hoje'); await A.p.fill('[name=nome]', 'Joana'); await A.p.click('form[data-f=mensagem] button.botao');
    await A.p.waitForTimeout(600); await A.p.keyboard.press('Escape');
    await inicio(A.p); await A.p.screenshot({ path: '/tmp/inicio-dia.png', fullPage: true });
    // Assistente do canto e link de pedido.
    await A.p.click('#nav .assistente'); await A.p.fill('[name=pergunta]', 'quanto vendi hoje?'); await A.p.click('#folha button.botao:text-is("Perguntar")'); await A.p.waitForSelector('.resposta:has-text("Hoje: R$")'); await A.p.screenshot({ path: '/tmp/assistente.png' });
    await A.p.fill('[name=pergunta]', 'lembrar de comprar sal amanhã'); await A.p.click('#folha button.botao:text-is("Perguntar")'); await A.p.click('#folha button.botao:text-is("Anotar")');
    await A.p.click('#nav [data-tela=areaLoja]'); await A.p.click('main button:has-text("Link de pedido")'); await A.p.fill('[name=zap]', '24 99999-0000'); await A.p.click('button:text-is("Salvar número")');
    await A.p.waitForTimeout(800); await A.p.screenshot({ path: '/tmp/link.png' }); const link = await A.p.getAttribute('[data-a=copiarLink]', 'data-link'), cli = await A.p.context().newPage();
    await cli.goto(link); await cli.locator('.item input').first().fill('2'); await cli.screenshot({ path: '/tmp/pedir.png' }); await cli.close();
    await A.p.click('#nav [data-tela=areaLoja]'); await A.p.click('main button:has-text("Avisar quem compra")'); await A.p.locator('main .lista button').first().click(); await A.p.waitForSelector('main h1, header h1:has-text("Avisar:")');
    await inicio(A.p); await A.p.click('#nav [data-tela=areaLoja]'); await A.p.click('main button:has-text("Entregas de hoje")'); await A.p.waitForSelector('header h1:has-text("Entregas de hoje")');
  });

  await t.test('queijo com leite de parceiro e vender separado por categoria', async () => {
    await inicio(A.p); await A.p.click('#nav [data-tela=areaLoja]'); await A.p.click('main button:has-text("Fiz queijo")');
    await A.p.click('dialog label:has-text("De parceiro")');
    await A.p.fill('dialog [name=parceiroNovo]', 'Fazenda Boa Vista'); await A.p.fill('dialog [name=uso]', '40');
    await A.p.locator('dialog [name^=q_]').first().fill('2'); await A.p.click('dialog >> button:has-text("Salvar")');
    await A.p.waitForSelector('text=Queijos anotados');
    await inicio(A.p); await A.p.click('.principal');
    await A.p.waitForSelector('main h2:has-text("Mais vendidos")');
    assert.ok(await A.p.locator('main [data-repetido]').count() <= 6);
    await A.p.screenshot({ path: '/tmp/vender.png', animations: 'disabled' });
    await inicio(A.p); await A.p.click('#nav [data-tela=areaLoja]'); await A.p.click('main [data-tela=estoque] >> nth=0');
    await A.p.locator('main [data-mais]').first().click(); await A.p.waitForSelector('dialog >> text=Modificar'); await A.p.keyboard.press('Escape');
    await A.p.screenshot({ path: '/tmp/est.png', animations: 'disabled' });
  });

  await t.test('colheita diz para onde vai: casa, cooperativa e o resto na loja', async () => {
    await noSitio(A.p, 'producao'); await inicio(A.p); await A.p.click('#nav [data-tela=areaSitio]'); await A.p.click('main [data-a=produzir][data-id=leite]');
    await A.p.fill('dialog [name=qtd]', '60');
    assert.equal(await A.p.isVisible('dialog [name=casa]'), false);
    await A.p.screenshot({ path: '/tmp/fechado.png', animations: 'disabled' });
    assert.equal(await A.p.locator('dialog [name=turno]:checked').count(), 1);
    assert.match(await A.p.inputValue('dialog [name=hora]'), /^\d\d:\d\d$/);
    await A.p.check('dialog input[value=casa]'); await A.p.check('dialog input[value=fora]');
    await A.p.fill('dialog [name=casa]', '10'); await A.p.fill('dialog [name=fora]', '30');
    await A.p.fill('dialog [name=compradorNovo]', 'Cooperativa do Vale'); await A.p.fill('dialog [name=valor]', '75');
    await A.p.waitForSelector('dialog .total:has-text("20 L")');
    await A.p.screenshot({ path: '/tmp/destino.png', animations: 'disabled' });
    await A.p.click('dialog >> button:has-text("Salvar")');
    await A.p.waitForSelector('text=20 L de Leite da roça na loja');
    await inicio(A.p); await A.p.click('#nav [data-tela=areaLoja]'); await A.p.click('main .saldo[data-tela=fiado]');
    await A.p.waitForSelector('main >> text=Cooperativa do Vale');
  });

  await t.test('custo de produção aparece com gasto e colheita', async () => {
    await inicio(A.p); await A.p.click('#nav [data-tela=areaSitio]'); await A.p.click('main [data-tela=despesa]');
    await A.p.fill('[name=descricao]', 'Ração das vacas'); await A.p.fill('[name=valor]', '300'); await A.p.click('main button:has-text("Salvar")');
    await A.p.waitForSelector('text=Despesa lançada');
    await inicio(A.p); await A.p.click('#nav [data-tela=areaSitio]'); await A.p.click('main [data-tela=custo]');
    await A.p.waitForSelector('text=custo por litro');
    await A.p.screenshot({ path: '/tmp/custo.png', animations: 'disabled', fullPage: true });
  });

  await t.test('insumo entra na receita do queijo', async () => {
    await inicio(A.p); await A.p.click('#nav [data-tela=areaLoja]'); await A.p.click('summary:has-text("Vale a pena")'); await A.p.click('main [data-tela=insumos]');
    await A.p.click('text=Novo insumo'); await A.p.fill('dialog [name=nome]', 'Coalho'); await A.p.check('dialog input[value=L]'); await A.p.fill('dialog [name=preco]', '30'); await A.p.fill('dialog [name=tam]', '1');
    await A.p.click('dialog >> button:has-text("Salvar")'); await A.p.waitForSelector('main >> text=R$');
    await inicio(A.p); await abrir(A.p, 'estoque'); await A.p.click('main .lista button:has-text("minas")'); await A.p.click('text=Mudar preço ou dados'); await A.p.click('text=Receita e custos');
    await A.p.click('text=Adicionar insumo'); await A.p.fill('dialog [name=qtd]', '10'); await A.p.fill('dialog [name=cada]', '1'); await A.p.click('dialog >> button:has-text("Adicionar")');
    await A.p.waitForSelector('main >> text=10 ml a cada 1');
    await A.p.screenshot({ path: '/tmp/receita.png', animations: 'disabled', fullPage: true });
  });

  await t.test('nada estoura a largura e nenhum erro na página', async () => {
    const cabe = async (p, onde) => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), onde);
    for (const { p } of [A, L]) {
      for (const t of ['estoque', 'fiado', 'dinheiro', 'extrato', 'contas']) { await abrir(p, t); await cabe(p, t); }
      for (const t of ['areaLoja', 'areaSitio', 'historico', 'vender']) { await inicio(p); await p.click(`#nav [data-tela=${t}]`); await cabe(p, t); }
    }
    assert.deepEqual(erros, []);
  });
});
test('administrador cadastra o funcionário, ele cria a senha pelo link e recebe a tarefa', async () => {
  await inicio(A.p); await puxar(A.p);
  await A.p.click('text=Cadastro de funcionários'); await A.p.click('text=Cadastrar funcionário');
  await A.p.fill('[name=nome]', 'João'); await A.p.fill('[name=email]', 'joao@exemplo.com');
  await A.p.click('summary:has-text("Funções")'); await A.p.click('.fichas label:has-text("Obras")');
  await A.p.click('.nova-funcao >> text=+ Adicionar'); await A.p.fill('.nova-funcao input', 'Horta'); await A.p.click('.nova-funcao >> text=Salvar'); await A.p.waitForSelector('summary:has-text("Obras, Horta")');
  await A.p.click('summary:has-text("Pode abrir")'); await A.p.click('.fichas label:has-text("Animais")'); await A.p.click('text=Cadastrar e mandar o link');
  const link = (await A.p.textContent('dialog .copiar')).trim();
  assert.match(link, /\/equipe\/\?convite=/);
  await A.p.click('dialog >> text=Voltar'); await A.p.waitForSelector('text=Falta criar a senha');

  const { defaultBrowserType, ...d } = devices['Pixel 7'];
  const ctx = await nav.newContext({ ...d, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' });
  const J = await ctx.newPage(); J.setDefaultTimeout(8000);
  J.on('pageerror', (e) => erros.push(`joao: ${e}`));
  await J.goto(link);
  await J.fill('[name=email]', 'joao@exemplo.com'); await J.fill('[name=senha]', 'senha1'); await J.fill('[name=repete]', 'senha2');
  await J.click('[aria-label="Mostrar a senha"] >> nth=0'); assert.equal(await J.getAttribute('[name=senha]', 'type'), 'text');
  await J.click('text=Criar senha'); await J.waitForSelector('text=As duas senhas não são iguais');
  await J.fill('[name=repete]', 'senha1'); await J.click('text=Criar senha');
  await J.waitForSelector('text=Suas tarefas de hoje');
  assert.deepEqual(await J.locator('#nav button span').allTextContents(), ['Início', 'Sítio']);
  await J.click('#nav [data-tela=areaSitio]'); await J.waitForSelector('h2:text("Animais")');
  assert.equal(await J.locator('main >> text=Gastei').count(), 0);
  await J.click('#nav [data-tela=inicio]');
  await puxar(A.p); await A.p.waitForSelector('text=joao@exemplo.com · Obras, Horta, Animais');

  await noSitio(A.p, 'tarefas'); await A.p.click('main >> text=Nova tarefa'); await A.p.fill('[name=texto]', 'Limpar o chiqueiro');
  await A.p.click('summary:has-text("Para qual função")'); await A.p.locator('form label:has-text("Todos")').first().click();
  await A.p.click('form >> button.botao:text-is("Salvar")'); await A.p.waitForSelector('text=Escolha para quem');
  await A.p.click('.fichas label:has-text("Obras (1)")'); await A.p.click('form >> button.botao:text-is("Salvar")');
  await A.p.waitForSelector('text=para Obras');
  await A.p.click('main >> text=Nova tarefa'); await A.p.fill('[name=texto]', 'Só da Lívia'); await A.p.click('summary:has-text("Para quem")'); await A.p.click('.fichas label:has-text("Lívia")'); await A.p.click('form >> button.botao:text-is("Salvar")');
  await A.p.waitForSelector('text=para Lívia'); await sinal(A.p, 'Salvo');

  await puxar(J); await J.waitForSelector('text=Limpar o chiqueiro');
  assert.equal(await J.locator('text=Só da Lívia').count(), 0);
  await J.click('[aria-label="Feito: Limpar o chiqueiro"]'); await sinal(J, 'Salvo');
  await J.click('text=Todas as tarefas'); await J.click('main >> text=Nova tarefa'); await J.fill('[name=texto]', 'Arrumar o refletor'); await J.click('form >> button.botao:text-is("Salvar")');
  await J.waitForSelector('text=Arrumar o refletor'); await sinal(J, 'Salvo');
  await puxar(A.p); await A.p.waitForSelector('text=para João · por João'); await A.p.click('text=Feitas (1)'); await A.p.waitForSelector('text=feita por João');
  assert.deepEqual(erros, []);
  await ctx.close();
});
test('pessoas: apelido só meu, segurar para arquivar e excluir', async () => {
  const abrirPerfil = async () => { await inicio(A.p); await A.p.click('#nav [data-tela=inicio]'); await A.p.click('[aria-label="Meu perfil"]'); };
  await puxar(A.p); await abrirPerfil();
  await A.p.click('button[data-segurar]:has-text("João")'); await A.p.click('text=Nome que aparece para mim');
  await A.p.fill('dialog [name=apelido]', 'Zé da cerca'); await A.p.click('dialog >> text=Salvar'); await A.p.waitForSelector('text=Zé da cerca');
  assert.equal((await db.query('select nome from membros where email=$1', ['joao@exemplo.com'])).rows[0].nome, 'João');

  const segurar = async () => {
    await abrirPerfil();
    const alvo = A.p.locator('button[data-segurar]:has-text("Zé da cerca")'); await alvo.scrollIntoViewIfNeeded();
    const c = await alvo.boundingBox(); await A.p.mouse.move(c.x + c.width / 2, c.y + c.height / 2); await A.p.mouse.down(); await A.p.waitForTimeout(700); await A.p.mouse.up();
    await A.p.waitForSelector('dialog >> text=Modificar');
  };
  await segurar(); await A.p.click('dialog >> text="Arquivar"'); await A.p.click('dialog >> button.botao:text-is("Arquivar")');
  await A.p.waitForSelector('summary:has-text("Arquivados (1)")');
  await A.p.click('summary:has-text("Arquivados")');
  await A.p.click('button[data-segurar]:has-text("Zé da cerca")'); await A.p.click('text="Excluir"'); await A.p.click('dialog >> button.botao:text-is("Excluir")');
  await A.p.waitForSelector('text=Excluído');
  assert.equal((await db.query('select count(*)::int n from membros where email=$1', ['joao@exemplo.com'])).rows[0].n, 0);
});
test('saúde e família: bezerra com mãe, vacina pela idade e marcada com o ano', async () => {
  await noSitio(A.p, 'animais'); await A.p.click('text=Cadastrar animal');
  await A.p.fill('[name=nome]', 'Matriarca'); assert.equal(await A.p.locator('#previaVacinas [name=ja]').count(), 0);
  await A.p.fill('[name=nasc]', '2019'); 
  // Adulta: mostra a idade e esconde o que era só de filhote.
  await A.p.waitForSelector('#previaVacinas >> text=Idade: cerca de 7 anos'); assert.equal(await A.p.locator('#previaVacinas label:has-text("Brucelose")').count(), 0);
  await A.p.screenshot({ path: '/tmp/adulta.png', fullPage: true });
  await A.p.click('button:has-text("Salvar")'); await A.p.waitForSelector('.busca');
  await A.p.click('main .lista button:has-text("Matriarca")'); await A.p.click('.abas >> text=Família'); await A.p.click('text=+ Cadastrar filho dela');
  const tresMeses = new Date(Date.now() - 100 * 86400000).toLocaleDateString('pt-BR');
  await A.p.fill('[name=nome]', 'Bezerrinha'); await A.p.fill('[name=nasc]', tresMeses); await A.p.press('[name=nasc]', 'Tab');
  await A.p.waitForSelector('#previaVacinas >> text=Dar agora');
  // Filhote não tem leite; o que foi comprado pede data e valor, e os detalhes ficam guardados.
  assert.equal(await A.p.isVisible('[data-se=leite]'), false);
  await A.p.fill('[name=brinco]', '12');
  await A.p.click('form label:has-text("Comprei")'); await A.p.fill('[name=comprado]', '2026'); await A.p.fill('[name=pago]', '1.500');
  await A.p.click('text=+ Adicionar vacina ou remédio'); await A.p.click('text=+ Adicionar vacina ou remédio');
  assert.equal(await A.p.locator('[name=outraVac]').count(), 2);
  await A.p.locator('[name=outraVac]').first().fill('Remédio da vovó'); await A.p.locator('[name=outraVac]').nth(1).fill('mata');
  await A.p.click('.sugestoes >> text=Mata-bicheira');
  await A.p.click('text=Mais detalhes'); await A.p.fill('[name=raca]', 'Girolando'); await A.p.fill('[name=peso]', '80');
  await A.p.screenshot({ path: '/tmp/cadastro.png', animations: 'disabled', fullPage: true });
  await A.p.click('form button:has-text("Salvar")'); await A.p.waitForSelector('text=Família');
  await inicio(A.p); await noSitio(A.p, 'animais'); await A.p.click('main .lista button:has-text("Bezerrinha")');
  await A.p.waitForSelector('main >> text=Bezerra');
  await A.p.click('.abas >> text=Família'); await A.p.waitForSelector('.parente:has-text("Matriarca"):has-text("Mãe")');
  await A.p.screenshot({ path: '/tmp/arvore.png', animations: 'disabled', fullPage: true });
  await A.p.click('.abas >> text=Resumo'); await A.p.waitForSelector('main >> text=Girolando');
  assert.match(await A.p.textContent('main'), /Brinco12.*80 kg.*Comprado · 2026 · R\$\s1\.500,00/s);
  // Grupos: a mesma vaca pode estar no curral; o do leite marca a ordenha.
  await noSitio(A.p, 'animais'); await A.p.click('text=Grupos (leite, pasto, curral)');
  await A.p.click('.lista button:has-text("Curral 1")'); await A.p.click('form label:has-text("Bezerrinha")'); await A.p.click('text=Salvar grupo');
  await A.p.waitForSelector('.lista button:has-text("Curral 1"):has-text("Bezerrinha")');
  await A.p.click('.lista button:has-text("Leite só de manhã")'); await A.p.click('form label:has-text("Matriarca")'); await A.p.click('text=Salvar grupo');
  await A.p.waitForSelector('.lista button:has-text("Leite só de manhã"):has-text("Matriarca")');
  await A.p.screenshot({ path: '/tmp/grupos.png', animations: 'disabled', fullPage: true });
  await noSitio(A.p, 'animais'); await A.p.click('main .lista button:has-text("Bezerrinha")');
  await A.p.click('.abas >> text=Saúde');
  // Biblioteca: escreve um pedaço, escolhe, lê o resumo e pede lembrete semanal por 3 meses.
  await A.p.click('text=+ Adicionar vacina ou remédio'); await A.p.fill('#folha [name=nome]', 'iver');
  await A.p.click('#folha .sugestoes >> text=Ivermectina'); await A.p.click('#folha >> text=Saber mais');
  await A.p.fill('#folha [data-duvida]', 'pode em prenhe');
  assert.match(await A.p.getAttribute('#folha .bula a', 'href'), /Ivermectina%20pode/);
  await A.p.click('#folha >> text=Repetir e me lembrar'); await A.p.screenshot({ path: '/tmp/dose.png', animations: 'disabled' });
  await A.p.click('#folha button:has-text("Salvar")'); await A.p.waitForSelector('text=Anotado. Próxima');
  await A.p.click('.vacina-linha:has-text("Brucelose") >> text=Já dei'); await A.p.fill('dialog [name=quando]', String(new Date().getFullYear()));
  await A.p.click('dialog >> button:has-text("Marcar como dada")'); await A.p.waitForSelector('.vacina-linha.feito:has-text("Brucelose")');
  await A.p.click('text=+ Adicionar vacina ou remédio'); await A.p.fill('dialog [name=nome]', 'Carrapato'); await A.p.click('dialog >> button:has-text("Salvar")');
  await A.p.waitForSelector('main >> text=Carrapato');
  await A.p.screenshot({ path: '/tmp/saude.png', animations: 'disabled', fullPage: true });
});
test('perfil: troca a senha e zera tudo nos dois celulares', async () => {
  await inicio(A.p); await A.p.click('#nav [data-tela=inicio]'); await A.p.click('[aria-label="Meu perfil"]');
  const png = await A.p.screenshot();
  await A.p.setInputFiles('[data-a=foto]', { name: 'f.png', mimeType: 'image/png', buffer: png }); await A.p.waitForSelector('text=Foto salva');
  await A.p.waitForSelector('.perfil-topo img[src^="data:image/jpeg"]');
  await A.p.click('text=Trocar minha senha'); await A.p.fill('dialog [name=senha]', 'nova123'); await A.p.fill('dialog [name=repete]', 'nova123');
  await A.p.click('text=Trocar a senha'); await A.p.waitForSelector('text=Senha trocada');
  await A.p.click('text=Zerar e começar'); await A.p.fill('dialog [name=palavra]', 'zerar'); await A.p.click('text=Zerar tudo'); await A.p.waitForSelector('text=Zerado');
  assert.equal(await total(), 0);
  await puxar(L.p); await inicio(L.p); await L.p.click('#nav [data-tela=historico]'); await L.p.waitForSelector('text=Nada lançado ainda');
  await puxar(A.p); await inicio(A.p); await A.p.click('#nav [data-tela=historico]'); await A.p.waitForSelector('text=Nada lançado ainda');
});
test.after(async () => { await nav.close(); await nuvem.fechar(); site.closeAllConnections(); site.close(); await db.close(); });
