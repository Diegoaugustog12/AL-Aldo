import test from 'node:test';
import assert from 'node:assert/strict';
import { calcular } from '../app/nucleo.js';

let n = 0;
const l = (dados) => ({ id: `l${++n}`, tipo: 'tarefa', dados, criado_em: new Date(2026, 11, 26, 12, n).toISOString(), autor: 'Aldo' });

test('tarefa: marcar item, juntar item, mudar e concluir sem um apagar o outro', () => {
  const t = calcular([
    l({ tid: 't', texto: 'Roçar', data: '2026-12-27', prioridade: 'media', itens: ['Gasolina', 'Óculos'] }),
    l({ tid: 't', marca: { n: 0, ok: true } }),
    l({ tid: 't', mais: ['Fio'] }),
    l({ tid: 't', prioridade: 'alta' }),
    l({ tid: 't', feito: true }),
  ]).tarefas.get('t');
  assert.deepEqual(t.itens.map((i) => [i.nome, i.ok]), [['Gasolina', true], ['Óculos', false], ['Fio', false]]);
  assert.equal(t.prioridade, 'alta');
  assert.equal(t.feito, true);
});
