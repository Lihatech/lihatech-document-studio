# Affan: WorkLog integration handoff

Keep WorkLog as a separate Django application. Use the existing LihaTech Firebase
project for Google identity and the existing Supabase database for storage.
The database synchronization is already applied; your Django login integration
and application permissions still need implementation.

## 1. Configuration

The owner supplies these values privately. These placeholders are not credentials.

```dotenv
DATABASE_URL=postgresql://worklog_affan.PROJECT_REF:ENCODED_PASSWORD@POOLER_HOST:5432/postgres?sslmode=require
PGOPTIONS="-c search_path=ems,pg_catalog"
SUPABASE_URL=https://PROJECT_REF.supabase.co
SUPABASE_PUBLISHABLE_KEY=PUBLIC_PUBLISHABLE_KEY
FIREBASE_API_KEY=FIREBASE_WEB_API_KEY
FIREBASE_AUTH_DOMAIN=lihatech-document-studio.firebaseapp.com
FIREBASE_PROJECT_ID=lihatech-document-studio
FIREBASE_APP_ID=FIREBASE_WEB_APP_ID
```

The PostgreSQL connection serves Django ORM. The Supabase URL/public key are
needed separately to call the central identity RPC with a Firebase bearer token.
An API key cannot replace DATABASE_URL. Never use an owner database connection
or Supabase secret/service-role key in the browser. Keep .env out of Git.
The owner configures Firebase Admin credentials privately on the backend host;
the Firebase web configuration alone does not initialize backend verification.
For local development use http://localhost:8000. The owner authorizes localhost
and the eventual deployment hostname in Firebase and keeps Google sign-in enabled.

## 2. Source of truth and available records

LMS People -> public.people -> ems.accounts_user is already automatic.
Saving a valid unique email creates/updates the mapped account. Access disabled,
archiving or clearing the email deactivates it. Re-enabling access restores the
same account ID and preserves work history. Profiles without email wait for one.

Read people details from ems.accounts_user, not public.people or the document
registry. The runtime login cannot access those private central tables.

| Column | Meaning |
| --- | --- |
| id | Existing Django numeric user ID; use for project/log relationships |
| person_id | Unique UUID mapping to central People; legacy accounts may be NULL |
| person_code | Employee/intern code allocated centrally |
| full_name, first_name, last_name | Central name; full_name preserves the full value |
| email, phone, department, designation | Synchronized directory details |
| joining_date, ending_date | Optional date text; may contain legacy date formats |
| role | EMPLOYEE or INTERN for mapped People |
| is_active | Central portal access enabled and profile not archived |
| firebase_uid | Verified central identity; NULL until linked |

Synchronized accounts have unusable Django passwords. Remove separate password
login, temporary-password creation, reset/change-password, local user creation,
role/activation editing and edits to centrally controlled profile fields.
The runtime role can SELECT accounts_user and UPDATE only last_login/mentor_id;
it cannot INSERT/DELETE accounts or edit identity/access/password columns.

## 3. Google login and first-login binding

The existing LMS calls lms_session(), which resolves admin_profiles or students.
WorkLog must call ems_session() instead for People. Logging into LMS does not
automatically bind People/EMS identity. Do not create a second Firebase project.

1. Sign in with Google using the existing Firebase web configuration.
2. Obtain the current Firebase ID token and send it to Django over HTTPS in
   production. Protect login/session exchange against CSRF; never log the token.
3. Django verifies the token with Firebase Admin for the configured project,
   including revocation, and requires a verified email.
4. Call POST /rest/v1/rpc/ems_session on our Supabase URL with that same token
   as Authorization: Bearer TOKEN and the public publishable key as apikey.
5. The RPC checks central approval, uniquely matches the verified email, and
   binds the UID. It automatically synchronizes the UID into accounts_user.
6. Read the active mapped WorkLog account using the verified UID and returned
   person_id. Resolve the role from central/server data, never from the browser.

Illustrative backend core after Firebase Admin has been initialized:

```python
import json
import os
from urllib.request import Request, urlopen

from django.core.exceptions import PermissionDenied
from django.db import connection
from firebase_admin import auth

def resolve_employee_account(id_token):
    # Catch verification/network failures in the view and deny login safely.
    claims = auth.verify_id_token(id_token, check_revoked=True)
    if claims.get("email_verified") is not True:
        raise PermissionDenied("A verified Google account is required.")
    if claims.get("firebase", {}).get("sign_in_provider") != "google.com":
        raise PermissionDenied("Use Google sign-in.")

    request = Request(
        os.environ["SUPABASE_URL"].rstrip("/") + "/rest/v1/rpc/ems_session",
        data=b"{}",
        headers={
            "apikey": os.environ["SUPABASE_PUBLISHABLE_KEY"],
            "Authorization": "Bearer " + id_token,
            "Content-Type": "application/json",
        },
        method="POST",
    )
    with urlopen(request, timeout=10) as response:
        session = json.load(response)

    # Admins use the separate existing admin_profiles identity mapping.
    if session.get("role") not in ("employee", "intern"):
        raise PermissionDenied("This endpoint handles employee/intern login only.")

    with connection.cursor() as cursor:
        cursor.execute("""
            SELECT id, person_id, person_code, full_name, email, role
            FROM ems.accounts_user
            WHERE person_id = %s AND firebase_uid = %s
              AND is_active = true AND role = %s
        """, [session["person_id"], claims["uid"], session["role"].upper()])
        row = cursor.fetchone()
        if row is None:
            raise PermissionDenied("EMS access is not enabled.")
        return dict(zip([column[0] for column in cursor.description], row))
```

This is identity-resolution code, not a complete session endpoint. Add proper
error handling, CSRF protection, session handling and rate limiting. Do not store
or return raw tokens. Do not accept email, role or UID separately as proof of login.
Never assign firebase_uid directly or manually update the SQL to make a login work.

## 4. Sessions, termination and admins

Google login must not be the only authorization check. For every protected
request, verify the session and its bound Firebase UID, then re-read current
person_id/firebase_uid/is_active/role from accounts_user. Deny a NULL/unmapped UID,
disabled account or identity mismatch. Do not trust stale session role flags.
If Django sessions are used, retain the verified UID in the signed-in session
and compare it with the current row; changing the account email can rebind the
same numeric account to a different identity, and old sessions must not follow it.
Implement Firebase session/token revocation checking and session expiration too.

Do not let legacy local accounts or /django-admin/ password login bypass this
central gate. ems_session() returns {role: "admin"} for existing approved admins;
this does not create a WorkLog admin or return a People person_id. Agree a separate
server-controlled admin mapping with the owner. Do not auto-create an admin from
an email domain, frontend flag, or ordinary employee profile.

## 5. Required application permissions

| Role | Intended scope |
| --- | --- |
| Intern | Own logs/checklist and assigned projects/tasks |
| Employee | Own work; assigned interns only through explicit mentor permission |
| Admin | Centrally approved management permissions |
| Unregistered/disabled | No EMS access |

Fix the current broad project list/detail reads, scope=all intern visibility,
unrestricted intern-password resets and broad member management powers. Querysets
and mutation endpoints must enforce assignment, ownership and allowed fields.
The database runtime connection is trusted backend access to all EMS rows; it
does not enforce each website visitor's permissions. Never expose it in JavaScript.

## 6. Models and migrations

The central migration already added person_id, person_code, full_name,
firebase_uid, phone, joining_date and ending_date to accounts_user. Add these
nullable, editable=False fields to Django's model/migration state with a reviewed
SeparateDatabaseAndState migration, without repeating ADD COLUMN. Keep Django's
numeric IDs. See people-worklog-sync.md for field details.

Do not rerun supabase_migration.sql or automatic startup migrations. Send future
migrations to the owner for review/application with deployment-only credentials.
New tables/columns require permissions in the same reviewed migration. Keep all
new WorkLog tables private; do not expose ems through the Supabase Data API.

## 7. Connectivity and identity verification

Run python manage.py dbshell using the restricted connection:

```sql
show search_path;
select id, person_id, person_code, full_name, email, role, is_active,
       firebase_uid is not null as identity_linked
from ems.accounts_user
where person_id is not null
order by person_code;
```

Before first successful binding, firebase_uid can be NULL while is_active is
true. After the verified RPC it should be populated. Checking a UID exists is
not a substitute for validating the Firebase token that requests access.

Before handing back the code, test approved employee and intern login, denied
unregistered/unverified/invalid/revoked identities, two-intern data isolation,
cross-project restrictions, mentor boundaries, and denial on the next protected
request after the LMS admin disables access. Verify old sessions fail after an
email/UID change. No real employee accounts should be enabled for general use
until these application checks pass.

## Responsibilities

Affan: Django/Firebase integration, scoped application permissions, model state,
tests and reviewed code. Owner: credentials/console settings, backend Admin SDK
credentials, approved People/admin records, production migrations and deployment.

Reference code: src/lib/firebase.ts, src/lib/supabase.ts and src/lib/ems.ts in the
Document Studio repo. Database contract: docs/people-worklog-sync.md.
