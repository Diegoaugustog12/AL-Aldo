import test from 'node:test';
import assert from 'node:assert/strict';
import { calcular, resumo } from '../app/nucleo.js';

let n = 0;
const l = (tipo, dados) => ({ id: `i${n++}`, tipo, dados, criado_em: new Date(2026, 11, 20, 10, n).toISOString() });

test('categoria, taxa da maquininha e bônus entregue', () => {
  const E = calcular([
    l('categoria', { grupo: 'produto', chave: 'mel', nome: 'Mel', apagada: false }),
    l('categoria', { grupo: 'produto', chave: 'mel', nome: 'Mel', apagada: true }),
    l('config', { taxas: { infinitepay: 250 } }),
    l('produto', { pid: 'p', nome: 'Queijo', preco: 10000, un: 'un', custo: 6000 }),
    l('venda', { itens: [{ pid: 'p', qtd: 1000, preco: 10000 }], total: 10000, forma: 'cartao', maquina: 'infinitepay' }),
    l('bonus', { cid: 'c', meta: 5000 }),
  ]);
  assert.equal(E.categorias.get('produto:mel').apagada, true);
  const r = resumo(E, 0, Date.parse('2027-01-01'));
  assert.equal(r.taxas, 250);
  assert.equal(r.lucro, 10000 - 6000 - 250);
  assert.equal(E.bonus.length, 1);
});
