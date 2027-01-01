# Folio: submission for Ajaia

Folio is a small document editor with sharing. Write with basic formatting, import files, share as viewer or editor, and get a clear choice instead of a silent overwrite when two people edit at once.

## Links

- Google Drive folder: <https://drive.google.com/drive/folders/1sGMxyw_XztKk1XxovXVeSaTfA4g5IUug>
- Live app: <https://folio-uweg.onrender.com>
- Code on GitHub: <https://github.com/rafiq097/folio>
- Video: <https://drive.google.com/file/d/1EeH-SpineHtHtF5XxpE7VpWenazvC3G0/view?usp=sharing>

The live app is on a free plan that sleeps when idle. The first visit can take about a minute.

## Test users

Pick a user on the first page. There are no passwords.

| User | Email | Sample document |
| --- | --- | --- |
| Alice | <alice@folio.test> | Owner |
| Bob | <bob@folio.test> | Editor |
| Carol | <carol@folio.test> | No access |

## Two-minute walkthrough

Use a normal window for Alice and a private window for Bob.

1. Sign in as **Alice**. Choose **New document**, type a title and some text, and use the toolbar. Watch "Saving..." turn into "Saved". Reload the page: everything is still there.
2. Choose **Documents**, then **Import file**, and pick `samples/project-brief.docx`. Headings, lists, bold, italic and underline are kept.
3. Open **Welcome to Folio** as Alice. In the private window, sign in as **Bob** and open the same document from "Shared with you".
4. Type something as Bob and wait for "Saved". Then type as Alice. Folio shows that there is a newer version and asks which one to keep.
5. As Alice, choose **Share** and change Bob to **Viewer**. Reload as Bob: the page is now "View only".
6. Sign in as **Carol** and open the same document address. She gets "Document not found".

## What works

- Create, rename, edit, reopen and delete documents
- Bold, italic, underline, headings 1 to 3, both list types, undo and redo
- Autosave with Saving, Saved and Couldn't save, plus retry and a warning before leaving with unsaved text
- Version conflicts: a stale save gets a 409 and the user chooses a version
- Import of .txt, .md and .docx up to 2 MB, with a clear message for wrong, empty, damaged and oversized files
- Sharing as viewer or editor, changing the role and removing access, all enforced on the server. Roles are the optional stretch I chose.
- HTML sanitized on every write
- Phone-size layout, with empty, loading and error states

Checked with 35 automated tests and four browser flows in Chrome against the production build. Three of those flows also passed on the live site.

## What is incomplete

- In a conflict you keep one whole version. There is no merge and no history to undo the choice.
- A viewer must reload to see new edits.
- Sign-in is a mock, so the live app is open to anyone and must not hold private text. There is no rate limiting.
- Import turns links, code and tables into plain text, and drops images.
- Tested in Chrome only.

Left out on purpose: real-time editing, comments, version history, real passwords, folders and image upload. The reasons are in ARCHITECTURE.md.

## What I would build in the next 2 to 4 hours

1. A side by side view in the conflict dialog, so the choice is informed.
2. A saved copy of the version that "Keep mine" replaces, so it can be restored.
3. A notice for people with the document open when a newer version exists, before they start typing.
4. The browser flows added to the repository and run on every push, in Firefox and Safari too.

## Run it locally

Needs Node 22 or newer. No accounts or keys.

```bash
npm ci
npm run build
npm start
```

Open <http://localhost:3000>. Run the tests with `npm test`.

## What is included

| Item | What it is |
| --- | --- |
| `server/`, `client/`, `shared/` | Source code |
| `tests/` | Automated tests |
| `samples/` | Files to try the import with |
| `docs/screenshots/` | Screenshots from the browser run |
| [README.md](https://github.com/rafiq097/folio/blob/main/README.md) | Setup, run, test, deploy, file types and test users |
| [ARCHITECTURE.md](https://github.com/rafiq097/folio/blob/main/ARCHITECTURE.md) | What was prioritized, what was cut, and why |
| [AI_WORKFLOW.md](https://github.com/rafiq097/folio/blob/main/AI_WORKFLOW.md) | How AI was used and checked |
| `AI_LOG.md` | Bugs, fixes and rejected approaches, logged during the work |
| `video-url.txt` | Link to the walkthrough video |
| `render.yaml` | Deployment setup |
