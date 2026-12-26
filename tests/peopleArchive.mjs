import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
const { PGlite } = await import(pathToFileURL(process.env.PGLITE_MODULE || join(tmpdir(), 'techliha-personnel-db-test/node_modules/@electric-sql/pglite/dist/index.js')).href);
const db = new PGlite();
try {
  await db.exec(`create role anon; create role authenticated;
    create schema auth;
    create function auth.jwt() returns jsonb language sql stable as $$ select '{}'::jsonb $$;
    create function public.has_admin_access() returns boolean language sql stable as $$
      select coalesce(current_setting('request.jwt.claims',true),'')='test-owner'
    $$;
    create table public.students(id uuid primary key);
    create table public.company_settings(id boolean primary key,settings jsonb,updated_at timestamptz default now());`);
  for (const file of ['20261013000000_document_studio_persistence', '20261013010000_document_studio_input_validation',
    '20261208000000_personnel_ids_and_document_references', '20261221000000_people_directory']) {
    await db.exec(await readFile(`supabase/migrations/${file}.sql`, 'utf8'));
  }
  await db.exec('alter table public.people add column access_enabled boolean default false, add column firebase_uid text; begin;');
  await db.exec(await readFile('supabase/migrations/20261223020000_worklog_private_bootstrap.sql', 'utf8'));
  await db.exec('commit');
  for (const file of ['20261223030000_people_worklog_sync', '20261226000000_people_archive_management']) {
    await db.exec(await readFile(`supabase/migrations/${file}.sql`, 'utf8'));
  }
  const insert = async (code, archived = true, extra = {}) => db.query(`insert into public.document_studio_records(kind,record_id,data,archived)
    values('employee',$1,$2::jsonb,$3)`, [code, JSON.stringify({ employeeId: code, employeeName: 'Archive Test', email: `${code.toLowerCase()}@example.com`, ...extra }), archived]);
  const purge = (code, version = 1) => db.query('select public.delete_archived_person($1,$2)', [code, version]);
  await insert('TL-101');
  await db.exec("update public.people set access_enabled=true where person_code='TL-101'");
  await db.exec('set role anon');
  await assert.rejects(purge('TL-101'), /Active staff access/);
  await db.exec('reset role');
  await db.exec("select set_config('request.jwt.claims','test-owner',false)");
  await insert('TL-102', false);
  await assert.rejects(purge('TL-102'), /Archive the profile/);
  await assert.rejects(purge('TL-101', 2), /changed on another device/);
  await db.exec('set role anon');
  await purge('TL-101');
  await db.exec('reset role');
  for (const table of ['public.people', 'ems.accounts_user']) {
    assert.equal((await db.query(`select count(*)::int n from ${table} where person_code='TL-101'`)).rows[0].n, 0);
  }
  assert.equal((await db.query("select count(*)::int n from public.document_studio_records where record_id='TL-101'")).rows[0].n, 0);
  await assert.rejects(purge('TL-101'), /no longer exists/);
  await insert('TL-103');
  await db.query(`insert into public.document_studio_records(kind,record_id,data,archived) values
    ('payslip','PS-TEST','{"id":"PS-TEST","employeeId":"TL-103"}',true)`);
  await assert.rejects(purge('TL-103'), /linked documents/);
  await insert('TL-104');
  await db.exec(`insert into ems.logs_dailylog(employee_id,work_date,title,description,blocker,hours_spent,status,created_at,updated_at)
    select id,current_date,'Retain history','','',1,'DRAFT',now(),now() from ems.accounts_user where person_code='TL-104'`);
  await assert.rejects(purge('TL-104'), /EMS work or audit history/);
  assert.equal((await db.query('select count(*)::int n from ems.logs_dailylog')).rows[0].n, 1);
  await insert('TL-105');
  await db.exec('create table ems.future_history(id integer, user_id bigint references ems.accounts_user(id));');
  await db.exec("insert into ems.future_history select 1,id from ems.accounts_user where person_code='TL-105'");
  await assert.rejects(purge('TL-105'), /EMS work or audit history/);
  await insert('TL-106');
  await db.exec("update ems.accounts_user set is_staff=true where person_code='TL-106'");
  await assert.rejects(purge('TL-106'), /privileged EMS account/);
  await insert('TL-107', true, { email: undefined });
  await purge('TL-107'); // Missing EMS account is supported (old Affan cleanup).
  await insert('TL-108', true, { sourceOfferId: 'OFFER-1' });
  await db.query(`insert into public.document_studio_records(kind,record_id,data,archived) values ('letter','OFFER-1','{"id":"OFFER-1"}',true)`);
  await assert.rejects(purge('TL-108'), /linked documents/);
  await insert('TL-109');
  const student = (await db.query('insert into public.students values(gen_random_uuid()) returning id')).rows[0].id;
  await db.query("update public.people set student_id=$1 where person_code='TL-109'", [student]);
  await assert.rejects(purge('TL-109'), /linked to a student/);
  await insert('TL-110');
  const archived = (await db.query("select data from public.document_studio_records where record_id='TL-110'")).rows[0].data;
  await db.query('select public.save_document_studio_records($1::jsonb)', [JSON.stringify([
    { kind: 'employee', record_id: 'TL-110', expected_version: 1, archived: false, data: { ...archived, emsAccessEnabled: false } }
  ])]);
  assert.equal((await db.query("select archived,version from public.document_studio_records where record_id='TL-110'")).rows[0].archived, false);
  assert.equal((await db.query("select is_active from ems.accounts_user where person_code='TL-110'")).rows[0].is_active, false);
  await assert.rejects(purge('TL-110', 1), /changed on another device/);
  await db.exec('set role worklog_runtime');
  await assert.rejects(purge('TL-103'), /permission denied/);
  await db.exec('reset role');
  console.log('Archive purge: admin authorization, inactive/archive checks, stale versions, complete removal, missing EMS account, document/student/work/future-table history protection passed.');
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally { await db.close(); }
