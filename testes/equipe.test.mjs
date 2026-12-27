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
  await db.query(`insert into auth.users (id, email, raw_user_meta_data) values ($1, 'joao@x.com', '{"nome":"João","admin":true,"convite":"chute"}')`, [NOVO]);
  const [novo] = await como(db, NOVO, 'select nome, ativo, admin from membros where user_id=$1', [NOVO]);
  assert.deepEqual(novo, { nome: 'joao', ativo: false, admin: false });

  const venda = randomUUID();
  await lancar(db, ALDO, 'venda', { total: 100 }, venda);
  await lancar(db, ALDO, 'tarefa', { tid: 'a', texto: 'do João', pessoas: [NOVO] });
  await lancar(db, ALDO, 'tarefa', { tid: 'b', texto: 'da Lívia', pessoas: [LIVIA] });
  assert.deepEqual(await tipos(db, NOVO), []);
  await assert.rejects(lancar(db, NOVO, 'producao', { qtd: 1 }));

  // Ninguém se libera sozinho.
  await como(db, NOVO, 'update membros set ativo=true, admin=true where user_id=$1', [NOVO]);
  assert.deepEqual(await tipos(db, NOVO), []);

  await como(db, ALDO, `update membros set ativo=true, areas='{animais}' where user_id=$1`, [NOVO]);
  assert.deepEqual(await tipos(db, NOVO), ['tarefa']);
  await lancar(db, NOVO, 'producao', { qtd: 1 });
  await lancar(db, NOVO, 'tarefa', { tid: 'a', feito: true });
  await assert.rejects(lancar(db, NOVO, 'venda', { total: 1 }));
  await assert.rejects(lancar(db, NOVO, 'despesa', { area: 'loja', valor: 1 }));
  await assert.rejects(lancar(db, NOVO, 'tarefa', { tid: 'c', texto: 'nova', pessoas: [LIVIA] }));
  await assert.rejects(lancar(db, NOVO, 'anula', { alvo: venda }));
  // Lançar e desfazer no mesmo envio (sem internet) tem de passar.
  const p = randomUUID();
  await como(db, NOVO, `insert into lancamentos(id,tipo,dados,criado_em) values($1,'producao','{}',now()), ($2,'anula',$3,now())`, [p, randomUUID(), { alvo: p }]);
  await como(db, NOVO, `update membros set areas='{dinheiro}' where user_id=$1`, [NOVO]);
  await assert.rejects(lancar(db, NOVO, 'venda', { total: 1 }));

  // Bloqueado de novo: não vê mais nada. E o admin não se tranca para fora.
  await como(db, ALDO, 'update membros set ativo=false where user_id=$1', [NOVO]);
  assert.deepEqual(await tipos(db, NOVO), []);
  await como(db, ALDO, 'update membros set ativo=false where user_id=$1', [ALDO]);
  assert.ok((await tipos(db, ALDO)).length);
  assert.equal((await tipos(db, FORA)).length, 0);
});

test('convite: só o e-mail certo com o código do link entra liberado', async () => {
  const db = await criarBanco();
  await como(db, ALDO, `insert into convites(email,codigo,nome,areas) values('ana@x.com','abc','Ana','{estoque}')`);
  const entrar = async (email, convite) => {
    const id = randomUUID();
    await db.query('insert into auth.users (id, email, raw_user_meta_data) values ($1,$2,$3)', [id, email, { convite }]);
    return (await como(db, id, 'select nome, ativo, admin, areas from membros where user_id=$1', [id]))[0];
  };
  assert.equal((await entrar('outra@x.com', 'abc')).ativo, false);
  assert.equal((await entrar('ANA@x.com', 'errado')).ativo, false);
  await db.query(`delete from auth.users where email='ANA@x.com'`);
  assert.deepEqual(await entrar('ana@x.com', 'abc'), { nome: 'Ana', ativo: true, admin: false, areas: ['estoque'] });
  assert.equal((await db.query('select * from convites')).rows.length, 0);
  const [ana] = await como(db, ALDO, `select user_id from membros where nome='Ana'`);
  await assert.rejects(como(db, ana.user_id, `insert into convites(email,codigo,nome) values('x@x.com','1','X')`));
  await assert.rejects(lancar(db, ana.user_id, 'venda', { total: 1 }));
  await lancar(db, ana.user_id, 'entrada', { qtd: 1 });
});

test('tarefas: grupo, pessoa, todos e sem destino; funcionário cria só para si ou para o grupo', async () => {
  const db = await criarBanco(), J = randomUUID(), H = randomUUID();
  for (const [id, mail] of [[J, 'j@x.com'], [H, 'h@x.com']]) await db.query('insert into auth.users (id,email) values ($1,$2)', [id, mail]);
  await como(db, ALDO, `update membros set ativo=true, areas='{dinheiro}', grupos='{Obras}' where user_id=$1`, [J]);
  await como(db, ALDO, `update membros set ativo=true, areas='{vender}', grupos='{Queijaria}' where user_id=$1`, [H]);
  const t = (uid, dados) => lancar(db, uid, 'tarefa', dados);
  const ve = async (uid) => (await como(db, uid, `select dados->>'tid' t from lancamentos where tipo='tarefa' and dados ? 'texto' order by seq`)).map((r) => r.t).join();
  await t(ALDO, { tid: 'obras', texto: 'cerca', grupos: ['Obras'] });
  await t(ALDO, { tid: 'hebe', texto: 'embalar', pessoas: [H] });
  await t(ALDO, { tid: 'geral', texto: 'reunião', todos: true });
  await t(ALDO, { tid: 'antiga', texto: 'sem destino' });
  assert.equal(await ve(J), 'obras,geral'); // nem com a permissão Dinheiro vê a dos outros
  assert.equal(await ve(H), 'hebe,geral');
  await t(J, { tid: 'obras', feito: true });
  await t(H, { tid: 'hebe', marca: { n: 0, ok: true } });
  await assert.rejects(t(H, { tid: 'obras', feito: true }));
  await assert.rejects(t(J, { tid: 'obras', apagada: true }));
  await t(J, { tid: 'minha', texto: 'x', pessoas: [J] });
  await t(J, { tid: 'do-grupo', texto: 'y', grupos: ['Obras'] });
  await t(J, { tid: 'minha', apagada: true });
  await assert.rejects(t(J, { tid: 'z', texto: 'z', pessoas: [H] }));
  await assert.rejects(t(J, { tid: 'z', texto: 'z', grupos: ['Queijaria'] }));
  await assert.rejects(t(J, { tid: 'z', texto: 'z', todos: true }));
  await assert.rejects(t(J, { tid: 'hebe', texto: 'roubada', pessoas: [J] }));
  assert.equal(await ve(ALDO), 'obras,hebe,geral,antiga,minha,do-grupo');
  assert.equal(await ve(H), 'hebe,geral');
});

test('perfil: só o administrador troca o acesso dos outros, e zerar apaga tudo', async () => {
  const db = await criarBanco();
  const NOVO = randomUUID();
  await db.query(`insert into auth.users (id, email) values ($1, 'joao@x.com')`, [NOVO]);
  await como(db, ALDO, `update membros set ativo=true, areas='{vender}' where user_id=$1`, [NOVO]);
  const mudar = (uid, alvo, email, senha) => como(db, uid, 'select mudar_acesso($1,$2,$3)', [alvo, email, senha]);

  await assert.rejects(mudar(NOVO, ALDO, null, 'abcdef'), /sem_permissao/);
  await assert.rejects(mudar(NOVO, NOVO, 'outro@x.com', null), /sem_permissao/);
  await assert.rejects(mudar(FORA, FORA, null, 'abcdef'), /sem_permissao/);
  await assert.rejects(mudar(ALDO, NOVO, 'aldo@exemplo.com', null), /email_em_uso/);
  await mudar(NOVO, NOVO, null, 'minha-nova');
  await mudar(ALDO, NOVO, 'Joao2@x.com', 'trocada1');
  const [u] = (await db.query('select email, encrypted_password = extensions.crypt($2, encrypted_password) ok from auth.users where id=$1', [NOVO, 'trocada1'])).rows;
  assert.deepEqual(u, { email: 'joao2@x.com', ok: true });

  await lancar(db, ALDO, 'venda', { total: 1 });
  await assert.rejects(como(db, NOVO, 'select zerar_tudo()'), /sem_permissao/);
  await como(db, ALDO, 'select zerar_tudo()');
  assert.deepEqual(await tipos(db, ALDO), []);
  assert.equal((await como(db, NOVO, 'select * from zeragem')).length, 1);
  await db.exec('begin');
  await db.exec(readFileSync(new URL('../supabase/conferir.sql', import.meta.url), 'utf8').replace(/^begin;|^rollback;/gm, ''));
  await db.exec('rollback');
});
