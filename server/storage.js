// Хранилище данных Education-сервера: PostgreSQL (если есть DATABASE_URL) или файл.
// В базе лежит один JSON-документ: аккаунты, классы, участники, задания и работы.
const fs = require('fs');
const path = require('path');

function fileStorage(dir) {
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, 'education.json');
  return {
    kind: 'файлы',
    async load() {
      try {
        return JSON.parse(fs.readFileSync(file, 'utf8'));
      } catch {
        return null;
      }
    },
    async save(text) {
      fs.writeFileSync(file, text);
    },
  };
}

async function pgStorage(pool) {
  await pool.query('create table if not exists education (key text primary key, value text not null)');
  return {
    kind: 'PostgreSQL',
    async load() {
      const r = await pool.query("select value from education where key = 'db'");
      return r.rows[0] ? JSON.parse(r.rows[0].value) : null;
    },
    async save(text) {
      await pool.query(
        "insert into education (key, value) values ('db', $1) on conflict (key) do update set value = excluded.value",
        [text],
      );
    },
  };
}

async function createStorage() {
  if (process.env.DATABASE_URL) {
    const { Pool } = require('pg');
    const pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: 3,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 15000,
    });
    pool.on('error', (e) => console.error('pg error:', e.message));
    return pgStorage(pool);
  }
  return fileStorage(process.env.DATA_DIR || __dirname);
}

module.exports = { createStorage };
