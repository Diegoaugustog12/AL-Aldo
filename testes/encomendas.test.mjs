import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calcular } from '../app/nucleo.js';

let n = 0;
const l = (tipo, dados, autor = 'Lívia') => ({ id: `i${++n}`, tipo, dados, autor, criado_em: new Date(2026, 11, 1, 10, n).toISOString() });
const base = () => [l('produto', { pid: 'q', nome: 'Queijo', preco: 3000, un: 'un' }), l('cliente', { cid: 'c', nome: 'Ana' }),
  l('encomenda', { eid: 'e', cid: 'c', itens: [{ pid: 'q', qtd: 2000, preco: 3000 }], total: 6000, sinal: 2000, data: '2026-12-05', forma: 'pix' })];
const entrega = (forma) => l('venda', { eid: 'e', cid: 'c', itens: [{ pid: 'q', qtd: 2000, preco: 3000 }], total: 6000, sinal: 2000, forma });
const caixa = (e) => e.dinheiro.reduce((s, m) => s + (m.sentido === 'saiu' ? -m.valor : m.valor), 0);

test('sinal entra no caixa e a entrega soma só o que faltava, uma vez', () => {
  const e = calcular([...base(), entrega('pix'), entrega('pix')]);
  assert.equal(caixa(e), 6000);
  assert.equal(e.vendas.length, 1);
  assert.equal(e.produtos.get('q').estoque, -2000);
  assert.equal(e.encomendas.get('e').situacao, 'entregue');
});
test('entrega no fiado deve só o resto; cancelar a entrega reabre', () => {
  const v = entrega('fiado'), lista = [...base(), v];
  assert.equal(calcular(lista).clientes.get('c').deve, 4000);
  const desfeito = calcular([...lista, l('anula', { alvo: v.id })]);
  assert.equal(desfeito.encomendas.get('e').situacao, 'aberta');
  assert.equal(desfeito.clientes.get('c').deve, 0);
});
test('cancelar devolvendo o sinal zera o caixa', () => {
  const e = calcular([...base(), l('encomenda', { eid: 'e', situacao: 'cancelada', devolveu: true, forma: 'pix' })]);
  assert.equal(caixa(e), 0);
  assert.equal(e.encomendas.get('e').situacao, 'cancelada');
});
