// Uses a temporary PGlite install; no database service or live credentials required.
// Set PGLITE_MODULE to its dist/index.js, or install it in the temporary test folder.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
const modulePath = process.env.PGLITE_MODULE || join(tmpdir(),'techliha-personnel-db-test/node_modules/@electric-sql/pglite/dist/index.js');
const { PGlite } = await import(pathToFileURL(modulePath).href);
const db = new PGlite();
try {
  // Standalone registry schema and a deterministic staff-auth fixture.
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth;
    create function auth.jwt() returns jsonb language sql stable as $$
      select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb
    $$;
    grant usage on schema auth to anon,authenticated;
    create function public.has_admin_access() returns boolean language sql stable as $$
      select coalesce(auth.jwt()->>'sub'='test-owner',false)
    $$;
    create table public.admin_profiles(firebase_uid text, role text, is_active boolean);
    insert into public.admin_profiles values ('test-owner','owner',true);
    create table public.company_settings(id boolean primary key,settings jsonb,updated_at timestamptz default now());
  `);
  for (const path of [
    'supabase/migrations/20261013000000_document_studio_persistence.sql',
    'supabase/migrations/20261013010000_document_studio_input_validation.sql',
    'supabase/migrations/20261208000000_personnel_ids_and_document_references.sql',
  ]) await db.exec(await readFile(path,'utf8'));
  await db.exec(await readFile('supabase/tests/personnel_ids.sql','utf8'));
  await db.exec(await readFile('supabase/migrations/20261209000000_people_from_accepted_offers.sql','utf8'));
  await db.exec(await readFile('supabase/tests/people_from_offers.sql','utf8'));
  const after = await db.query('select count(*)::int as count from public.document_studio_records');
  assert.equal(after.rows[0].count,0,'Regression fixtures are rolled back');
  await db.exec(`select set_config('request.jwt.claims','{"sub":"test-owner"}',false)`);
  const allocations = await Promise.all(Array.from({length:20},()=>db.query(`select public.reserve_studio_identifier('employee') as id`)));
  const ids=allocations.map(result=>result.rows[0].id);
  assert.equal(new Set(ids).size,20,'Repeated allocation never repeats a personnel ID');
  assert.equal(ids[0],'TL-101');assert.equal(ids.at(-1),'TL-120');
  console.log('Database migrations, accepted-offer onboarding, duplicate protection, reference stability, salary validation, rollback, and ID allocation pass.');
} finally {await db.close();}
