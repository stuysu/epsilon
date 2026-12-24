<div align="center">
  <img src="https://github.com/user-attachments/assets/09056c5d-e5f2-4332-9f23-ae4548c38f04" alt="Core Logo Large Gradient" width="400px" />
</div>

<div align="center">
  The all-in-one platform for Stuyvesant High School's needs.

https://epsilon.stuysu.org/

[**Developer Wiki**](https://github.com/stuysu/epsilon/wiki)

</div>

---

<img src="https://cdn.prod.website-files.com/671312f4e1fa4a0d668cd34f/67c4982b7809fd043929a242_67565fe705f625f86a6b68ca_Login-p-2600.png" alt="Epsilon Preview"/>

## Services

### StuyActivities

StuyActivities is an integral part of the Clubs & Pubs experience at Stuyvesant High School. Students and faculty use it
to charter new clubs, reserve meetings, manage memberships, post updates, and so much more.

### Calendar

The Calendar is a comprehensive view of meetings and events happening at Stuyvesant High School.

### Valentine's

Valentine's is a platform for students to send and receive Valentine's Day messages anonymously.

### Opportunities

Opportunities brings Mr. Blumm's Opportunity Bulletin into Epsilon. Students can browse internships, programs,
volunteer work, contests, and scholarships. They can filter by category, deadline, cost, or who a listing is open to,
and save the ones they want to come back to. Admins publish each new bulletin by uploading its PDF and reviewing the
entries before they go live.

### SU Applications

`/apply` lists Student Union and caucus positions, links to Google Forms, and
shows application updates and released results. Organizer captions distinguish
who is recruiting. Hybrid and full anonymity have explicit disclosures. Checking
status sends the Anonymity ID. Epsilon keeps an hourly count per account without storing which application or ID was checked. Viewing a result records it
with the account, and organizers see the name and decision but never the ID.
The browser stores/restores its secret directly through Google Drive; Epsilon
stores only the Drive file ID for recovery.

### Voting (Future)

Voting is a platform for students to vote on future SU leaders.

### Arista (Separate)

A separate platform for Arista members to manage their membership, post updates, and manage events, at
[stuyarista.org](https://stuyarista.org/).

## Stack

- Typescript + React -> Netlify
- Supabase = Postgres -> Docker -> Digital Ocean
- [Epsilon Frontend](https://github.com/stuysu/epsilon/wiki/Frontend) (this repo)
- [Epsilon Backend](https://github.com/stuysu/epsilon-database)
- [Epsilon Functions](https://github.com/stuysu/epsilon-functions)

## Development

- [Local setup](docs/local-setup.md): local Supabase, fake data, test logins, functions, Mailpit
- [Release checklist](docs/release-checklist.md): database → functions → site
- [GitHub Actions](docs/github-actions.md): CI and the secrets the bulletin import needs
- [Contributing](CONTRIBUTING.md)

Scripts: `npm start` (dev server), `npm run lint`, `npm test` (unit tests), `npm run build` (type check + build), `npm run preview`.

## SU Applications setup

Set `REACT_APP_GOOGLE_DRIVE_CLIENT_ID` to the **existing** old applications OAuth
client ID (the public client ID recorded in the supplied `LOCAL_ENV.md`). Reuse
that client so its existing `appProperties` remain readable; do not create a new
client or put a client secret, service-role key or Drive token in frontend env.

The OAuth project owner must authorize these JavaScript origins:

- `http://127.0.0.1:3000`
- `https://epsilon.stuysu.org`

Use the existing `REACT_APP_SUPABASE_URL`, `REACT_APP_SUPABASE_ANON_KEY` and
`REACT_APP_PUBLIC_URL` settings for the intended environment. Local development
uses `http://127.0.0.1:54321` for Supabase and `http://127.0.0.1:3000` for the site.
Never use production for development or automated QA. Env files stay uncommitted.

Before releasing this frontend, apply migrations 067, 068, 069 and 071 from epsilon-database in order,
create the public `apply` bucket with its admin-only write policies, grant
`APPLICATIONS` to approved organizers, deploy `apply-email-viewers` and `apply-notify` in dry-run
mode, and run the owner-reviewed Drive-file-ID import SQL. The database README
contains the exact production order and SQL; the functions README lists server
variables. Existing `ADMIN` users already have Applications access.

Descriptions and messages use `marked` plus DOMPurify. Student listing queries
use the safe `applications_public` view; events/results use RPCs. Admin pages
under `/apply/admin` use the existing shared inputs and dialogs. See
`src/modules/applications/README.md` for module details.

Run `npm ci`, `npm run lint` and `npm run build`. The local dev server
is `npm start -- --host 127.0.0.1`. Actual Drive consent/recovery still needs a
manual check after the OAuth origins are updated. No old-site cutover or
production deployment is performed by this implementation task.
