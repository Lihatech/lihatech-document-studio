# EMS integration for Affan

People profiles now synchronize into `ems.accounts_user` after a valid email is
saved. See [people-worklog-sync.md](people-worklog-sync.md). Use its `person_id`
mapping and current `is_active` state; do not independently create user accounts.

Use Firebase Google sign-in from the existing web configuration. Create the
Supabase browser client with the public publishable key and an `accessToken`
callback that returns `firebaseAuth.currentUser.getIdToken()`. See
`src/lib/supabase.ts`. Never use a service-role key in the frontend.

After sign-in call `supabase.rpc('ems_session')`. This returns `role: admin`, or
`role: employee | intern` with `person_id`, `person_code`, and `full_name`.
Handle permission errors as access denied. Do not call `lms_session` for EMS;
the existing LMS session and routes remain for admin/student workflows.
The typed frontend helper is `src/lib/ems.ts`. Reuse it in the separate EMS app;
this does not introduce employee routes into the current LMS frontend.

An admin creates/edits the People profile, enters the Google email, and enables
employee/intern portal access. Access defaults off. First verified login links
the Firebase UID. Duplicate enabled email profiles are rejected. Changing the
email, disabling access or archiving clears the link. The People directory is
readable only by admins or its signed-in owner. Interns cannot write People or
read the private Document Studio registry. Do not provision interns as admins.

## Future tables

Submit SQL migrations and tests for review; the authorized maintainer applies
them to production. Public frontend configuration cannot create database tables.
Never give the frontend SQL, database passwords, Firebase Admin credentials or a
Supabase secret key. Keep production dashboard access with maintainers.

Every new table must enable RLS in the same migration before grants. Give only
the required operations to `anon, authenticated` because Firebase third-party
tokens can use either database role. Verify access through identity helpers,
never trusting frontend role flags or a supplied owner ID.

For personal progress rows use `person_id uuid references public.people(id)`.
A self-only policy uses `person_id = public.ems_person_id()` for both USING
(reads/updates/deletes) and WITH CHECK (inserts/updates). Admin permissions use
`public.has_admin_access()`. Do not grant employee UPDATE on task assignment,
ownership, status approval or administrative columns: use column grants or a
validated RPC. A row policy alone does not limit which columns can change.

Projects and tasks require explicit membership policies; a foreign key alone
does not grant access. Mentors need an explicit assignment relation and reviewed
policies; there is currently no mentor privilege. Internal reviews and salary
data must stay separate from learner-readable rows. Private file buckets need
their own storage policies using the same identity and membership checks.

Use the caller's Firebase token for database operations so RLS applies. A backend
using a service-role key bypasses RLS and must enforce authorization itself.
Test anonymous, unregistered, disabled, employee A, employee B, admin, forged
owner IDs, cross-project access, and protected-column writes before deploying
each migration. The current work adds the identity foundation, not projects or
tasks that have not yet been delivered.
