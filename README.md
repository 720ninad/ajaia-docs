# Ajaia Docs

A lightweight collaborative document editor inspired by Google Docs. You can create documents, format them as rich text, import files, and share documents with other users as viewers or editors. Documents are stored in Postgres.

- **Live demo:** <https://ajaia-docs-ib24.onrender.com>
- **Stack:** React 19 + Vite + TipTap 3 (client), Node 22 + Express 5 (API), PostgreSQL (`pg` in production, embedded [PGlite](https://pglite.dev) locally and in tests)

## Team accounts and sample data

On first boot the app seeds a small team and six realistic documents. All accounts use the password **`Ajaia@2026`**. The login screen also has one-click sign-in buttons for each account.

| User | Email | Role | What to try |
|------|-------|------|-------------|
| Priya Sharma | `priya.sharma@ajaia.dev` | Product Manager | Owns *Q1 2027 Product Roadmap* (shared with Arjun as editor and Kavya as viewer) and a private *Customer Interview Notes* doc. Can share, change roles or revoke access |
| Arjun Mehta | `arjun.mehta@ajaia.dev` | Engineering Lead | Edits the roadmap; owns *Sprint 24 Retrospective* |
| Ananya Iyer | `ananya.iyer@ajaia.dev` | Design Lead | Owns *Design System Audit*. Nothing is shared with her yet, so she can't see Priya's documents |
| Rohan Deshmukh | `rohan.deshmukh@ajaia.dev` | QA Lead | Edits the sprint retrospective; owns *Release 2.4 QA Checklist* |
| Kavya Nair | `kavya.nair@ajaia.dev` | Marketing Manager | View-only on the roadmap; owns *Republic Day Campaign Brief* |

The names, roles and documents are realistic sample data, not real people or customers. They live in `server/src/seed-data.js`.

**Suggested walkthrough:**

1. Sign in as Priya. Open *Q1 2027 Product Roadmap*, edit and format some text, rename the doc, and refresh to confirm everything persisted.
2. Click **Share** and add `ananya.iyer@ajaia.dev` with **Can view**.
3. Click **Switch user** and sign in as Ananya. The roadmap now appears under *Shared with me* as view-only, and the editor is read-only.
4. Sign in as Arjun in a second browser or a private window and open the same roadmap. Priya's saves appear within about 5 seconds. If both people edit at the same moment, the second save gets a conflict banner instead of silently overwriting the other person's work.
5. Click **Import file** and upload a `.md`, `.txt` or `.docx` file. It becomes a new editable document.

## Features

| Area | What works |
|------|-----------|
| Documents | Create, rename (inline title), edit, delete (owner only), reopen. Autosaves 0.8 s after you stop typing; <kbd>Ctrl</kbd>+<kbd>S</kbd> saves immediately; the save status is always visible; you get a warning if you close the tab with unsaved changes |
| Formatting | Bold, italic, underline, strikethrough, Normal/H1/H2/H3, bulleted and numbered lists, quotes, undo/redo, clear formatting, standard keyboard shortcuts |
| File upload | **Import `.txt`, `.md`, `.docx` (max 5 MB) as a new document.** Markdown and Word headings, lists and bold/italic are preserved. Other file types are rejected with a clear message in the UI and from the API |
| Sharing | Each document has one owner. The owner shares by email with the **Viewer** or **Editor** role, and can change roles or revoke access. Viewers can read but not edit; editors can edit but not re-share or delete. The home screen separates **Owned by me** from **Shared with me** |
| Persistence | Postgres tables for users, sessions, documents and shares. Content is stored as sanitized HTML, so formatting survives a round trip |
| Collaboration (stretch) | Optimistic concurrency with a document `version` (HTTP 409 plus a resolution banner). Polling picks up collaborators' saves when you have no unsaved edits |

## Run locally

Requires **Node.js 22+**. You don't need a database install or Docker: without `DATABASE_URL`, the server uses embedded PGlite (Postgres compiled to WASM) and stores its data in `server/data/`.

```bash
npm install
npm run build      # builds the React client into client/dist
npm start          # API + client on http://localhost:4000
```

To develop with hot reload:

```bash
npm run dev        # API on :4000 (node --watch) + Vite on http://localhost:5173 (proxies /api)
```

To run the tests:

```bash
npm test           # Vitest + Supertest API tests against an in-memory PGlite database
```

### Environment variables

| Variable | Default | Purpose |
|----------|---------|---------|
| `PORT` | `4000` | HTTP port |
| `DATABASE_URL` | _(unset)_ | Postgres connection string. When it's unset, the server uses PGlite |
| `DATABASE_SSL` | `false` | Set to `true` for Postgres hosts that require SSL (e.g. external connection strings) |
| `DATA_DIR` | `server/data` | PGlite data directory (only used when `DATABASE_URL` is unset) |

To reset the local data, stop the server and delete `server/data/`. The schema and seed data are recreated on the next start.

## Deploy (Render, free tier)

The repo includes a `Dockerfile` and a `render.yaml` Blueprint.

1. Push the repo to GitHub.
2. In Render, choose **New → Blueprint** and select the repo. This creates the `ajaia-docs` web service (Docker, free plan) and the `ajaia-docs-db` Postgres database (free plan), and connects them with `DATABASE_URL`.
3. Wait for the health check at `/api/health` to pass, then open the service URL.

The schema migrates and the sample team and documents are seeded automatically on first boot (only when the users table is empty, so an existing database keeps its old data). Free Render services sleep when idle, so the first request can take about 30–60 s. Render's free Postgres expires after 30 days. If you can't create a database, delete `DATABASE_URL` and the app falls back to PGlite on the container's disk; that data resets on every redeploy.

## Project layout

```
client/                 React app (Vite)
  src/components/       Login, DocList, EditorPage (autosave/conflicts), Toolbar, ShareDialog
  src/api.js            fetch wrapper with auth and error normalisation
server/
  src/app.js            Express app factory (used by index.js and the tests)
  src/db.js             pg / PGlite adapter, migrations, seed data
  src/schema.sql        tables and indexes
  src/content.js        HTML sanitising, validation, file → document conversion
  src/routes/           auth + documents/shares routes (access control lives here)
  test/api.test.js      API tests
Dockerfile, render.yaml deployment
ARCHITECTURE.md         design notes and trade-offs
AI_WORKFLOW.md          how AI tools were used
```

## Known limitations

- Collaboration isn't real time (no CRDT or OT). Saves are whole-document with optimistic locking. Concurrent edits are detected and resolved explicitly, but they aren't merged.
- Authentication is a simple password login with seeded accounts: no sign-up or password reset, and session tokens don't expire.
- Import only creates new documents; you can't import into an existing draft. `.docx` import keeps text structure (headings, lists, emphasis) but drops images, tables and styling.
