# WorkLog database bootstrap

Update: People synchronization is now implemented. Read
[people-worklog-sync.md](people-worklog-sync.md) for the account fields and current
runtime restrictions. Employee/intern accounts must be provisioned centrally;
the runtime can no longer create/delete accounts or edit identity/activation.

Applied snapshot: WorkLog commit `6fc1f86ae1fa66c57286f6bc9cd6cc64aa0de017`.
Migration: `20261223020000_worklog_private_bootstrap.sql`.

The existing Supabase PostgreSQL database now contains the 18 WorkLog tables in
the private `ems` schema. The public LMS/People schema is unchanged. No employee
profiles or real work logs were copied. RLS is enabled on all 18 tables. Browser
roles have no schema/table/sequence access. Do not expose `ems` in Data API settings.

`worklog_runtime` is a NOLOGIN permission role, not a usable account/password.
It permits backend operations within EMS, but cannot change schema or Django
migration history; audit records permit SELECT/INSERT only. This is a backend
trust boundary, not per-employee authorization. Django must enforce identity,
membership, approval and mentor permissions before production users are enabled.

Affan's app currently uses Django ORM and `DATABASE_URL`; a Supabase publishable
key cannot connect it to PostgreSQL. The deployment owner must provision a
dedicated server login inheriting `worklog_runtime` and configure the secret on
the hosting service. Do not share the postgres owner password or service-role
key. Keep developer testing on fake data. A public API for this private schema
has not been created by this migration.

Configure the server's PostgreSQL search_path to `ems,pg_catalog` (not public),
and use SSL. Django queries its unqualified table names in that schema. Keep a
separate deployment-only credential for reviewed migrations. Do not run a
migration automatically on runtime startup with owner credentials.

The imported schema includes Django migration history for the reviewed snapshot.
Run Django's normal migration/post-migration initialization with the authorized
deployment credential and the matching source revision to populate content types
and permissions. Do not invent/fake additional migration history. Future code
changes must supply actual Django migration files and be reviewed centrally.

Remaining work before enabling employees: Firebase-to-Django login, People UID
and person_id mapping, per-request central access checks, the permission fixes
in the repository review, and end-to-end tests. The tables alone do not implement
these features and do not grant any intern access.
