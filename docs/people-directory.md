# People directory

The People page has Employee and Intern category cards. New employees retain the
existing TL-101 numbering; new interns use an independent TL-INT-101 sequence.
Existing IDs and historical document references are preserved.

Apply `supabase/migrations/20261221000000_people_directory.sql` after all existing
migrations. It creates `people`, backfills saved employee/intern profiles, and
keeps the directory updated through an AFTER trigger on the document registry.
The migration should be applied transactionally and recorded in migration history.

During this compatibility phase, `document_studio_records` remains the write
source. Use the existing version-checked save RPC; do not write directly to
`people`. Its UUID is available for future EMS project/task foreign keys.
The optional `student_id` is a unique LMS link and must be linked explicitly;
matching names or emails do not automatically grant LMS access.

Only authorized admins can read the directory. Salary, bank, and identity-document
fields stay in the protected registry. The directory holds basic contact and
employment fields. Dates remain text to preserve older manually formatted dates.

Validate with `npm run lint`, `npm run build`, and
`node tests/personnel_database.mjs` (requires the temporary PGlite test install
described in that runner). No new projects/tasks feature is included here.
