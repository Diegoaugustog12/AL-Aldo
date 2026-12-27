import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { criarBanco, como, ALDO, LIVIA, FORA } from './nuvem.mjs';

const equipe = readFileSync(new URL('../supabase/equipe.sql', import.meta.url), 'utf8');
const lancar = (db, uid, tipo, dados, id = randomUUID()) => como(db, uid, 'insert into lancamentos(id,tipo,dados,criado_em) values($1,$2,$3,now()) on conflict(id) do nothing', [id, tipo, dados]);
const tipos = async (db, uid) => (await como(db, uid, 'select tipo from lancamentos order by seq')).map((r) => r.tipo);

test('equipe: cadastro entra bloqueado e cada área só vê e lança o que é dela', async () => {
  const db = await criarBanco();
  await db.exec(equipe); await db.exec(equipe);
  const NOVO = randomUUID();
  await db.query(`insert into auth.users (id, email, raw_user_meta_data) values ($1, 'joao@x.com', '{"nome":"João","admin":true}')`, [NOVO]);
  const [novo] = await como(db, NOVO, 'select nome, ativo, admin from membros where user_id=$1', [NOVO]);
  assert.deepEqual(novo, { nome: 'João', ativo: false, admin: false });

  const venda = randomUUID();
  await lancar(db, ALDO, 'venda', { total: 100 }, venda);
  await lancar(db, ALDO, 'tarefa', { tid: 'a', texto: 'do João', para: NOVO });
  await lancar(db, ALDO, 'tarefa', { tid: 'b', texto: 'da Lívia', para: LIVIA });
  assert.deepEqual(await tipos(db, NOVO), []);
  await assert.rejects(lancar(db, NOVO, 'producao', { qtd: 1 }));

  // Ninguém se libera sozinho.
  await como(db, NOVO, 'update membros set ativo=true, admin=true where user_id=$1', [NOVO]);
  assert.deepEqual(await tipos(db, NOVO), []);

  await como(db, ALDO, `update membros set ativo=true, areas='{sitio}' where user_id=$1`, [NOVO]);
  assert.deepEqual(await tipos(db, NOVO), ['tarefa']);
  await lancar(db, NOVO, 'producao', { qtd: 1 });
  await lancar(db, NOVO, 'tarefa', { tid: 'a', feito: true });
  await assert.rejects(lancar(db, NOVO, 'venda', { total: 1 }));
  await assert.rejects(lancar(db, NOVO, 'despesa', { area: 'loja', valor: 1 }));
  await assert.rejects(lancar(db, NOVO, 'tarefa', { tid: 'c', texto: 'nova' }));
  await assert.rejects(lancar(db, NOVO, 'anula', { alvo: venda }));
  // Lançar e desfazer no mesmo envio (sem internet) tem de passar.
  const p = randomUUID();
  await como(db, NOVO, `insert into lancamentos(id,tipo,dados,criado_em) values($1,'producao','{}',now()), ($2,'anula',$3,now())`, [p, randomUUID(), { alvo: p }]);
  await como(db, NOVO, `update membros set areas='{loja}' where user_id=$1`, [NOVO]);
  await assert.rejects(lancar(db, NOVO, 'venda', { total: 1 }));

  // Bloqueado de novo: não vê mais nada. E o admin não se tranca para fora.
  await como(db, ALDO, 'update membros set ativo=false where user_id=$1', [NOVO]);
  assert.deepEqual(await tipos(db, NOVO), []);
  await como(db, ALDO, 'update membros set ativo=false where user_id=$1', [ALDO]);
  assert.ok((await tipos(db, ALDO)).length);
  assert.equal((await tipos(db, FORA)).length, 0);
});
