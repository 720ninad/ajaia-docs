# Submission: Ajaia Docs

- **Live URL:** <https://ajaia-docs-ib24.onrender.com> (free tier, so the first load after it has been idle can take 30–60 s)
- **Walkthrough video (3:43):** <https://drive.google.com/file/d/1XepnJC_m-AmxB5DMD56x6ogyFbQNDDD4/view?usp=sharing> (also in `VIDEO_URL.txt`)
- **Source code:** <https://github.com/720ninad/ajaia-docs>
- **Test accounts** (password `Ajaia@2026` for all; the login screen also has one-click buttons):
  - `priya.sharma@ajaia.dev`: Product Manager; owns the "Q1 2027 Product Roadmap", shared with Arjun (editor) and Kavya (viewer)
  - `arjun.mehta@ajaia.dev`: Engineering Lead; can edit the roadmap
  - `ananya.iyer@ajaia.dev`: Design Lead; nothing is shared with her until Priya shares a document
  - `rohan.deshmukh@ajaia.dev`: QA Lead; can edit the "Sprint 24 Retrospective"
  - `kavya.nair@ajaia.dev`: Marketing Manager; view-only on the roadmap

## What's included

| Path | What it is |
|------|-----------|
| `README.md` | Overview, team accounts and sample data, local setup/run/test instructions, deployment steps, limitations |
| `ARCHITECTURE.md` | Architecture note: priorities, data model, save/concurrency design, scope cuts, next steps |
| `AI_WORKFLOW.md` | AI workflow note: tools, where they helped, what was changed or rejected, how it was verified |
| `SUBMISSION.md` | This file |
| `VIDEO_URL.txt` | Walkthrough video link |
| `client/` | React + Vite + TipTap front end |
| `server/` | Express 5 API, Postgres schema, sanitization and import, access control |
| `server/test/api.test.js` | Automated API tests (`npm test`) |
| `Dockerfile`, `render.yaml` | Container build and Render Blueprint (web service + free Postgres) |
| `package.json`, `package-lock.json` | npm workspaces root with pinned dependencies |

## Status

**Working end to end**

- Create, rename, edit, autosave, reopen and delete documents.
- Rich text: bold, italic, underline, strikethrough, H1–H3, bulleted and numbered lists, quotes, undo/redo.
- Import `.txt`, `.md` and `.docx` as new documents. Unsupported types are rejected with a clear message.
- Sharing by email with Viewer or Editor roles, role changes and revocation. The home screen separates *Owned by me* from *Shared with me*.
- Persistence in Postgres; formatting is preserved across refreshes.
- Concurrent-edit detection (409 plus a resolution banner) and live pickup of collaborators' saves.
- Validation and error handling on both client and server. 8 automated API tests pass.

**Incomplete or intentionally out of scope**

- Real-time co-editing with merged keystrokes (CRDT/OT). Concurrency is handled with optimistic locking instead.
- Real authentication (sign-up, password reset, token expiry). Users are seeded team accounts.
- Attachments, images, tables, comments and export.

**Next 2–4 hours:** version history with restore, Markdown/PDF export, session expiry and login rate-limiting, front-end component tests, and a Playwright test in CI. See `ARCHITECTURE.md` for details.
