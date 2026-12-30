import { Router } from 'express';
import multer from 'multer';
import { requireAuth } from '../auth.js';
import { HttpError } from '../errors.js';
import { fileToDocument, validateContent, validateTitle } from '../content.js';

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const ROLES = ['viewer', 'editor'];

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_UPLOAD_BYTES } });

function parseId(raw) {
  const id = Number(raw);
  // Unknown and malformed ids both 404 so we never hint at which documents exist.
  if (!Number.isInteger(id) || id <= 0 || id > 2_147_483_647) throw new HttpError(404, 'Document not found');
  return id;
}

export function documentRoutes(db) {
  const router = Router();
  router.use('/documents', requireAuth(db));

  /** Returns the document plus the caller's role, or throws 404 if they have no access. */
  async function loadForUser(docId, userId) {
    const [doc] = await db.query(
      `SELECT d.id, d.title, d.content, d.version, d.created_at, d.updated_at, d.owner_id,
              o.name AS owner_name, o.email AS owner_email, ub.name AS updated_by_name,
              CASE WHEN d.owner_id = $2 THEN 'owner' ELSE s.role END AS role
         FROM documents d
         JOIN users o ON o.id = d.owner_id
         LEFT JOIN users ub ON ub.id = d.updated_by
         LEFT JOIN document_shares s ON s.document_id = d.id AND s.user_id = $2
        WHERE d.id = $1`,
      [docId, userId],
    );
    if (!doc || !doc.role) throw new HttpError(404, 'Document not found');
    return doc;
  }

  async function requireRole(docId, userId, allowed) {
    const doc = await loadForUser(docId, userId);
    if (!allowed.includes(doc.role)) {
      throw new HttpError(403, doc.role === 'viewer'
        ? 'You have view-only access to this document'
        : 'Only the owner can do that');
    }
    return doc;
  }

  const listShares = (docId) => db.query(
    `SELECT u.id AS user_id, u.email, u.name, s.role
       FROM document_shares s JOIN users u ON u.id = s.user_id
      WHERE s.document_id = $1 ORDER BY u.name`,
    [docId],
  );

  async function insertDocument(ownerId, title, content) {
    const [row] = await db.query(
      `INSERT INTO documents (owner_id, title, content, updated_by)
       VALUES ($1, $2, $3, $1) RETURNING id`,
      [ownerId, title, content],
    );
    return loadForUser(row.id, ownerId);
  }

  router.get('/documents', async (req, res) => {
    const owned = await db.query(
      `SELECT d.id, d.title, d.updated_at,
              (SELECT COUNT(*) FROM document_shares s WHERE s.document_id = d.id)::int AS share_count
         FROM documents d WHERE d.owner_id = $1 ORDER BY d.updated_at DESC`,
      [req.user.id],
    );
    const shared = await db.query(
      `SELECT d.id, d.title, d.updated_at, s.role, u.name AS owner_name, u.email AS owner_email
         FROM document_shares s
         JOIN documents d ON d.id = s.document_id
         JOIN users u ON u.id = d.owner_id
        WHERE s.user_id = $1 ORDER BY d.updated_at DESC`,
      [req.user.id],
    );
    res.json({ owned, shared });
  });

  router.post('/documents', async (req, res) => {
    const title = req.body?.title === undefined ? 'Untitled document' : validateTitle(req.body.title);
    const content = req.body?.content === undefined ? '' : validateContent(req.body.content);
    res.status(201).json({ document: await insertDocument(req.user.id, title, content) });
  });

  router.post('/documents/import', upload.single('file'), async (req, res) => {
    if (!req.file) throw new HttpError(400, 'Choose a file to upload (field name "file")');
    const { title, content } = await fileToDocument(req.file.originalname, req.file.buffer);
    res.status(201).json({ document: await insertDocument(req.user.id, title, content) });
  });

  router.get('/documents/:id', async (req, res) => {
    res.json({ document: await loadForUser(parseId(req.params.id), req.user.id) });
  });

  // Optimistic concurrency: the client sends the version it last saw; a mismatch means
  // someone else saved in between, so we return 409 instead of silently overwriting.
  router.patch('/documents/:id', async (req, res) => {
    const id = parseId(req.params.id);
    await requireRole(id, req.user.id, ['owner', 'editor']);

    const { version } = req.body ?? {};
    if (!Number.isInteger(version)) throw new HttpError(400, 'version (integer) is required');
    const title = req.body.title === undefined ? null : validateTitle(req.body.title);
    const content = req.body.content === undefined ? null : validateContent(req.body.content);
    if (title === null && content === null) throw new HttpError(400, 'Nothing to update');

    const updated = await db.query(
      `UPDATE documents
          SET title = COALESCE($3, title), content = COALESCE($4, content),
              version = version + 1, updated_at = now(), updated_by = $5
        WHERE id = $1 AND version = $2
        RETURNING id`,
      [id, version, title, content, req.user.id],
    );
    const document = await loadForUser(id, req.user.id);
    if (updated.length === 0) {
      return res.status(409).json({
        error: `This document was changed by ${document.updated_by_name ?? 'someone else'} since you opened it`,
        document,
      });
    }
    res.json({ document });
  });

  router.delete('/documents/:id', async (req, res) => {
    const id = parseId(req.params.id);
    await requireRole(id, req.user.id, ['owner']);
    await db.query('DELETE FROM documents WHERE id = $1', [id]);
    res.status(204).end();
  });

  router.get('/documents/:id/shares', async (req, res) => {
    const id = parseId(req.params.id);
    await loadForUser(id, req.user.id);
    res.json({ shares: await listShares(id) });
  });

  router.put('/documents/:id/shares', async (req, res) => {
    const id = parseId(req.params.id);
    const doc = await requireRole(id, req.user.id, ['owner']);

    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const role = req.body?.role ?? 'editor';
    if (!email) throw new HttpError(400, 'Email is required');
    if (!ROLES.includes(role)) throw new HttpError(400, 'Role must be "viewer" or "editor"');

    const [target] = await db.query('SELECT id FROM users WHERE email = $1', [email]);
    if (!target) throw new HttpError(404, `No user with email ${email}`);
    if (target.id === doc.owner_id) throw new HttpError(400, 'The owner already has full access');

    await db.query(
      `INSERT INTO document_shares (document_id, user_id, role) VALUES ($1, $2, $3)
       ON CONFLICT (document_id, user_id) DO UPDATE SET role = EXCLUDED.role`,
      [id, target.id, role],
    );
    res.json({ shares: await listShares(id) });
  });

  router.delete('/documents/:id/shares/:userId', async (req, res) => {
    const id = parseId(req.params.id);
    await requireRole(id, req.user.id, ['owner']);
    await db.query('DELETE FROM document_shares WHERE document_id = $1 AND user_id = $2', [
      id, Number(req.params.userId) || 0,
    ]);
    res.json({ shares: await listShares(id) });
  });

  return router;
}
