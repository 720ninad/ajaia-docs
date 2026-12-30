# Architecture note

## What I optimised for

The brief asks for depth in a few areas rather than shallow coverage of many, so I chose three things to get right:

1. **A trustworthy editing loop.** Typing should never silently lose work. That's why the app has autosave with a visible status, a save queue, Ctrl+S, an unload guard, and optimistic concurrency so two people can't overwrite each other without being told.
2. **Correct access control.** The server enforces the sharing rules on every route, not just the UI. The automated tests focus on these rules.
3. **One-command setup and deploy.** Reviewers shouldn't need to install Postgres or pay for anything.

## Shape of the system

```
React SPA (TipTap) ──fetch /api──▶ Express 5 ──▶ db adapter ──▶ Postgres (Render)
        ▲                                              └──────▶ PGlite (local / tests)
        └──────── served as static files by the same Express process
```

- **One deployable unit.** Express serves the built React app and the JSON API from one origin. That means no CORS, one Docker image, and one Render service.
- **Database adapter.** `server/src/db.js` exposes only `query(sql, params) → rows`. In production it wraps a `pg` pool; locally and in tests it wraps PGlite, which is real Postgres compiled to WASM. Because the same SQL runs everywhere, the tests exercise real Postgres semantics such as `ON CONFLICT`, `RETURNING` and `CHECK` constraints, which an in-memory mock wouldn't. I also smoke-tested the `pg` path against a Postgres wire-protocol server.
- **App factory.** `createApp({ db })` takes its dependencies as arguments, so the tests build a fresh app against an in-memory database without starting a network server.

## Data model

```
users(id, email UNIQUE, name, password_hash)              -- scrypt + salt
sessions(token_hash PK, user_id)                          -- only SHA-256 of bearer token stored
documents(id, owner_id, title, content, version, updated_by, created_at, updated_at)
document_shares(document_id, user_id, role CHECK IN ('viewer','editor'), PK(document_id,user_id))
```

- **Ownership** is a column, not a share row, so a document always has exactly one owner and the owner can never be "un-shared".
- A single SQL query (`loadForUser`) resolves the caller's role as `owner`, `editor`, `viewer` or none. Every document route goes through it, so access logic lives in one place.
- **No access returns 404, not 403**, so users can't probe which document ids exist. Holding a role that is too low returns 403 with a human-readable reason.

## Content format

Documents are stored as **HTML that is sanitized on the server** with an allow-list of tags that matches what the editor supports.

- **Why HTML rather than TipTap JSON:** importers (Markdown and `.docx`) naturally produce HTML; it's human-readable in the database; and it renders anywhere if we later add export or preview.
- **Why sanitize on the server:** the API is the trust boundary. A client can't store `<script>`, event-handler attributes or `javascript:` links, even if it bypasses the UI.

## Saving and concurrency

- The client debounces edits (800 ms) and keeps **at most one PATCH in flight**. If edits arrive while a save is running, one follow-up save is queued.
- Every PATCH carries the `version` the client last saw. The update is `WHERE id = $1 AND version = $2`. If no row matches, someone else saved first, so the API returns **409** with the latest document.
- On a 409 the UI pauses autosave and offers **Load their version** or **Overwrite with mine**. This is deliberately explicit: silently letting the last write win was the main risk I wanted to avoid.
- A 5-second poll applies collaborators' saves **only when the local editor has no unsaved edits**, so it can never clobber your typing. It also picks up role changes (for example, being downgraded to viewer) and revoked access.

## File upload

**Import as a new document** seemed the most product-relevant upload flow, so that's what I built.

- Supported types: `.txt` (paragraphs, escaped), `.md` (via `marked`) and `.docx` (via `mammoth`). Each is converted to HTML and then put through the same sanitizer as edits.
- Uploads are capped at 5 MB in memory (multer) and validated on the client (fast feedback) and on the server (the real check).

## Deliberate scope cuts

| Cut | Why |
|-----|-----|
| Real-time co-editing (Yjs/CRDT, WebSockets) | It's the expensive part of Google Docs. Optimistic locking plus polling shows the concurrency problem is understood and handled safely within the timebox. |
| Real auth (sign-up, OAuth, token expiry) | The brief allows simulated users. Seeded accounts with real password hashing and server-side sessions are enough to demonstrate sharing honestly. |
| Attachments, images, tables, comments, version history | Each would add surface area without strengthening the core flows. |
| Pagination, search, per-document activity log | Not needed at the current data sizes. |

## What I'd build next (2–4 hours)

1. **Version history.** On each save, append the previous content to a `document_versions` table, and add a "Restore" side panel. This is cheap now that saves are already versioned.
2. **Export** to Markdown (turndown) and PDF (print stylesheet).
3. **Session expiry** plus rate-limiting on login, and an expired-session cleanup job.
4. **Component tests** (Vitest + Testing Library) for the save queue and conflict banner, and a Playwright happy-path test run in CI.
5. **Real-time presence** ("Arjun is viewing") over Server-Sent Events, as a step toward CRDT-based co-editing.
