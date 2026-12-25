import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
const {PGlite}=await import(pathToFileURL(process.env.PGLITE_MODULE || join(tmpdir(),'techliha-personnel-db-test/node_modules/@electric-sql/pglite/dist/index.js')).href);
const db=new PGlite();
try {
  await db.exec(`create role anon;create role authenticated;
    create table public.people(id uuid primary key default gen_random_uuid(),person_code text unique,full_name text,
      email text,person_type text,department text,designation text,phone text,joining_date text,ending_date text,
      archived boolean default false,access_enabled boolean default false,firebase_uid text);
    insert into public.people(person_code,full_name,email,person_type,access_enabled) values
      ('TL-101','Existing Employee','existing@example.com','employee',true),
      ('TL-INT-101','Pending Intern',null,'intern',false);
    begin;`);
  await db.exec(await readFile('supabase/migrations/20261223020000_worklog_private_bootstrap.sql','utf8'));
  await db.exec('commit');
  await db.exec(`insert into ems.accounts_user(id,password,is_superuser,is_staff,is_active,date_joined,email,role,
    first_name,last_name,department,designation,must_change_password) values
    (50,'old-hash',false,false,true,now(),'existing@example.com','EMPLOYEE','Old','Name','','',true);`);
  await db.exec(await readFile('supabase/migrations/20261223030000_people_worklog_sync.sql','utf8'));
  const get = async code => (await db.query('select * from ems.accounts_user where person_code=$1',[code])).rows[0];
  let employee=await get('TL-101');
  assert.equal(employee.id,50,'Matching existing non-admin account is linked without changing its ID');
  assert.equal(employee.role,'EMPLOYEE');assert.equal(employee.is_active,true);assert.equal(employee.password,'!');
  assert.equal(employee.first_name,'Existing');assert.equal(employee.last_name,'Employee');
  assert.equal(await get('TL-INT-101'),undefined,'No fake login for missing email');
  await db.exec("update public.people set email='Intern@Example.com',access_enabled=true,firebase_uid='verified-intern' where person_code='TL-INT-101'");
  let intern=await get('TL-INT-101');
  assert.equal(intern.email,'intern@example.com');assert.equal(intern.role,'INTERN');assert.equal(intern.firebase_uid,'verified-intern');
  const accountId=intern.id;
  await db.query(`insert into ems.logs_dailylog(employee_id,work_date,title,description,blocker,hours_spent,status,created_at,updated_at)
    values($1,current_date,'Keep history','Test work','',4,'DRAFT',now(),now())`,[accountId]);
  await db.exec("update public.people set full_name='Updated Intern Name',department='Engineering',access_enabled=false,firebase_uid=null where person_code='TL-INT-101'");
  intern=await get('TL-INT-101');
  assert.equal(intern.id,accountId);assert.equal(intern.is_active,false);assert.equal(intern.full_name,'Updated Intern Name');
  assert.equal((await db.query('select count(*)::int n from ems.logs_dailylog')).rows[0].n,1);
  await db.exec("update public.people set access_enabled=true,email='new-intern@example.com' where person_code='TL-INT-101'");
  assert.equal((await get('TL-INT-101')).id,accountId);assert.equal((await get('TL-INT-101')).is_active,true);
  await db.exec("update public.people set archived=true where person_code='TL-INT-101'");
  assert.equal((await get('TL-INT-101')).is_active,false);
  await db.exec("update public.people set archived=false where person_code='TL-INT-101'");
  assert.equal((await get('TL-INT-101')).is_active,true);
  await assert.rejects(db.exec("insert into public.people(person_code,full_name,email,person_type) values('duplicate','Duplicate','EXISTING@example.com','intern')"));
  await db.exec("update public.people set email=null where person_code='TL-INT-101'");
  assert.equal((await get('TL-INT-101')).is_active,false);
  await db.exec("update public.people set email='restored@example.com' where person_code='TL-INT-101'");
  assert.equal((await get('TL-INT-101')).id,accountId);
  await db.exec('set role worklog_runtime');
  assert.equal((await db.query('select count(*)::int n from ems.accounts_user')).rows[0].n,2);
  await db.query('update ems.accounts_user set last_login=now() where id=$1',[accountId]);
  await assert.rejects(db.exec('update ems.accounts_user set is_active=true'));
  await assert.rejects(db.exec("update ems.accounts_user set role='ADMIN'"));
  await assert.rejects(db.exec("update ems.accounts_user set password='secret'"));
  await assert.rejects(db.exec('delete from ems.accounts_user'));
  await assert.rejects(db.exec('select * from public.people'));
  await db.exec('reset role');
  await db.exec(`insert into ems.accounts_user(password,is_superuser,is_staff,is_active,date_joined,email,role,
    first_name,last_name,department,designation,must_change_password) values
    ('!',true,true,true,now(),'privileged@example.com','ADMIN','Existing','Admin','','',false);`);
  await assert.rejects(db.exec("insert into public.people(person_code,full_name,email,person_type) values('TL-999','Do Not Adopt','privileged@example.com','employee')"));
  assert.equal((await db.query('select count(*)::int n from ems.logs_dailylog')).rows[0].n,1);
  console.log('People backfill/create/update/disable/archive/restore/email changes preserve account IDs and work history; runtime identity writes denied.');
} finally {await db.close();}
