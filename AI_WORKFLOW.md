# AI workflow note

## Tools used

- **GitHub Copilot (agent mode in VS Code):** scaffolding, writing most of the first-draft code, running tests and builds, and driving a real browser through Playwright to check the UI.
- **Me:** chose the scope, the stack and the trade-offs, reviewed the output, and decided what to keep.

## Where AI materially sped things up

- **Boilerplate across the stack.** It produced the Express routes, the SQL schema, the React components and the CSS in minutes instead of hours. That left the timebox for the parts that need judgment: access rules, the save and conflict model, and the scope cuts.
- **Library details.** It got TipTap 3 specifics right (`useEditorState` for toolbar state, StarterKit now bundling Underline/Link), as well as Express 5's async error handling, multer limits, and the mammoth and marked conversion APIs.
- **Test-first checks on access control.** It drafted the Supertest scenarios (owner → viewer → editor → revoked) quickly. I reviewed them to make sure they encode the rules I wanted, for example that an unauthorized user gets 404 rather than 403.

## What I changed or rejected

- **A silent startup bug.** In the first run, another local process already held port 3000. Express 5 passes listen errors to the callback, and the generated callback ignored them, so the app printed "listening" and then exited. I added proper error handling and moved the default port to 4000.
- **A false "Unsaved changes" state.** Calling `editor.setEditable()` emits an update event, so every document looked dirty as soon as it opened and triggered a pointless save. I fixed it with `setEditable(canEdit, false)`.
- **Text-encoding corruption.** A scripted edit through Windows PowerShell 5 re-encoded a UTF-8 file as cp1252, turning `←` into `â†`. I noticed it in the browser snapshot and repaired the file byte-for-byte.
- **A "Switch user" bug.** Switching user kept the current `#/doc/:id` URL, so the next user was dropped straight into someone else's document. Sign-out now returns to the document list.
- **Rejected ideas:**
  - *Using `sqlite` for speed.* I kept Postgres because it was a stated preference and production parity matters. PGlite gave the zero-install benefit without changing the SQL dialect.
  - *Last-write-wins autosave.* It's simpler, but it loses data silently.
  - *Adding WebSockets or Yjs.* Too much risk for the timebox. I documented it as a scope cut instead.

## How I verified correctness and quality

- **Automated:** 8 API tests (Vitest + Supertest) against a real Postgres engine (PGlite). They cover auth, the seeded team and documents, the full share lifecycle and role enforcement, validation, HTML sanitization (`<script>` and `onclick` stripped), rename and persistence, 409 conflicts, and import of `.md`/`.txt` plus rejection of unsupported or corrupt files.
- **Production DB path:** ran the server with `DATABASE_URL` against a Postgres wire-protocol server and exercised migrate → seed → login → list → versioned update through the real `pg` driver.
- **Browser end-to-end (Playwright via the agent):**
  - Formatted text, a heading and a rename survive a reload.
  - Sharing as viewer makes the editor read-only with a banner.
  - Markdown import keeps the heading and list structure.
  - An unsupported file shows a clear error.
  - Another user's save appears live.
  - A simultaneous edit raises the conflict banner and resolves correctly.
- **UX review:** I read accessibility snapshots and screenshots to check labels, roles and button names (the toolbar buttons have `aria-pressed` and keyboard-shortcut titles), and that empty, loading and error states read sensibly.
