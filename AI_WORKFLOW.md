# AI workflow

## Tools

- **Claude Code (Claude Opus 5.6)** wrote the code, tests and documents in this repository, from a written brief and with direction from me along the way.
- **Playwright with Chrome**, run by Claude Code, for the browser checks and screenshots.

## Where AI saved time

- Setting up one TypeScript project for the API, front end and tests.
- Writing tests next to the features, including bad files and simultaneous saves.
- Running Alice, Bob and Carol in separate browser sessions at once, which is slow to do by hand.
- Finding problems in screenshots that the automated tests had missed.

## What I did

- Set the scope: the features, what not to build, and the honesty rules.
- Rejected two designs. The first looked generic and AI-made. The second was too plain. The third is the one you see.
- Looked at the browser screenshots, used the app myself and read code.

## What was changed or rejected

| First version | Problem | Now |
| --- | --- | --- |
| Conflict dialog opened with focus on "Keep mine" | Typing could press it and overwrite another person's text. Reproduced in Chrome. | Focus is on the title. A choice must be made on purpose. |
| Header scrolled with the page | "Couldn't save" could be out of sight | The top bar stays on screen |
| Mobile toolbar | List buttons were off screen | Everything fits at 375px |
| Generic card design | Looked AI-made | Documents shown as sheets of paper |

Approaches that were rejected while building, such as checking the version outside the SQL update, are in [AI_LOG.md](AI_LOG.md).

## How it was verified

- **35 automated tests** for access rules, conflicts, sanitizing, formatting, import, previews and autosave.
- **Broken on purpose:** the version check, the viewer check and the Word underline mapping were each removed in a copy. The matching tests failed each time.
- **Four browser flows in Chrome,** against the production build on Node 22: editing and import, sharing and conflicts, typing during a conflict, and a phone-size screen.
- **Live site:** the editing, sharing and phone-size flows were run again on the deployed app with its Turso database. The test documents were then removed.
- **Clean clone:** install, type check, tests, build and start worked from a fresh copy of the repository.

## Not verified

- Browsers other than Chrome
