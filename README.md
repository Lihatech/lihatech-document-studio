<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# TechLiha LMS Admin + Document Studio

The Document Studio is now the admin shell for TechLiha Learn. The root route is the LMS admin overview; the existing invoice, certificate, letter, and payslip tools are available under the Document Studio module.

View your app in AI Studio: https://ai.studio/apps/d429c553-12a3-4e9c-9f68-2f6eae0c9cf4

## Run Locally

**Prerequisites:** Node.js; Python 3 for the LMS API. Local development uses your configured Firebase and Supabase projects and needs an internet connection.

1. Fill the frontend settings using [.env.example](.env.example). Copy it to `.env.development.local` if that file does not already exist; otherwise paste the settings into the existing file. This file overrides `.env.local` during development. Required values are the four Firebase web app settings, the Supabase URL, and a public publishable key (or legacy anon key). Set your allowed admin domain or exact emails too.
2. Enable Firebase Google sign-in, authorize `localhost`, connect Firebase authentication to Supabase, apply the database migrations, and provision your admin account as described in **Supabase configuration** below. Environment settings alone do not create the database or grant admin access.
3. From this project directory, run:

   ```powershell
   npm install
   npm run dev
   ```

4. Open http://localhost:3000. Sign in, then open **Documents → Letters → Letter of Intent → Create letter**. Restart Vite after changing environment settings.

For the full LMS, also fill [backend/.env.example](backend/.env.example) into `backend/.env` and start the API in a second terminal using the commands below. Required server settings are the Firebase project ID and service-account credentials, the Supabase URL, and a server secret/service-role key. Calendar credentials are only needed for mock interviews, and SMTP credentials are only needed for certificate email delivery. Letter creation and PDF downloads do not need those optional integrations.

`GEMINI_API_KEY` and `APP_URL` are not used by the current application. Keep server secrets in `backend/.env`; `VITE_*` values are exposed to the browser.

## Employee IDs, salary components, and document references

### Bulk letters

Open **Documents → Letters → select a letter type → Bulk generation**. Download that type's Excel or CSV template, fill one person per row, and upload the first worksheet (up to 200 people / 5 MB). Use ISO dates (`YYYY-MM-DD`) or actual Excel date cells. For internships, enter a whole monthly stipend, or set **No Stipend** to **Yes** and leave the stipend empty. The optional **Employee ID** column reuses an existing People profile. New offer candidates receive an employee ID only when their accepted offer is saved as a People profile.

Review row errors and previews before saving. Default issue date, authorized signatory, and stamp choice can be overridden per row. Saving issues all letters in one registry transaction and assigns document references. **Download PDFs (ZIP)** then exports one PDF per person. Offer PDFs can be downloaded before employee IDs are assigned. A failed PDF export can be retried without issuing the letters again. The importer and workflow checks are `npx tsx tests/bulkInternshipLetters.ts` and `node tests/personnel_workflow.mjs`.

Apply `supabase/migrations/20261208000000_personnel_ids_and_document_references.sql` after the existing migrations to enable personnel IDs and letter/payslip references. The database allocates `TL-101`, `TL-102`, etc. for new employees and interns, and separate yearly references such as `TL-LET-2026-0001` and `TL-PAY-2026-0001`. IDs are assigned when saved, are protected against concurrent allocation, and are not reused after archiving. Existing invoice and certificate numbering stays in place; old document references remain readable.

Apply **`supabase/migrations/20261209000000_people_from_accepted_offers.sql`** after the ID/reference migration. It stops automatic People creation from job offers, internship offers, and letters of intent, preserves existing profiles, and prevents the same offer creating multiple profiles.

After acceptance, open **Documents → People → Add / manage people → New Profile**. Choose **Create manually**, or **From offer letter → Select accepted offer** to populate the form from a saved job/internship offer. Review and edit the details, then save to assign the employee/intern ID. Offers already linked to People are excluded. The profile stores its source offer; later offer revisions do not overwrite the reviewed People details. Select saved People by name or ID in letters, payslips, and certificates to fill their details. For a monthly payslip range, create or select a saved profile first.

For new job offers, monthly gross equals monthly CTC less employer costs. Automatic Basic is 50% of monthly gross; HRA is 40% of Basic; Special Allowance is the remaining balance. Every amount can be edited, and each automatic component can be restored separately. These percentages are company defaults; statutory contributions and HRA tax exemption are separate calculations. Employer costs stay separate from employee payroll deductions. Negative or unbalanced component totals are rejected in both the editor and database.

Checks: `npx tsx tests/compensation.ts`, `npx tsx tests/offerProfile.ts`, `node tests/letterOfIntent.mjs`, `node tests/personnel_workflow.mjs --people-only`, `npm run lint`, and `npm run build`. `node tests/personnel_database.mjs` runs the registry migrations and SQL checks in temporary PGlite, testing the original migration before the accepted-offer change and the new lifecycle afterward. Set `PGLITE_MODULE` to an installed PGlite `dist/index.js` to use that standalone runner. Fixtures are rolled back; no live data is used.

## Admin routes

- `/` or `/lms` — LMS admin overview
- `/students` — student accounts, batch assignment, access, progress, and notes operations
- `/batches` — cohort dates, courses, instructors, membership, and progress operations
- `/courses` — course, lesson, video, syllabus, project, and publishing operations
- `/lectures` — live lecture scheduling, links, materials, recordings, and status operations
- `/mock-interviews` — mentor slots, capacity, bookings, feedback, and completion operations
- `/certificate-requests` — eligibility review, approval, generation, issuance, and revocation operations
- `/documents` — Document Studio module
- `/team` — invite instructors and admins, and review active staff/pending access invites
- `/reports` — LMS operational reports
- `/invoice/*`, `/certificate/*`, `/letter/*`, `/payslip/*` — existing document workflows

## FastAPI integration seam

The frontend API helper lives in `src/lib/lmsApi.ts` and attaches the current Firebase ID token as a bearer token. Keep LMS operations in FastAPI and PDF/document rendering in this React app.

### Run the FastAPI service locally

1. Apply the Supabase migrations below.
2. In PowerShell, from the repository root:

   ```powershell
   cd backend
   py -3 -m venv .venv
   .\.venv\Scripts\Activate.ps1
   pip install -r requirements.txt
   Copy-Item .env.example .env
   ```

3. Fill in `backend/.env` with the Firebase project ID, a path to a Firebase service-account JSON stored outside the repository, the Supabase project URL and secret key, and the frontend origin. Never put these server credentials in a `VITE_*` variable or commit them.
4. Start the API with `uvicorn main:app --reload --port 8000`.
5. In the frontend `.env.development.local`, leave `VITE_LMS_API_BASE_URL=""` to use Vite's `/api` proxy, or set it to `"http://localhost:8000/api"`. Restart Vite after changing it.

The team page creates a pending invitation without sending email. Share the app URL yourself. The invitee signs in with Google using the exact invited email; FastAPI verifies the Firebase ID token and atomically creates their active staff profile. Invites expire after seven days. Owners can invite admins or instructors; admins can invite instructors.

## Public certificate applications

`/certificate-request` is a public form using the student portal's certificate form styles: optional title, full name, email, course, Course/Internship choice, requested dates, and an internship domain/role when applicable. It creates a separate certificate applicant ID; it never creates an LMS account or batch enrollment. Admins review these details in the **Public certificate applications** section of `/certificate-requests` and use the existing certificate editor. Approval saves the PDF and sends it as an email attachment. A failed email can be retried from the list without approving again.

Apply `supabase/migrations/20261104000000_public_certificate_applications.sql` in Supabase SQL Editor after the existing migrations. These tables are private: only the authenticated admin API can read applications; public submissions go through the validated API. Configure the existing backend Firebase and Supabase server credentials, plus `HOSTINGER_SMTP_USER` (your full info@ mailbox) and `HOSTINGER_SMTP_PASSWORD` (mailbox password). Never prefix server credentials with `VITE_`.

For the expanded form, also apply `supabase/migrations/20261105000000_public_certificate_details.sql` before deploying the update. Existing applications retain their Course Completion default; new applications include dates and certificate type for admin review.

For local development, put server settings in `backend/.env`, run `uvicorn backend.main:app --port 8000`, then `npm run dev` in another terminal. Vite proxies `/api` to port 8000. Vercel uses the existing Python API entry point and API rewrites; add the same server settings in Vercel environment variables. Until the migration and SMTP credentials are configured, submissions/email will not work.

Checks: `npm run lint`, `npm run build`, `node tests/certificate_application_ui.mjs` (Vite running), and `.venv/Scripts/python -m unittest discover -s tests -p test_certificate_applications.py`. UI tests mock submission; email tests mock SMTP and do not send mail.

## Supabase configuration

Company settings (including compressed logo, signature, stamp, and partner images) are saved in the protected `company_settings` table and loaded after admin sign-in. Upload images in Settings and press Save; success appears only after Supabase accepts the save. The same branding is then available to authorized staff on other devices. Apply the existing Supabase migrations and configure Firebase third-party authentication before deploying this change. Browser storage is only a cache, not the shared source of truth.

Run `node tests/branding.mjs` to check branding persistence and shared-storage failure handling.

The Supabase schema for the LMS admin panel is in `supabase/migrations/`. It includes students, batches, courses, lessons, access control, lectures, mock interviews, certificate requests, document metadata, staff invitations, admin activity, and a private `document-assets` bucket for branding assets.

Add `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, and the Firebase web app values to `.env.local`. The older `VITE_SUPABASE_ANON_KEY` is supported as a fallback. Firebase handles Google sign-in; the Firebase ID token is passed to Supabase for database requests.

Enable Google in Firebase Console under **Authentication → Sign-in method** and set the support email. Add `localhost` and your deployed app domain under **Authentication → Settings → Authorized domains**.

In Google Cloud Console, use the OAuth client associated with this Firebase project. Its authorized redirect URI must include `https://lihatech-document-studio.firebaseapp.com/__/auth/handler`; add your app origins (`http://localhost:3000` and the deployed origin) as authorized JavaScript origins. If Firebase already configured its OAuth client, leave those values as they are.

In Supabase, go to **Authentication → Third-Party Auth → Add integration → Firebase** and enter project ID `lihatech-document-studio`. The local CLI config is set to that Firebase project too.

Apply pending migrations once with:

```bash
supabase db push --linked
```

Provision the first owner once by copying their Firebase UID from Firebase Console → Authentication → Users, then running this in Supabase SQL Editor with the owner's actual email and full UID:

```sql
insert into public.admin_profiles (firebase_uid, email, full_name, role)
values ('FIREBASE_UID', 'admin@techliha.com', 'Admin Name', 'owner');
```

Only the first owner needs manual SQL setup. Additional instructors/admins are added from the Team page. The admin profile and RLS policies restrict database access to active Firebase UIDs. Generated certificates remain on-demand PDFs; the database stores their metadata rather than PDF blobs.
