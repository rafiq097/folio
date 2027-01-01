# AI work log

Real bugs, fixes and rejected approaches, written while building with Claude Code.

## Bugs found and fixed

1. **Typing could overwrite someone's work.** The conflict dialog opened with focus on "Keep mine". If it appeared while the user was typing, the next Space or Enter pressed that button and replaced the other person's version. All API and autosave tests passed. It was noticed in a browser screenshot, then reproduced: Bob's text was really overwritten. Fix: focus goes to the dialog title, so a button must be chosen on purpose. Re-run in Chrome: nothing is chosen by typing, and Bob's text stays.
2. **Mobile toolbar hid the list buttons.** At 375px wide they were off screen with no hint to scroll. The Share button in the dialog also wrapped badly. Fix: smaller button widths and a full-width Share button.
3. **Clumsy file check order.** The first import code had a special case for empty Word files. It was replaced: check the type, then emptiness, then convert.
4. **"Couldn't save" could scroll out of sight.** After the page became full height, the editor header scrolled away and took the save status with it. Found in a screenshot. Fix: the whole top bar stays on screen, with a browser check that scrolls and looks for the message.
5. **Screen readers would read "Documents slash".** The "/" after the back link was part of the link's name. A browser test failed to find the link, which exposed it. Fixed in the app, not in the test.

## Design: two versions rejected by the project owner

1. Mint and dark green, pill badges, round initials, a marketing tagline and spinners. Rejected for looking generic and AI-made.
2. White pages with hairline tables. Better, but rejected as too plain.
3. Kept: documents shown as real sheets of paper with their own text on them, on a blue desk. This added one small API field, a short preview that is cut and then sanitized again so it is always valid HTML.

## Wrong turns in the test scripts, not the app

- "Bob has no delete button" failed. The mobile flow ran at the same time as Bob on the same database and had made a document that Bob owns. Each flow now gets its own server and database.
- A Node 22 run picked a placeholder file instead of `node.exe`, so no server started. It was stopped and run again.

## Checks that the tests can fail

Three rules were broken on purpose in separate copies of the code:

| Broken rule | Result |
| --- | --- |
| Save ignores the version | 2 tests failed |
| Viewer check removed | 1 test failed |
| Word underline mapping removed | 1 test failed |

## Approaches rejected

- **Checking the version in code before saving.** Two saves at once could both pass. The check is inside the SQL update instead.
- **Saving on every keystroke, or letting saves overlap.** Autosave would conflict with itself. One save runs at a time.
- **TipTap's full starter kit.** It offers links, quotes and code that the server removes, so they would vanish on reopen. They are turned off.
- **TipTap's trailing empty line.** It counts as an edit, so opening a document could trigger a save. It is turned off, and a browser check confirms that opening does not save.
- **A default session secret in the code.** A random one is created on first local run, and production refuses to start without its own.
- **Falling back to a local database in production.** It would look fine and then lose documents on restart. The server stops with a clear message instead.
- **Renaming from the home page.** The title in the editor already does this, so it would be a second way to do the same thing.

## Not tested

- The typing-during-a-conflict flow on the live site, because it edits the sample document. It passed on the local production build.
- Browsers other than Chrome.
