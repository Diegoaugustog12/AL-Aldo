import { test } from 'node:test';
import assert from 'node:assert/strict';
import { vencidos } from '../ferramentas/vencidos.mjs';

const l = (seq, dados) => ({ id: `i${seq}`, seq, tipo: 'tarefa', dados, criado_em: '2026-12-28T10:00:00Z', autor: 'A', autor_id: 'u1' });
const membros = [{ user_id: 'u1', grupos: [] }, { user_id: 'u2', grupos: ['Loja'] }];

test('avisa na antecedência certa, só para quem foi marcado', () => {
  const t = l(1, { tid: 't', texto: 'Entregar leite', data: '2026-12-29', hora: '08:00', antes: 1440, grupos: ['Loja'], pessoas: [], itens: [], prioridade: 'media' });
  const as = (q) => vencidos([t], membros, Date.parse(q));
  assert.equal(as('2026-12-28T07:59:00-03:00').length, 0);
  assert.deepEqual(as('2026-12-28T08:01:00-03:00')[0].para, ['u2']);
  assert.equal(as('2026-12-30T08:00:00-03:00').length, 0);
});
