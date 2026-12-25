# People to WorkLog synchronization

Migration: `20261223030000_people_worklog_sync.sql`.

The existing chain is now Document Studio registry -> public.people ->
ems.accounts_user. Create/edit a profile from LMS People; do not independently
create employee accounts in WorkLog. Changes commit in the same transaction.

Profiles with a valid unique email are backfilled, even when portal access is
off (their accounts are inactive). Missing-email profiles wait until an email
is saved; no fabricated addresses/accounts are created. Duplicate emails are
rejected. A pre-existing non-admin WorkLog account with the same email is linked
without changing its numeric ID. Privileged account conflicts require review.
Unrelated existing WorkLog accounts are not adopted, deleted or deactivated.

## Fields Affan can read from ems.accounts_user

- Existing Django `id` stays stable for all logs, projects and memberships.
- `person_id`: UUID reference to public.people.id (unique, nullable for legacy accounts).
- `person_code`: employee/intern ID allocated by LMS.
- `full_name`, `phone`, `joining_date`, `ending_date`: directory values.
- `firebase_uid`: verified central identity, populated when the People session binds.
- Existing email, first_name, last_name, department, designation and role sync from People.
- `is_active`: true only when People access_enabled is true and archived is false.

Full name is preserved; Django first_name/last_name and department/designation
are bounded by the existing Django column lengths. No salary/bank/identity-document
data is copied. Password is Django's unusable marker `!`; Firebase login is required.
The migration does not create Firebase users or implement the Django auth bridge.

Disabling access, archiving or clearing the source email makes the mapped account
inactive. Email/name/type changes and reactivation preserve its ID and history.
Removing email retains the previous account email for history but blocks access.
People cannot be hard-deleted while linked; archive them instead.

## Runtime permissions / required Django changes

The backend role retains SELECT on accounts_user and UPDATE only for last_login
and mentor_id. INSERT, DELETE and updates to central identity/activation/password
fields are denied. Remove local account creation, editing of central profile
fields, password changes/resets, activation toggles and role assignment workflows.
Configure Django authentication to use verified Firebase identity and recheck the
mapped account's current is_active and firebase_uid for each protected request.
Do not trust a user-supplied person_id/email or a cached role in the browser.
Existing unrelated accounts must not bypass this centralized Firebase gate.

Keep mentor changes behind admin/assignment checks. This runtime connection is
trusted backend access; it does not implement per-employee visibility for WorkLog.
Public People and private HR/document tables remain inaccessible to this login.

Add the new columns to User's Django migration state, with editable=False and
nullable fields, using a reviewed SeparateDatabaseAndState migration (no duplicate
ADD COLUMN statements). The public.people model is not needed: person_id can be
a UUIDField while the PostgreSQL FK remains managed by the central migrations.
No extra Django migration is falsely recorded by the central SQL migration.

## Read-only checks

```sql
select id, person_id, person_code, full_name, email, role, is_active
from ems.accounts_user
where person_id is not null;
```

With an admin database connection, find incomplete profiles by counting:

```sql
select count(*) from public.people where nullif(btrim(email),'') is null;
```

Run `node tests/peopleWorklogSync.mjs` for isolated regression tests. The test
requires the same temporary PGlite installation as personnel_database.mjs.
