'use strict';
const { Pool } = require('pg');
const config = require('./index');

const pool = new Pool(config.db);
const query = (text, params = [], client) => (client || pool).query(text, params);
const one = async (text, params = [], client) => (await query(text, params, client)).rows[0] || null;
const oneOrNone = one;
const many = async (text, params = [], client) => (await query(text, params, client)).rows;
const manyOrNone = many;

async function withTransaction(callback) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

module.exports = { pool, query, one, oneOrNone, many, manyOrNone, withTransaction };
