# Letter of Intent

`letterOfIntent.json` was extracted directly from the supplied two-page Word template on 9 December 2026. It preserves the source wording, spelling, punctuation, table cells, numbered documentation list, and blank candidate acceptance lines. Only `{{...}}` detail placeholders are substituted. The page split follows the Word document's recorded page break.

The logo, watermark, signature and stamp under `src/assets/letter-of-intent` were extracted from the same document. Stamp visibility is controlled by each letter's `includeStamp` value. Removing the stamp leaves the signature and all template text intact.

The online/unpaid terms are fixed. The editor and bulk template expose only recipient, role, duration, joining date, office location, acceptance deadline/time (IST), reference and signatory details. A blank joining date prints `To be communicated`. Arbitrary legacy `intentTerms` and compensation fields do not change this approved wording.

`node tests/letterOfIntent.mjs` locks the canonical wording with a SHA-256 assertion and checks preview/PDF text parity and both stamp choices. `node tests/renderIntent.mjs` renders two real sample PDFs into the system temporary directory for layout inspection.
