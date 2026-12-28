// Imita o Supabase usando um Postgres de verdade (PGlite) com o mesmo esquema.sql.
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
export const ALDO = '00000000-0000-4000-8000-00000000000a', LIVIA = '00000000-0000-4000-8000-00000000000b', FORA = '00000000-0000-4000-8000-00000000000c';
export async function criarBanco() {
  const db = new PGlite({ extensions: { pgcrypto } });
  await db.exec(`create role anon; create role authenticated; create schema auth; create table auth.users(id uuid primary key, email text, raw_user_meta_data jsonb, encrypted_password text, updated_at timestamptz);
    create table auth.identities(user_id uuid, provider text, identity_data jsonb, updated_at timestamptz); create table auth.sessions(user_id uuid);
    create schema extensions; create extension pgcrypto schema extensions;
    create function auth.uid() returns uuid language sql stable as $$ select coalesce(nullif(current_setting('app.uid', true), ''), nullif(current_setting('request.jwt.claim.sub', true), ''))::uuid $$;
    grant usage on schema auth, public to anon, authenticated; alter default privileges in schema public grant all on tables to anon, authenticated;
    insert into auth.users(id,email) values ('${ALDO}','aldo@exemplo.com'),('${LIVIA}','livia@exemplo.com'),('${FORA}','fora@exemplo.com');`);
  for (const _ of [1, 2]) await db.exec(readFileSync(new URL('../supabase/esquema.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../supabase/membros.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../supabase/equipe.sql', import.meta.url), 'utf8'));
  return db;
}
export const como = (db, uid, sql, args) => db.transaction(async (t) => {
  await t.query(`select set_config('app.uid', $1, true)`, [uid || '']);
  await t.exec(`set local role ${uid ? 'authenticated' : 'anon'}`);
  return (await t.query(sql, args)).rows;
});
export async function servidor(db, porta) {
  const estado = { perderResposta: 0, vencer: new Set(), semRede: new Set() };
  const s = createServer(async (q, r) => {
    const cab = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*', 'Content-Type': 'application/json' };
    const fim = (c, j) => { r.writeHead(c, cab); r.end(j === undefined ? '' : JSON.stringify(j)); };
    if (q.method === 'OPTIONS') return r.writeHead(204, { ...cab, 'Access-Control-Allow-Headers': 'authorization,apikey,content-type,prefer' }).end();
    let corpo = ''; for await (const c of q) corpo += c;
    const u = new URL(q.url, 'http://x'), j = corpo && JSON.parse(corpo);
    if (u.pathname === '/auth/v1/signup') {
      const id = randomUUID();
      await db.query('insert into auth.users (id,email,raw_user_meta_data) values ($1,$2,$3)', [id, j.email, j.data]);
      return fim(200, { access_token: `${id}.${Math.random()}`, refresh_token: Buffer.from(j.email).toString('base64'), expires_in: 3600, user: { id, email: j.email } });
    }
    if (u.pathname === '/auth/v1/token') {
      const email = j.email || Buffer.from(j.refresh_token, 'base64').toString();
      const [x] = (await db.query('select id from auth.users where email=$1', [email])).rows;
      if (!x || (j.email && j.password !== 'senha')) return fim(400, {});
      return fim(200, { access_token: `${x.id}.${Math.random()}`, refresh_token: Buffer.from(email).toString('base64'), expires_in: 3600, user: { id: x.id, email } });
    }
    const token = (q.headers.authorization || '').slice(7), uid = token.split('.')[0];
    if (estado.semRede.has(uid)) return q.socket.destroy();
    if (estado.vencer.delete(uid)) return fim(401, {});
    try {
      if (u.pathname === '/rest/v1/membros') {
        const alvo = u.searchParams.get('user_id')?.slice(3);
        if (q.method === 'PATCH') {
          const k = Object.keys(j);
          await como(db, uid, `update membros set ${k.map((c, i) => `${c}=$${i + 2}`)} where user_id=$1`, [alvo, ...k.map((c) => j[c])]);
          return fim(204);
        }
        return fim(200, await como(db, uid, `select * from membros ${alvo ? 'where user_id=$1' : 'order by nome'}`, alvo ? [alvo] : []));
      }
      if (u.pathname === '/rest/v1/convites') {
        if (q.method === 'POST') await como(db, uid, 'insert into convites(email,codigo,nome,admin,areas,grupos) values($1,$2,$3,$4,$5,$6) on conflict(email) do update set nome=excluded.nome, admin=excluded.admin, areas=excluded.areas, grupos=excluded.grupos', [j.email, j.codigo, j.nome, j.admin, j.areas, j.grupos]);
        else if (q.method === 'DELETE') await como(db, uid, 'delete from convites where email=$1', [u.searchParams.get('email').slice(3)]);
        else return fim(200, await como(db, uid, 'select * from convites order by nome'));
        return fim(204);
      }
      if (u.pathname === '/rest/v1/apelidos') {
        if (q.method === 'POST') await como(db, uid, 'insert into apelidos(dono,alvo,nome) values($1,$2,$3) on conflict(dono,alvo) do update set nome=excluded.nome', [j.dono, j.alvo, j.nome]);
        else if (q.method === 'DELETE') await como(db, uid, 'delete from apelidos where alvo=$1', [u.searchParams.get('alvo').slice(3)]);
        else return fim(200, await como(db, uid, 'select alvo,nome from apelidos'));
        return fim(204);
      }
      if (u.pathname === '/rest/v1/zeragem') return fim(200, await como(db, uid, 'select quando from zeragem'));
      if (u.pathname.startsWith('/rest/v1/rpc/')) {
        if (u.pathname.endsWith('excluir_conta')) await como(db, uid, 'select excluir_conta($1)', [j.alvo]);
        else if (u.pathname.endsWith('salvar_foto')) await como(db, uid, 'select salvar_foto($1)', [j.foto]);
        else if (u.pathname.endsWith('zerar_tudo')) await como(db, uid, 'select zerar_tudo()');
        else await como(db, uid, 'select mudar_acesso($1,$2,$3)', [j.alvo, j.novo_email, j.nova_senha]);
        return fim(204);
      }
      if (q.method === 'POST') {
        for (const l of j) await como(db, uid, 'insert into lancamentos(id,tipo,dados,criado_em) values($1,$2,$3,$4) on conflict(id) do nothing', [l.id, l.tipo, l.dados, l.criado_em]);
        if (estado.perderResposta-- > 0) return q.socket.destroy();
        return fim(201);
      }
      return fim(200, await como(db, uid, 'select id,tipo,dados,autor,criado_em,seq from lancamentos where seq>$1 order by seq limit 500', [u.searchParams.get('seq').slice(3)]));
    } catch (e) { fim(403, { message: e.message }); }
  });
  await new Promise((ok) => s.listen(porta, ok));
  return { estado, fechar: () => new Promise((ok) => { s.closeAllConnections(); s.close(ok); }) };
}
