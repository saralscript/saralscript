'use strict';

async function connect(url, pg = require('pg')) {
  const pool = new pg.Pool({
    connectionString: url, max: 1, connectionTimeoutMillis: 8000, query_timeout: 10_000,
  });
  pool.on('error', () => {});
  const ready = new Set();

  async function table(name) {
    const quoted = `"t_${name}"`;
    if (!ready.has(name)) {
      await pool.query(`CREATE TABLE IF NOT EXISTS ${quoted} (id BIGSERIAL PRIMARY KEY, data JSONB NOT NULL)`);
      ready.add(name);
    }
    return quoted;
  }
  const unpack = (row) => ({ ...row.data, id: Number(row.id) });
  const query = async (text, values) => (await pool.query(text, values)).rows;

  return {
    async get(name, id) {
      const [row] = await query(`SELECT id, data FROM ${await table(name)} WHERE id = $1`, [id]);
      return row ? unpack(row) : null;
    },
    async add(name, text) {
      const [row] = await query(`INSERT INTO ${await table(name)} (data) VALUES ($1::jsonb) RETURNING id`, [text]);
      return Number(row.id);
    },
    async list(name, skip, count) {
      const rows = await query(`SELECT id, data FROM ${await table(name)} ORDER BY id LIMIT $1 OFFSET $2`, [count, skip]);
      return rows.map(unpack);
    },
    async find(name, field, value, count) {
      const rows = await query(
        `SELECT id, data FROM ${await table(name)} WHERE coalesce(data -> $1::text, 'null'::jsonb) = $2::jsonb ORDER BY id LIMIT $3`,
        [field, JSON.stringify(value), count],
      );
      return rows.map(unpack);
    },
    async count(name) {
      const [row] = await query(`SELECT count(*) AS total FROM ${await table(name)}`);
      return Number(row.total);
    },
    async update(name, id, changes) {
      const [row] = await query(
        `UPDATE ${await table(name)} SET data = data || $1::jsonb WHERE id = $2 RETURNING id, data`,
        [changes, id],
      );
      return row ? unpack(row) : null;
    },
    async remove(name, id) {
      const result = await pool.query(`DELETE FROM ${await table(name)} WHERE id = $1`, [id]);
      return result.rowCount > 0;
    },
    close: () => pool.end(),
  };
}

module.exports = { connect };
