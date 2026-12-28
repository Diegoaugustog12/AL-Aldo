// Manda os avisos que venceram. Roda no GitHub a cada 5 minutos; nunca escreve nomes no registro.
import pg from 'pg';
import webpush from 'web-push';
import { vencidos } from './vencidos.mjs';

const db = new pg.Client({ ssl: { rejectUnauthorized: false } });
await db.connect();
let chaves = (await db.query('select publica, privada from push_chaves join push_segredo using (id)')).rows[0];
if (!chaves) {
  const n = webpush.generateVAPIDKeys();
  await db.query('insert into push_chaves (publica) values ($1) on conflict (id) do update set publica = excluded.publica', [n.publicKey]);
  await db.query('insert into push_segredo (privada) values ($1) on conflict (id) do update set privada = excluded.privada', [n.privateKey]);
  chaves = { publica: n.publicKey, privada: n.privateKey };
}
webpush.setVapidDetails('https://diegoaugustog12.github.io/AL-Aldo/', chaves.publica, chaves.privada);

const lancamentos = (await db.query('select id, tipo, dados, criado_em, autor, autor_id, seq from lancamentos order by seq')).rows
  .map((l) => ({ ...l, criado_em: l.criado_em.toISOString(), seq: Number(l.seq) }));
const membros = (await db.query('select user_id, admin, areas, grupos from membros where ativo')).rows;
const subs = (await db.query('select endpoint, user_id, sub from avisos_push')).rows;
let enviados = 0;
for (const a of vencidos(lancamentos, membros, Date.now())) {
  // Marca antes de mandar: repetir um aviso é pior que perder um.
  if (!(await db.query('insert into push_enviados (chave) values ($1) on conflict do nothing', [a.chave])).rowCount) continue;
  for (const s of subs.filter((s) => a.para.includes(s.user_id))) {
    try { await webpush.sendNotification(s.sub, JSON.stringify({ titulo: a.titulo, texto: a.texto, marca: a.chave })); enviados++; } catch (e) {
      if (e.statusCode === 404 || e.statusCode === 410) await db.query('delete from avisos_push where endpoint = $1', [s.endpoint]);
    }
  }
}
await db.query("delete from push_enviados where em < now() - interval '60 days'");
console.log(`Avisos enviados: ${enviados}`);
await db.end();
