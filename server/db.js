import pg from 'pg';
pg.types.setTypeParser(1082, v => v);          // date: keep 'YYYY-MM-DD', no timezone shift
pg.types.setTypeParser(1700, Number);          // numeric: our values fit a JS number
if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set. Copy .env.example to .env.');
export const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
pool.on('error', e => console.error('Idle database connection failed:', e.message));
export const rows = async (sql, args) => (await pool.query(sql, args)).rows;
export const one = async (sql, args) => (await pool.query(sql, args)).rows[0];
export async function tx(fn) {
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    const r = await fn(c);
    await c.query('COMMIT');
    return r;
  } catch (e) {
    await c.query('ROLLBACK').catch(() => {});
    throw e;
  } finally { c.release(); }
}
