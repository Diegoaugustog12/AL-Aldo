import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lerPedido, lerPrazo, assunto } from '../app/lerPedido.js';

test('mensagem com parte fiada e o assunto de cada mensagem', () => {
  const q = [{ pid: 'g', nome: 'Queijo grande', un: 'un' }, { pid: 'd', nome: 'Doce de leite', un: 'un' }, { pid: 'l', nome: 'Leite', un: 'L' }];
  const msg = 'oi Lívia, tudo bom? gostaria de um queijo grande, queria também um doce de leite para entregar na Coab. Eu vou pagar o queijo quando você chegar e o doce de leite eu vou pagar daqui a 15 dias. Quanto que fica?';
  assert.deepEqual([...lerPedido(msg, q)], [['g', 1000], ['d', 1000]]);
  const prazo = lerPrazo(msg, q);
  assert.equal(prazo.dias, 15); assert.deepEqual([...prazo.pids], ['d']);
  assert.equal(assunto(msg, true), 'pedido');
  assert.equal(assunto('quanto eu estou devendo?', false), 'divida');
  assert.equal(assunto('quanto custa o queijo?', true), 'preco');
});

const p = [{ pid: 'l', nome: 'Leite', un: 'L' }, { pid: 'm', nome: 'Queijo minas', un: 'un' }, { pid: 'f', nome: 'Queijo frescal', un: 'un' }, { pid: 'o', nome: 'Ovos caipiras', un: 'dz' }];
test('lê quantidades da mensagem e não chuta na dúvida', () => {
  assert.deepEqual([...lerPedido('Oi! Quero 10 litros de leite, dois queijos frescal e uma dúzia de ovos', p)], [['l', 10000], ['f', 2000], ['o', 1000]]);
  assert.deepEqual([...lerPedido('me vê 1 queijo', p)], []);
  assert.deepEqual([...lerPedido('6 ovos e meio quilo de nada', p)], [['o', 500]]);
});
