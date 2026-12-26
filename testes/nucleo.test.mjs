import test from 'node:test';
import assert from 'node:assert/strict';
import { calcular, resumo, lerNumero, valorItem, cotar } from '../app/nucleo.js';

let n = 0;
const l = (tipo, dados, autor = 'Aldo', min = ++n) => ({ id: `id${String(++n).padStart(4, '0')}`, tipo, dados, autor, criado_em: new Date(1.8e12 + min * 60000).toISOString() });
const tudo = [0, 4e12];
const queijo = () => l('produto', { pid: 'q', nome: 'Queijo', un: 'un', preco: 3500, custo: 1800, origem: 'sitio' });
const venda = (qtd, forma = 'dinheiro', extra = {}, autor, min) => l('venda', { itens: [{ pid: 'q', qtd: qtd * 1000, preco: 3500 }], total: qtd * 3500, forma, ...extra }, autor, min);

test('venda baixa estoque e soma lucro', () => {
  const e = calcular([queijo(), l('entrada', { pid: 'q', qtd: 10000, origem: 'sitio' }), venda(3)]);
  assert.equal(e.produtos.get('q').estoque, 7000);
  const r = resumo(e, ...tudo);
  assert.deepEqual([r.vendeu, r.custo, r.lucro, r.entrou], [10500, 5400, 5100, 10500]);
});
test('fiado não é dinheiro que entrou, e pagamento parcial baixa a dívida', () => {
  const ls = [queijo(), l('cliente', { cid: 'j', nome: 'João', deveAntes: 1000 }), venda(2, 'fiado', { cid: 'j' })];
  assert.equal(calcular(ls).clientes.get('j').deve, 8000);
  assert.equal(resumo(calcular(ls), ...tudo).entrou, 0);
  assert.equal(resumo(calcular(ls), ...tudo).vendeu, 7000);
  ls.push(l('recebimento', { cid: 'j', valor: 5000, forma: 'pix' }));
  const e = calcular(ls);
  assert.equal(e.clientes.get('j').deve, 3000);
  assert.equal(resumo(e, ...tudo).entrou, 5000);
  assert.equal(resumo(e, ...tudo).vendeu, 7000);
});
test('mudar o nome do cliente não mexe na dívida', () => {
  const e = calcular([l('cliente', { cid: 'j', nome: 'Jo', deveAntes: 1000 }), l('cliente', { cid: 'j', nome: 'João' })]);
  assert.deepEqual([e.clientes.get('j').deve, e.clientes.get('j').nome], [1000, 'João']);
});
test('cancelar desfaz tudo, mesmo chegando fora de ordem', () => {
  const v = venda(2), a = l('anula', { alvo: v.id });
  const e = calcular([a, v, queijo()]);
  assert.equal(e.vendas.length, 0);
});
test('o resultado não depende da ordem de chegada', () => {
  const ls = [queijo(), l('entrada', { pid: 'q', qtd: 5000, origem: 'compra', valor: 10000, forma: 'pix' }), venda(1), l('ajuste', { pid: 'q', delta: -1000, motivo: 'perda' })];
  const foto = (x) => JSON.stringify([[...calcular(x).produtos], resumo(calcular(x), ...tudo)]);
  assert.equal(foto(ls), foto([...ls].reverse()));
});
test('custo médio mistura compras', () => {
  const e = calcular([queijo(), l('entrada', { pid: 'q', qtd: 10000, origem: 'compra', valor: 10000, forma: 'pix' }), l('entrada', { pid: 'q', qtd: 10000, origem: 'compra', valor: 20000, forma: 'pix' })]);
  assert.equal(e.produtos.get('q').custo, 1500);
});
test('sem custo avisa em vez de inventar lucro', () => {
  const p = queijo(); delete p.dados.custo;
  assert.ok(resumo(calcular([p, venda(1)]), ...tudo).semCusto.has('q'));
});
test('conta a pagar só sai do dinheiro uma vez, mesmo paga pelos dois', () => {
  const c = l('entrada', { pid: 'q', qtd: 1000, origem: 'compra', valor: 9000, forma: 'depois' });
  assert.equal(calcular([queijo(), c]).aPagar.size, 1);
  const e = calcular([queijo(), c, l('pagamento', { alvo: c.id, forma: 'pix' }), l('pagamento', { alvo: c.id, forma: 'pix' }, 'Lívia')]);
  assert.equal(e.aPagar.size, 0);
  assert.equal(resumo(e, ...tudo).saiu, 9000);
});
test('venda parecida: só entre pessoas diferentes, perto no tempo e não respondida', () => {
  const q = queijo(), a = venda(2, 'dinheiro', {}, 'Aldo', 9000), b = venda(2, 'pix', {}, 'Lívia', 9005);
  assert.equal(calcular([q, a, b]).parecidos.length, 1);
  assert.equal(calcular([q, a, { ...b, autor: 'Aldo' }]).parecidos.length, 0);
  assert.equal(calcular([q, a, venda(2, 'pix', {}, 'Lívia', 9020)]).parecidos.length, 0);
  assert.equal(calcular([q, a, b, l('distintas', { a: b.id, b: a.id })]).parecidos.length, 0);
  const e = calcular([q, a, b, l('anula', { alvo: b.id }), l('anula', { alvo: b.id })]);
  assert.deepEqual([e.parecidos.length, e.vendas.length], [0, 1]);
});
test('números digitados', () => {
  assert.deepEqual(['12,50', '12.50', '1.234,56', '1.500', 'R$ 7', '', 'abc', '-3'].map((x) => lerNumero(x)), [1250, 1250, 123456, 150000, 700, null, null, null]);
  assert.deepEqual(['0,5', '1.500', '2'].map((x) => lerNumero(x, 'peso')), [500, 1500, 2000]);
  assert.equal(valorItem(7890, 333), 2627);
});

test('cancelar a compra cancela o pagamento dela', () => {
  const c = l('entrada', { pid: 'q', qtd: 1000, origem: 'compra', valor: 9000, forma: 'depois' }), p = l('pagamento', { alvo: c.id, forma: 'pix' });
  const e = calcular([queijo(), c, p, l('anula', { alvo: c.id })]);
  assert.ok(e.anulados.has(p.id));
  assert.equal(resumo(e, ...tudo).saiu, 0);
});
test('animais: grupo nasce, vende e o dinheiro conta; cancelar vacina tira o lembrete', () => {
  const t = l('tratamento', { tid: 't', remedio: 'X', aids: ['g'], data: '2026-01-01' });
  const ls = [l('animal', { aid: 'g', nome: 'Galinhas', lote: true, qtd: 10 }), l('animal_mov', { aid: 'g', delta: 5, motivo: 'nasceu' }),
    l('animal_mov', { aid: 'g', delta: -3, motivo: 'vendeu', valor: 9000, forma: 'pix' }), t, l('lembrete', { rid: 'r', de: 't', data: '2026-01-16' })];
  assert.equal(calcular(ls).animais.get('g').qtd, 12);
  assert.equal(resumo(calcular(ls), ...tudo).entrou, 9000);
  assert.equal(resumo(calcular(ls), ...tudo).lucro, 0);
  assert.equal(calcular(ls).lembretes.size, 1);
  assert.equal(calcular([...ls, l('anula', { alvo: t.id })]).lembretes.size, 0);
});
test('mais barato considera embalagem fechada', () => {
  const e = calcular([l('loja', { fid: 'a', nome: 'A' }), l('loja', { fid: 'b', nome: 'B' }), l('preco', { iid: 'r', fid: 'a', tam: 25000, preco: 6800 }), l('preco', { iid: 'r', fid: 'b', tam: 20000, preco: 5900 })]);
  assert.deepEqual(cotar(e, 'r', 20000).map((c) => [c.fid, c.total]), [['b', 5900], ['a', 6800]]);
  assert.deepEqual(cotar(e, 'r', 50000).map((c) => [c.fid, c.total]), [['a', 13600], ['b', 17700]]);
});
