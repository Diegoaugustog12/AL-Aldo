import test from 'node:test';
import assert from 'node:assert/strict';
import { criarBanco, como, ALDO, FORA } from './nuvem.mjs';
const db = await criarBanco();
const id = '10000000-0000-4000-8000-000000000001';
const inserir = `insert into lancamentos(id,tipo,dados,criado_em) values($1,'venda','{}',now()) on conflict(id) do nothing`;

test('membro lança; repetido é ignorado; autor é carimbado pela nuvem', async () => {
  await como(db, ALDO, inserir, [id]); await como(db, ALDO, inserir, [id]);
  const r = await como(db, ALDO, 'select autor, autor_id from lancamentos');
  assert.deepEqual(r, [{ autor: 'Aldo', autor_id: ALDO }]);
});
test('ninguém finge ser outro', async () => {
  await como(db, ALDO, `insert into lancamentos(id,tipo,dados,criado_em,autor,seq) values('10000000-0000-4000-8000-000000000002','x','{}',now(),'Lívia',999)`);
  const [r] = await como(db, ALDO, `select autor, seq from lancamentos where tipo='x'`);
  assert.equal(r.autor, 'Aldo'); assert.notEqual(Number(r.seq), 999);
});
test('quem não é membro não vê nem lança; sem login também não', async () => {
  assert.equal((await como(db, FORA, 'select * from lancamentos')).length, 0);
  await assert.rejects(como(db, FORA, inserir, ['10000000-0000-4000-8000-000000000003']));
  await assert.rejects(como(db, null, 'select * from lancamentos'));
});
test('ninguém altera, apaga ou se promove a membro', async () => {
  await assert.rejects(como(db, ALDO, `update lancamentos set dados='{}'`));
  await assert.rejects(como(db, ALDO, 'delete from lancamentos'));
  await assert.rejects(como(db, FORA, `insert into membros values('${FORA}','x')`));
});
