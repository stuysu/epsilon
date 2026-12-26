# SU Applications

This module implements the supplied `codex-su-applications/INSTRUCTIONS.md`,
`LOCAL_ENV.md`, `OLD_APP_FACTS.md` and `PHASE4_GO.md` in the sibling task folder.
Keep existing Epsilon tokens, Instrument Serif display headings, Inter content,
Boxicons, shared accessible dialogs, and mobile navigation clearance.

Use explicit safe columns for listings. Secrets stay browser-local except for
browser-to-Google Drive metadata storage; Drive tokens stay in memory. Only the
Drive file ID reaches Supabase for recovery. Full status checks and every result
reveal require student consent. The default anonymity is hybrid.

Student caches of anything learned with an Anonymity ID (status events,
viewed results) are scoped to the current secret, so switching Google account
or starting over refetches. Updates posted to everyone need no ID; Home loads
them for every card with one `get_application_broadcasts_many` call. List
cards select `LISTING_COLUMNS`, without the description or form link.

Unit tests for the pure helpers in `lib/` run with `npm test`. The markdown
sanitizer's full DOM test is skipped until the test setup has a DOM.

Organizer captions identify SU departments and caucuses. Admin permission is
currently global (`ADMIN` or `APPLICATIONS`). The three-active-applications cap
is an honor-system warning. Google Forms remain external.

Local verification uses only `localsb` and synthetic QA records. Real Google
Drive access still needs the existing client's authorized JavaScript origins.
No production cutover is authorized. Never connect to the old-app droplet.

Phase 5 still includes an offline, idempotent Drive-file-ID SQL import generator
with a three-row fixture test; it must not connect to any database.

## Administration

Phase 4 routes live under `admin/`, gated by global `ADMIN` or `APPLICATIONS`.
Student queries enumerate columns on `applications_public`; admin queries use
`applications` with admin-only RLS so saved decision messages can be reloaded.
The filtered public view never exposes decision messages.

Settings upload images to the public `apply` bucket with admin-only write
policies. See the database README for the bucket and policy SQL; automated setup
and QA created the bucket only on `localsb`.

The viewer-email function verifies JWTs and permissions. Local requests explicitly
send `dry_run: true`, which the server always honors. The server sends real email
only when `APPLY_EMAIL_MODE=send` is set. It logs counts only, never addresses,
tokens, subject or body. Real SMTP sending has not been exercised yet. The UI
reports the actual returned delivery mode.
