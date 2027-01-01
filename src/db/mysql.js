'use strict';

async function connect(url, mysql = require('mysql2/promise')) {
  const pool = mysql.createPool({ uri: url, connectionLimit: 1, connectTimeout: 8000 });
  await pool.query('SELECT 1');
  const ready = new Set();

  async function table(name) {
    const quoted = `\`t_${name}\``;
    if (!ready.has(name)) {
      await pool.query(`CREATE TABLE IF NOT EXISTS ${quoted} (id BIGINT AUTO_INCREMENT PRIMARY KEY, data JSON NOT NULL)`);
      ready.add(name);
    }
    return quoted;
  }
  const parse = (data) => (typeof data === 'string' ? JSON.parse(data) : data);
  const unpack = (row) => ({ ...parse(row.data), id: Number(row.id) });
  const query = async (text, values) => (await pool.query(text, values))[0];

  return {
    async get(name, id) {
      const [row] = await query(`SELECT id, data FROM ${await table(name)} WHERE id = ?`, [id]);
      return row ? unpack(row) : null;
    },
    async add(name, text) {
      return Number((await query(`INSERT INTO ${await table(name)} (data) VALUES (?)`, [text])).insertId);
    },
    async list(name, skip, count) {
      const rows = await query(`SELECT id, data FROM ${await table(name)} ORDER BY id LIMIT ? OFFSET ?`, [count, skip]);
      return rows.map(unpack);
    },
    async find(name, field, value, count) {
      const rows = await query(
        `SELECT id, data FROM ${await table(name)} WHERE COALESCE(JSON_EXTRACT(data, ?), CAST('null' AS JSON)) = CAST(? AS JSON) ORDER BY id LIMIT ?`,
        [`$.${field}`, JSON.stringify(value), count],
      );
      return rows.map(unpack);
    },
    async count(name) {
      const [row] = await query(`SELECT COUNT(*) AS total FROM ${await table(name)}`);
      return Number(row.total);
    },
    async update(name, id, changes) {
      const quoted = await table(name);
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const [[row]] = await connection.query(`SELECT id, data FROM ${quoted} WHERE id = ? FOR UPDATE`, [id]);
        let next = null;
        if (row) {
          next = { ...unpack(row), ...JSON.parse(changes), id };
          const { id: skip, ...data } = next;
          await connection.query(`UPDATE ${quoted} SET data = ? WHERE id = ?`, [JSON.stringify(data), id]);
        }
        await connection.commit();
        return next;
      } catch (error) {
        await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    },
    async remove(name, id) {
      return (await query(`DELETE FROM ${await table(name)} WHERE id = ?`, [id])).affectedRows > 0;
    },
    close: () => pool.end(),
  };
}

module.exports = { connect };
