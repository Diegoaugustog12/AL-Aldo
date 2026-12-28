import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lerPedido } from '../app/lerPedido.js';

const p = [{ pid: 'l', nome: 'Leite', un: 'L' }, { pid: 'm', nome: 'Queijo minas', un: 'un' }, { pid: 'f', nome: 'Queijo frescal', un: 'un' }, { pid: 'o', nome: 'Ovos caipiras', un: 'dz' }];
test('lê quantidades da mensagem e não chuta na dúvida', () => {
  assert.deepEqual([...lerPedido('Oi! Quero 10 litros de leite, dois queijos frescal e uma dúzia de ovos', p)], [['l', 10000], ['f', 2000], ['o', 1000]]);
  assert.deepEqual([...lerPedido('me vê 1 queijo', p)], []);
  assert.deepEqual([...lerPedido('6 ovos e meio quilo de nada', p)], [['o', 500]]);
});
