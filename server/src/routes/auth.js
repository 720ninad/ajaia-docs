import { Router } from 'express';
import { createSession, requireAuth, verifyPassword } from '../auth.js';
import { HttpError } from '../errors.js';

export function authRoutes(db) {
  const router = Router();
  const auth = requireAuth(db);

  router.post('/auth/login', async (req, res) => {
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const password = String(req.body?.password ?? '');
    if (!email || !password) throw new HttpError(400, 'Email and password are required');

    const [user] = await db.query('SELECT * FROM users WHERE email = $1', [email]);
    if (!user || !verifyPassword(password, user.password_hash)) {
      throw new HttpError(401, 'Invalid email or password');
    }
    const token = await createSession(db, user.id);
    res.json({ token, user: { id: user.id, email: user.email, name: user.name } });
  });

  router.post('/auth/logout', auth, async (req, res) => {
    await db.query('DELETE FROM sessions WHERE token_hash = $1', [req.tokenHash]);
    res.status(204).end();
  });

  router.get('/auth/me', auth, (req, res) => res.json({ user: req.user }));

  // Small user directory so owners can pick who to share with.
  router.get('/users', auth, async (req, res) => {
    const users = await db.query(
      'SELECT id, email, name FROM users WHERE id <> $1 ORDER BY name',
      [req.user.id],
    );
    res.json({ users });
  });

  return router;
}
