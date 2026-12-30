import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { createDb, migrate, seed } from '../src/db.js';
import { SEED_DOCUMENTS, SEED_PASSWORD } from '../src/seed-data.js';

const PRIYA = 'priya.sharma@ajaia.dev';
const ARJUN = 'arjun.mehta@ajaia.dev';
const ANANYA = 'ananya.iyer@ajaia.dev';

let db;
let app;
const tokens = {};

async function login(email) {
  const res = await request(app).post('/api/auth/login').send({ email, password: SEED_PASSWORD });
  expect(res.status).toBe(200);
  return res.body.token;
}

// `as(email)` returns a Supertest client that sends that user's bearer token.
const as = (email) => ({
  get: (url) => request(app).get(url).set('Authorization', `Bearer ${tokens[email]}`),
  post: (url) => request(app).post(url).set('Authorization', `Bearer ${tokens[email]}`),
  patch: (url) => request(app).patch(url).set('Authorization', `Bearer ${tokens[email]}`),
  put: (url) => request(app).put(url).set('Authorization', `Bearer ${tokens[email]}`),
  delete: (url) => request(app).delete(url).set('Authorization', `Bearer ${tokens[email]}`),
});

beforeAll(async () => {
  db = await createDb(); // in-memory PGlite
  await migrate(db);
  await seed(db);
  app = createApp({ db });
  for (const email of [PRIYA, ARJUN, ANANYA]) tokens[email] = await login(email);
});

afterAll(() => db.close());

describe('auth', () => {
  it('rejects bad credentials and unauthenticated requests', async () => {
    const bad = await request(app).post('/api/auth/login').send({ email: PRIYA, password: 'wrong-password' });
    expect(bad.status).toBe(401);
    expect((await request(app).get('/api/documents')).status).toBe(401);
  });
});

describe('seed data', () => {
  it('gives every user their own documents plus the ones shared with them', async () => {
    const priya = (await as(PRIYA).get('/api/documents')).body;
    const owned = SEED_DOCUMENTS.filter((d) => d.owner === PRIYA).map((d) => d.title);
    expect(priya.owned.map((d) => d.title).sort()).toEqual(owned.sort());
    expect(priya.shared).toContainEqual(expect.objectContaining({ title: 'Sprint 24 Retrospective', role: 'editor', owner_name: 'Arjun Mehta' }));

    // Ananya has been given nothing yet, so Priya's private documents stay invisible to her.
    const ananya = (await as(ANANYA).get('/api/documents')).body;
    expect(ananya.shared).toEqual([]);
  });
});

describe('sharing and access control', () => {
  it('only exposes a document to its owner until it is shared, then enforces the role', async () => {
    const created = await as(PRIYA).post('/api/documents').send({ title: 'Hyderabad Launch Plan', content: '<p>Draft outline</p>' });
    expect(created.status).toBe(201);
    const id = created.body.document.id;
    expect(created.body.document.role).toBe('owner');

    // Ananya has no access: 404 (not 403) so existence isn't leaked.
    expect((await as(ANANYA).get(`/api/documents/${id}`)).status).toBe(404);
    // Non-owners cannot share.
    expect((await as(ANANYA).put(`/api/documents/${id}/shares`).send({ email: ANANYA })).status).toBe(404);

    // Share as viewer: Ananya can read, sees it under "shared", but cannot edit.
    const share = await as(PRIYA).put(`/api/documents/${id}/shares`).send({ email: 'Ananya.Iyer@ajaia.dev', role: 'viewer' });
    expect(share.status).toBe(200);
    expect(share.body.shares).toEqual([expect.objectContaining({ email: ANANYA, role: 'viewer' })]);

    const list = await as(ANANYA).get('/api/documents');
    expect(list.body.owned.map((d) => d.id)).not.toContain(id);
    expect(list.body.shared).toContainEqual(expect.objectContaining({ id, role: 'viewer', owner_name: 'Priya Sharma' }));

    const doc = await as(ANANYA).get(`/api/documents/${id}`);
    expect(doc.body.document).toMatchObject({ title: 'Hyderabad Launch Plan', role: 'viewer' });
    const viewerEdit = await as(ANANYA).patch(`/api/documents/${id}`).send({ content: '<p>Unauthorised change</p>', version: doc.body.document.version });
    expect(viewerEdit.status).toBe(403);

    // Upgrade to editor: edit succeeds, but editors still cannot re-share or delete.
    await as(PRIYA).put(`/api/documents/${id}/shares`).send({ email: ANANYA, role: 'editor' });
    const edit = await as(ANANYA).patch(`/api/documents/${id}`).send({ content: '<p>Reviewed by Ananya</p>', version: doc.body.document.version });
    expect(edit.status).toBe(200);
    expect(edit.body.document.content).toBe('<p>Reviewed by Ananya</p>');
    expect((await as(ANANYA).put(`/api/documents/${id}/shares`).send({ email: ARJUN })).status).toBe(403);
    expect((await as(ANANYA).delete(`/api/documents/${id}`)).status).toBe(403);

    // Revoking access removes it again.
    const ananyaId = share.body.shares[0].user_id;
    await as(PRIYA).delete(`/api/documents/${id}/shares/${ananyaId}`);
    expect((await as(ANANYA).get(`/api/documents/${id}`)).status).toBe(404);
  });

  it('validates share requests', async () => {
    const { body } = await as(PRIYA).post('/api/documents').send({});
    const id = body.document.id;
    expect(body.document.title).toBe('Untitled document');
    expect((await as(PRIYA).put(`/api/documents/${id}/shares`).send({ email: 'nobody.here@ajaia.dev' })).status).toBe(404);
    expect((await as(PRIYA).put(`/api/documents/${id}/shares`).send({ email: PRIYA })).status).toBe(400);
    expect((await as(PRIYA).put(`/api/documents/${id}/shares`).send({ email: ARJUN, role: 'admin' })).status).toBe(400);
  });
});

describe('editing', () => {
  it('renames, sanitizes content and rejects stale writes with 409', async () => {
    const { body } = await as(PRIYA).post('/api/documents').send({ title: 'Vendor Meeting Notes' });
    const { id, version } = body.document;

    const saved = await as(PRIYA).patch(`/api/documents/${id}`).send({
      title: '  Vendor Call Summary  ',
      content: '<h2 onclick="x()">Hi</h2><script>alert(1)</script><p><strong>b</strong><u>u</u></p>',
      version,
    });
    expect(saved.status).toBe(200);
    expect(saved.body.document.title).toBe('Vendor Call Summary');
    expect(saved.body.document.content).toBe('<h2>Hi</h2><p><strong>b</strong><u>u</u></p>');
    expect(saved.body.document.version).toBe(version + 1);

    // Persisted: a fresh read returns the same formatted content.
    const reread = await as(PRIYA).get(`/api/documents/${id}`);
    expect(reread.body.document.content).toBe(saved.body.document.content);

    const stale = await as(PRIYA).patch(`/api/documents/${id}`).send({ content: '<p>Edit from an old tab</p>', version });
    expect(stale.status).toBe(409);
    expect(stale.body.document.content).toBe(saved.body.document.content);

    expect((await as(PRIYA).patch(`/api/documents/${id}`).send({ title: '   ', version: version + 1 })).status).toBe(400);
    expect((await as(PRIYA).patch(`/api/documents/${id}`).send({ title: 'Budget Review' })).status).toBe(400);
  });
});

describe('file import', () => {
  it('turns a markdown file into a formatted document', async () => {
    const md = '# Hiring Plan\n\nWe will hire **three** engineers.\n\n- Bengaluru\n- Pune\n\n<script>alert(1)</script>';
    const res = await as(ARJUN).post('/api/documents/import').attach('file', Buffer.from(md), 'hiring-plan.md');
    expect(res.status).toBe(201);
    expect(res.body.document.title).toBe('hiring-plan');
    expect(res.body.document.content).toContain('<h1>Hiring Plan</h1>');
    expect(res.body.document.content).toContain('<strong>three</strong>');
    expect(res.body.document.content).toContain('<ul>');
    expect(res.body.document.content).not.toContain('script');
  });

  it('turns plain text into escaped paragraphs', async () => {
    const text = 'Invoice total: ₹1,250 <b>\nGST included\n\nPaid via UPI';
    const res = await as(ARJUN).post('/api/documents/import').attach('file', Buffer.from(text), 'invoice-summary.txt');
    expect(res.status).toBe(201);
    expect(res.body.document.content).toBe('<p>Invoice total: ₹1,250 &lt;b&gt;<br />GST included</p><p>Paid via UPI</p>');
  });

  it('rejects unsupported and missing files', async () => {
    const pdf = await as(ARJUN).post('/api/documents/import').attach('file', Buffer.from('%PDF'), 'brochure.pdf');
    expect(pdf.status).toBe(400);
    expect(pdf.body.error).toMatch(/Unsupported file type/);
    expect((await as(ARJUN).post('/api/documents/import')).status).toBe(400);
    const badDocx = await as(ARJUN).post('/api/documents/import').attach('file', Buffer.from('not a zip'), 'board-minutes.docx');
    expect(badDocx.status).toBe(400);
  });
});
