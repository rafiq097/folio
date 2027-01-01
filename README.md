# Folio

A small document editor with sharing, inspired by Google Docs. You can write with basic formatting, import files, share with other people as viewer or editor, and never lose work to a silent overwrite.

Live app: <https://folio-uweg.onrender.com> (the first visit after a break can take about a minute)

Built with TypeScript, Node 22, Express, React, Vite, TipTap and SQLite (Turso in production).

## Run it

You need Node 22 or newer. No accounts, keys or `.env` file are needed.

```bash
npm ci
npm run build
npm start
```

Open <http://localhost:3000>. The database is created in `data/` on first start, with the demo users and one sample document.

For development with live reload, run `npm run dev` and open <http://localhost:5173>.

To start again with fresh data, stop the server and delete the `data/` folder.

## Test users

Sign-in is a mock. Pick a user on the first page. There are no passwords.

| User | Email | Sample document |
| --- | --- | --- |
| Alice | <alice@folio.test> | Owner |
| Bob | <bob@folio.test> | Editor |
| Carol | <carol@folio.test> | No access |

To be two people at once, use a normal window and a private window.

## Import files

- Supported types: `.txt`, `.md` and `.docx`
- Size limit: 2 MB
- Kept: headings, bulleted and numbered lists, bold, italic and underline
- Headings 4 to 6 become heading 3
- Links, code and tables are kept as plain text. Images are dropped.
- Text files must be UTF-8 (or UTF-16 with a byte order mark)

There are example files in `samples/`.

## Test

```bash
npm test
npm run typecheck
```

The tests cover access rules, version conflicts, sanitizing, formatting, file import and the autosave queue. Each API test uses its own in-memory database.

## Deploy to Render with Turso

Render's free disk is not permanent, so documents are stored in Turso. `render.yaml` holds the setup.

1. **Turso:** sign in at <https://app.turso.com> and create a database named `folio`. Copy its URL, which starts with `libsql://`. Create a database token with read and write access and copy it.
2. **GitHub:** push this project to a GitHub repository.
3. **Render:** sign in at <https://dashboard.render.com>, choose **New**, then **Blueprint**, and connect the repository. Render finds `render.yaml`.
4. Paste the Turso URL into `TURSO_DATABASE_URL` and the token into `TURSO_AUTH_TOKEN`. `SESSION_SECRET` is generated for you.
5. Choose **Apply** and wait for the first deploy. Open the service URL.

The free service sleeps when idle, so the first visit after a break can take about a minute.

In production the server refuses to start without the session secret and the Turso URL. This prevents a deploy that looks fine but loses documents.

| Variable | Needed in production | Purpose |
| --- | --- | --- |
| `SESSION_SECRET` | Yes | Signs the session cookie |
| `TURSO_DATABASE_URL` | Yes | Hosted database address |
| `TURSO_AUTH_TOKEN` | Yes, for Turso | Hosted database token |
| `PORT` | No | Defaults to 3000. Render sets it. |

## Project layout

| Folder | Contents |
| --- | --- |
| `server/` | Express API: routes, access rules, sessions, import, sanitizing |
| `client/` | React front end. The editor and autosave are in `client/src/editor/` |
| `shared/` | Types and limits used by both sides |
| `tests/` | Vitest and Supertest tests |
| `samples/` | Files to try the import with |
| `docs/screenshots/` | Screenshots from a real browser run |

See [ARCHITECTURE.md](ARCHITECTURE.md) for the decisions and [AI_WORKFLOW.md](AI_WORKFLOW.md) for how AI was used.
