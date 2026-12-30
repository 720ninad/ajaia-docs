import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { createDb, migrate, seed } from './db.js';

const port = Number(process.env.PORT) || 4000;
const dataDir = process.env.DATA_DIR || fileURLToPath(new URL('../data', import.meta.url));

const db = await createDb({
  url: process.env.DATABASE_URL,
  dataDir,
  ssl: process.env.DATABASE_SSL === 'true',
});
await migrate(db);
await seed(db);

const app = createApp({ db, clientDist: fileURLToPath(new URL('../../client/dist', import.meta.url)) });
app.listen(port, (err) => {
  if (err) {
    console.error(`Could not start server on port ${port}: ${err.message}`);
    process.exit(1);
  }
  console.log(`Ajaia Docs listening on http://localhost:${port} (db: ${db.kind})`);
});
