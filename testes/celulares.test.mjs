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
const vender = async (p, vezes, forma) => { await inicio(p); await p.click('.principal'); for (let i = 0; i < vezes; i++) await p.click('.produto'); await p.click(`.pagar >> text=${forma}`); };
const estoque = async (p) => { await inicio(p); await p.click('[data-tela=estoque]'); const t = await p.textContent('.lista .valor'); await inicio(p); return t; };

test('do cadastro à venda, com e sem internet', async (t) => {
  await t.test('Lívia cadastra e Aldo recebe', async () => {
    await L.p.click('[data-tela=estoque]'); await L.p.click('text=Cadastrar produto');
    await L.p.fill('[name=nome]', 'Queijo <b>minas</b>'); await L.p.fill('[name=preco]', '35'); await L.p.fill('[name=custo]', '18,00'); await L.p.fill('[name=estoque]', '10');
    await L.p.click('text=Salvar'); await L.p.waitForSelector('.lista'); await sinal(L.p, 'Salvo');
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
    await vender(L.p, 3, 'Fiado'); await L.p.fill('dialog [name=nome]', 'João'); await L.p.click('text=Vender para cliente novo'); await sinal(L.p, '2 esperando');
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
    await A.p.click('[data-tela=fiado]'); assert.match(await A.p.textContent('.lista'), /João.*105,00/s); await inicio(A.p);
  });
  await t.test('mesma venda lançada pelos dois vira pergunta, e a resposta vale nos dois', async () => {
    await vender(A.p, 1, 'Dinheiro'); await sinal(A.p, 'Salvo'); await vender(L.p, 1, 'Pix'); await sinal(L.p, 'Salvo');
    await inicio(L.p); await L.p.click('button:has-text("É a mesma")'); await sinal(L.p, 'Salvo');
    await puxar(A.p); await A.p.waitForTimeout(500);
    assert.equal(await estoque(A.p), '4 un'); assert.equal(await A.p.locator('text=É a mesma venda?').count(), 0);
  });
  await t.test('receber parte do fiado, cartão e pagar conta', async () => {
    await L.p.click('[data-tela=fiado]'); await L.p.click('.lista button'); await L.p.click('text=Recebi um pagamento');
    await L.p.fill('dialog [name=valor]', 'abc'); await L.p.click('dialog >> text="Receber"'); await L.p.waitForSelector('dialog .torrada >> text=Confira');
    await L.p.fill('dialog [name=valor]', '50'); await L.p.click('dialog >> text="Receber"'); await L.p.waitForFunction(() => /55,00/.test(document.querySelector('.grande').textContent));
    await vender(L.p, 1, 'Cartão'); await L.p.click('text=InfinitePay');
    await inicio(L.p); await L.p.click('[data-tela=estoque]'); await L.p.click('.lista button'); await L.p.click('text=Chegou mais');
    await L.p.check('[name=origem][value=compra]'); await L.p.fill('[name=qtd]', '4'); await L.p.fill('[name=valor]', '80'); await L.p.check('[name=forma][value=depois]'); await L.p.click('text=Salvar');
    await inicio(L.p); await L.p.click('[data-tela=dinheiro]'); await L.p.click('text=toque para pagar'); await L.p.click('text=Já paguei');
    await L.p.waitForFunction(() => /Saiu\s*R\$\s80,00/.test(document.querySelector('main').textContent.replace(/\u00a0/g, ' ')));
    assert.equal(await L.p.locator('text=toque para pagar').count(), 0);
  });
  await t.test('nada estoura a largura e nenhum erro na página', async () => {
    const cabe = async (p, onde) => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), onde);
    for (const { p } of [A, L]) for (const t of ['vender', 'estoque', 'fiado', 'dinheiro', 'historico', 'produto', 'despesa']) {
      await inicio(p); await cabe(p, 'inicio');
      if (t === 'produto') { await p.click('[data-tela=estoque]'); await p.click('text=Novo produto'); }
      else if (t === 'despesa') { await p.click('[data-tela=dinheiro]'); await p.click('text=Lançar despesa'); }
      else await p.click(`[data-tela=${t}]`);
      await p.waitForTimeout(100); await cabe(p, t);
    }
    assert.deepEqual(erros, []);
  });
});
test.after(async () => { await nav.close(); await nuvem.fechar(); site.closeAllConnections(); site.close(); await db.close(); });
