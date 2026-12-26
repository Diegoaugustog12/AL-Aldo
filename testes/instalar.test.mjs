import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const sql = (nome) => readFileSync(new URL(`../supabase/${nome}.sql`, import.meta.url), 'utf8');

test('instalar.sql libera o primeiro login como Aldo e o segundo como Lívia, e pode rodar de novo', async () => {
  const db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth;
    create table auth.users (id uuid primary key, email text, created_at timestamptz);
    create function auth.uid() returns uuid language sql as 'select null::uuid';
    insert into auth.users values
      ('00000000-0000-0000-0000-000000000002', 'b@x.com', '2026-01-02'),
      ('00000000-0000-0000-0000-000000000001', 'a@x.com', '2026-01-01');
  `);
  await db.exec(sql('instalar'));
  await db.exec(`insert into auth.users values ('00000000-0000-0000-0000-000000000003', 'c@x.com', '2025-01-01')`);
  await db.exec(sql('instalar'));
  const { rows } = await db.query('select user_id, nome from public.membros order by nome');
  assert.deepEqual(rows.map((r) => [r.user_id.slice(-1), r.nome]), [['1', 'Aldo'], ['2', 'Lívia']]);
});

test('instalar.sql traz o mesmo esquema de esquema.sql', () => {
  const corpo = sql('esquema').split('\n').slice(1).join('\n').trim();
  assert.ok(sql('instalar').includes(corpo));
});
