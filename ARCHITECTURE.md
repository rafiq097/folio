# Architecture

One Express server serves the JSON API and the built React app. Data is in SQLite: a local file by default, or hosted Turso in production. The same client library and the same SQL work for both.

```
Browser (React, TipTap)  ->  Express API  ->  access check  ->  sanitize  ->  SQLite or Turso
```

## What was prioritized

**Not losing work.** This matters most in an editor, so it got the most care.

- Each document has a version number. A save says which version it started from.
- The check is inside the SQL: `UPDATE ... WHERE id = ? AND version = ?`. Two saves at the same moment cannot both win.
- The loser gets a 409 with the latest version. The user then picks "Load latest" or "Keep mine". The dialog cannot be dismissed, and it does not put focus on a button, so typing cannot choose by accident.
- Autosave waits for a 0.8 second pause and sends one save at a time. A failed save keeps the text and offers a retry. Leaving the page saves first, and asks if that fails.

**Access rules on the server.** One SQL condition finds only documents the user owns or has been given. Without access the answer is 404, the same as for a document that does not exist, so ids cannot be probed. People with access but too few rights get 403. The UI hides buttons too, but only for convenience.

**Safe content.** Every write goes through one allow-list: paragraphs, headings 1 to 3, lists, bold, italic, underline and line breaks. No attributes are kept. The editor is limited to the same set, so nothing vanishes on reopen.

**Honest imports.** Files are checked for type, size, readable text and damage, each with its own message. Word files that would unpack to more than 30 MB are refused.

**A home page you can scan.** Documents appear as small pages with their own text. The server sends only the first 1500 characters of each, cleaned again after the cut.

## Data

| Table | Columns |
| --- | --- |
| `users` | id, email, name |
| `documents` | id, owner, title, HTML content, version, last saved time and person |
| `shares` | document, user, role (viewer or editor) |

Content is stored as HTML because the editor, Mammoth and Markdown all produce it, and it is easy to sanitize. The cost is that merging two versions is harder than with a structured format.

## What was cut, and why

| Cut | Why |
| --- | --- |
| Real-time editing | Needs a merge engine and live connections. Version checks give safety at a small part of the cost. |
| Comments, version history | Useful, but not needed to prove the main flow |
| Real passwords | The task is about documents. Mock users let a reviewer switch people in seconds. |
| Folders, image upload | More screens and storage, with little added to the core idea |
| Merging in a conflict | The user picks one whole version. A side by side view would be the next step. |

## Known limits

- "Keep mine" replaces the other person's version, and there is no history to get it back.
- A viewer must reload to see new edits.
- Anyone can sign in as any demo user, so a public deployment must not hold private text.
- There is no rate limiting.
