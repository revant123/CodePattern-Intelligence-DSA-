// Real PostgreSQL for local development, stored in server/.pgdata. Keep it running in its own terminal.
import { existsSync } from 'node:fs';
import EmbeddedPostgres from 'embedded-postgres';
const databaseDir = new URL('.pgdata', import.meta.url).pathname;
const db = new EmbeddedPostgres({ databaseDir, user: 'postgres', password: 'postgres', port: 5433, persistent: true, onLog() {},
  postgresFlags: ['-c', 'listen_addresses=127.0.0.1'], initdbFlags: ['--encoding=UTF8', '--locale=C'] });
const fresh = !existsSync(databaseDir + '/PG_VERSION');
if (fresh) await db.initialise();
await db.start();
if (fresh) await db.createDatabase('codepattern');
console.log('PostgreSQL ready at postgres://postgres:postgres@127.0.0.1:5433/codepattern');
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, async () => { await db.stop(); process.exit(0); });
