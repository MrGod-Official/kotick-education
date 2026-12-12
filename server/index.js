// Сервер Kotick Education.
// Хранит отдельно от лаунчера: аккаунты учителей и учеников, классы, участников,
// задания и сданные работы. Все данные — в одном документе (JSON) в Postgres или файле.
const http = require('http');
const crypto = require('crypto');
const { createStorage } = require('./storage');

const PORT = Number(process.env.PORT) || 8080;
const NAME = /^[A-Za-z0-9_]{3,16}$/;
const ROLE = new Set(['teacher', 'student']);
const SESSION_MS = 30 * 24 * 60 * 60 * 1000;

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

let db = { users: {}, tokens: {}, classes: {}, works: {} };
let storage = null;
let readyResolve;
const ready = new Promise((r) => { readyResolve = r; });

// ---------------- утилиты ----------------
const sha = (s) => crypto.createHash('sha256').update(String(s)).digest('hex');

const same = (a, b) => {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

const scryptCache = new Map();
function scryptP(pass, saltHex) {
  const key = saltHex + ':' + pass;
  const hit = scryptCache.get(key);
  if (hit) return Promise.resolve(hit);
  return new Promise((res) => crypto.scrypt(String(pass), Buffer.from(saltHex, 'hex'), 64, (err, buf) => {
    if (err) return res('');
    const hex = buf.toString('hex');
    if (scryptCache.size > 500) scryptCache.clear();
    scryptCache.set(key, hex);
    res(hex);
  }));
}

const newSalt = () => crypto.randomBytes(16).toString('hex');
const newToken = () => crypto.randomBytes(24).toString('hex');
const trim = (v, n) => String(v == null ? '' : v).slice(0, n);
const now = () => Date.now();

function newCode() {
  let code = 'E';
  for (let i = 0; i < 4; i++) code += CODE_ALPHABET[crypto.randomInt(CODE_ALPHABET.length)];
  return db.classes[code] ? newCode() : code;
}

let saving = false;
let again = false;
let timer = null;
async function writeDb() {
  if (saving) { again = true; return; }
  saving = true;
  try {
    await storage.save(JSON.stringify(db));
  } catch (e) {
    console.error('save error:', e.message);
  }
  saving = false;
  if (again) { again = false; void writeDb(); }
}
const save = () => { clearTimeout(timer); timer = setTimeout(() => void writeDb(), 250); };

// ---------------- аккаунты ----------------
function issueToken(loginKey) {
  const token = newToken();
  db.tokens[sha(token)] = { user: loginKey, until: now() + SESSION_MS };
  // чистим протухшие токены, чтобы документ не рос бесконечно
  for (const [k, v] of Object.entries(db.tokens)) if (v.until < now()) delete db.tokens[k];
  save();
  return token;
}

function userByToken(token) {
  if (!token) return null;
  const rec = db.tokens[sha(token)];
  if (!rec || rec.until < now()) return null;
  const user = db.users[rec.user];
  return user ? { key: rec.user, user } : null;
}

const publicUser = (user) => ({ name: user.name, role: user.role, created: user.created });

// ---------------- классы ----------------
const cls = (code) => db.classes[String(code || '').trim().toUpperCase()];
const isTeacherOf = (klass, key) => !!klass && Array.isArray(klass.teachers) && klass.teachers.includes(key);
const isMemberOf = (klass, key) => !!klass && (isTeacherOf(klass, key) || (klass.members || []).includes(key));
const classWorks = (code) => (db.works[code] ||= {});

function classCard(klass, key) {
  return {
    code: klass.code,
    title: klass.title,
    teacher: db.users[klass.owner]?.name || klass.owner,
    members: (klass.members || []).length,
    tasks: (klass.tasks || []).length,
    mine: isTeacherOf(klass, key),
  };
}

function classView(klass, key) {
  const teacherView = isTeacherOf(klass, key);
  const works = classWorks(klass.code);
  const myWorks = {};
  for (const t of klass.tasks || []) {
    const w = (works[key] || {})[t.id];
    if (w) myWorks[t.id] = { code: w.source, ok: !!w.ok, at: w.at };
  }
  const students = teacherView
    ? [...klass.teachers, ...klass.members]
      .filter((n, i, arr) => arr.indexOf(n) === i)
      .map((n) => ({
        name: db.users[n]?.name || n,
        teacher: isTeacherOf(klass, n),
        works: Object.fromEntries(
          Object.entries(works[n] || {}).map(([id, w]) => [id, { ok: !!w.ok, at: w.at }]),
        ),
      }))
    : [];
  return {
    ok: true,
    isTeacher: teacherView,
    klass: {
      code: klass.code,
      title: klass.title,
      teacher: db.users[klass.owner]?.name || klass.owner,
      teachers: klass.teachers.map((n) => db.users[n]?.name || n),
      members: klass.members.map((n) => db.users[n]?.name || n),
    },
    tasks: (klass.tasks || []).map((t) => ({
      id: t.id, title: t.title, desc: t.desc, kind: t.kind, starter: t.starter, expected: t.expected,
    })),
    myWorks,
    students,
  };
}

// ---------------- HTTP ----------------
const srv = http.createServer((req, res) => {
  const cors = {
    'access-control-allow-origin': '*',
    'access-control-allow-methods': 'GET,POST,OPTIONS',
    'access-control-allow-headers': 'content-type',
  };
  const json = (code, body) => {
    res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', ...cors });
    res.end(JSON.stringify(body));
  };

  if (req.method === 'OPTIONS') {
    res.writeHead(204, cors);
    return res.end();
  }

  if ((req.url || '/') === '/' || (req.url || '/') === '/api/health') {
    return json(200, {
      ok: true,
      service: 'kotick-education',
      storage: storage ? storage.kind : 'загрузка',
      users: Object.keys(db.users).length,
      classes: Object.keys(db.classes).length,
      node: process.version,
    });
  }

  if (req.method !== 'POST' || !(req.url || '').startsWith('/api/edu/')) {
    return json(404, { ok: false, error: 'not-found' });
  }

  // Ограничение частоты: не больше 30 запросов входа/регистрации с одного адреса за 10 минут
  const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '');
  const rlKey = ip.split(',')[0].trim();
  const bucket = rate.get(rlKey) || { n: 0, until: now() + 10 * 60 * 1000 };
  if (bucket.until < now()) { bucket.n = 0; bucket.until = now() + 10 * 60 * 1000; }
  bucket.n++;
  rate.set(rlKey, bucket);
  if (bucket.n > 300) return json(429, { ok: false, error: 'Слишком много запросов, подожди немного' });

  let body = '';
  let overflow = false;
  req.on('data', (c) => {
    if (body.length > 128 * 1024) { overflow = true; return; }
    body += c;
  });
  req.on('end', async () => {
    await ready;
    if (overflow) return json(413, { ok: false, error: 'Слишком большой запрос' });
    let data;
    try { data = JSON.parse(body || '{}'); } catch { return json(400, { ok: false, error: 'bad-json' }); }

    const url = req.url.replace(/\?.*$/, '');
    const me = userByToken(data.token);
    const needAuth = () => { if (!me) { json(401, { ok: false, error: 'need-login' }); return true; } return false; };

    try {
      // ---- регистрация: сразу выбирается роль (учитель или ученик) ----
      if (url === '/api/edu/register') {
        const name = String(data.name || '').trim();
        const pass = String(data.pass || '');
        const role = String(data.role || 'student');
        if (!NAME.test(name)) return json(200, { ok: false, error: 'Ник: 3–16 символов, латиница, цифры и _' });
        if (pass.length < 6) return json(200, { ok: false, error: 'Пароль: минимум 6 символов' });
        if (!ROLE.has(role)) return json(200, { ok: false, error: 'Роль: teacher или student' });
        const key = name.toLowerCase();
        if (db.users[key]) return json(200, { ok: false, error: 'Такой аккаунт уже есть — войди' });
        const salt = newSalt();
        db.users[key] = { name, role, salt, hash: await scryptP(pass, salt), created: now() };
        save();
        return json(200, { ok: true, name, role, token: issueToken(key) });
      }

      // ---- вход ----
      if (url === '/api/edu/login') {
        const name = String(data.name || '').trim();
        const pass = String(data.pass || '');
        const user = db.users[name.toLowerCase()];
        if (!user) return json(200, { ok: false, error: 'no-user' });
        if (!same(await scryptP(pass, user.salt), user.hash)) return json(200, { ok: false, error: 'wrong-pass' });
        return json(200, { ok: true, ...publicUser(user), token: issueToken(name.toLowerCase()) });
      }

      // ---- кто я ----
      if (url === '/api/edu/me') {
        if (needAuth()) return;
        return json(200, { ok: true, ...publicUser(me.user) });
      }

      // ---- класс: создать (учитель) ----
      if (url === '/api/edu/class/create') {
        if (needAuth()) return;
        if (me.user.role !== 'teacher') return json(200, { ok: false, error: 'Создавать классы может только учитель' });
        const title = trim(data.title, 60).trim() || 'Мой класс';
        const code = newCode();
        db.classes[code] = {
          code,
          title,
          owner: me.key,
          teachers: [me.key],
          members: [],
          tasks: [],
          created: now(),
        };
        save();
        return json(200, { ok: true, code });
      }

      // ---- класс: войти по коду ----
      if (url === '/api/edu/class/join') {
        if (needAuth()) return;
        const klass = cls(data.code);
        if (!klass) return json(200, { ok: false, error: 'Класс с таким кодом не найден' });
        if (isMemberOf(klass, me.key)) return json(200, { ok: true, code: klass.code, title: klass.title });
        if (klass.members.length >= 100) return json(200, { ok: false, error: 'В классе уже 100 учеников' });
        klass.members.push(me.key);
        save();
        return json(200, { ok: true, code: klass.code, title: klass.title });
      }

      // ---- класс: покинуть ----
      if (url === '/api/edu/class/leave') {
        if (needAuth()) return;
        const klass = cls(data.code);
        if (!klass) return json(200, { ok: false, error: 'Класс не найден' });
        if (klass.owner === me.key) return json(200, { ok: false, error: 'Владелец не может выйти из своего класса' });
        klass.members = klass.members.filter((n) => n !== me.key);
        klass.teachers = klass.teachers.filter((n) => n !== me.key);
        save();
        return json(200, { ok: true });
      }

      // ---- класс: список моих ----
      if (url === '/api/edu/class/list') {
        if (needAuth()) return;
        const classes = Object.values(db.classes)
          .filter((k) => isMemberOf(k, me.key))
          .map((k) => classCard(k, me.key))
          .sort((a, b) => a.title.localeCompare(b.title));
        return json(200, { ok: true, classes });
      }

      // ---- класс: целиком ----
      if (url === '/api/edu/class/get') {
        if (needAuth()) return;
        const klass = cls(data.code);
        if (!klass) return json(200, { ok: false, error: 'Класс не найден' });
        if (!isMemberOf(klass, me.key)) return json(200, { ok: false, error: 'Ты не в этом классе' });
        return json(200, classView(klass, me.key));
      }

      // ---- класс: добавить преподавателя (владелец) ----
      if (url === '/api/edu/class/teacher/add') {
        if (needAuth()) return;
        const klass = cls(data.code);
        if (!klass) return json(200, { ok: false, error: 'Класс не найден' });
        if (klass.owner !== me.key) return json(200, { ok: false, error: 'Добавлять преподавателей может только владелец класса' });
        const key = String(data.name || '').toLowerCase();
        const target = db.users[key];
        if (!target) return json(200, { ok: false, error: 'Нет такого аккаунта' });
        if (!klass.teachers.includes(key)) klass.teachers.push(key);
        klass.members = klass.members.filter((n) => n !== key);
        save();
        return json(200, { ok: true });
      }

      // ---- класс: убрать участника (учитель) ----
      if (url === '/api/edu/class/member/remove') {
        if (needAuth()) return;
        const klass = cls(data.code);
        if (!klass) return json(200, { ok: false, error: 'Класс не найден' });
        if (!isTeacherOf(klass, me.key)) return json(200, { ok: false, error: 'Нет доступа' });
        const key = String(data.name || '').toLowerCase();
        if (key === klass.owner) return json(200, { ok: false, error: 'Владельца убрать нельзя' });
        klass.members = klass.members.filter((n) => n !== key);
        klass.teachers = klass.teachers.filter((n) => n !== key);
        save();
        return json(200, { ok: true });
      }

      // ---- задания ----
      if (url === '/api/edu/task/add') {
        if (needAuth()) return;
        const klass = cls(data.code);
        if (!klass) return json(200, { ok: false, error: 'Класс не найден' });
        if (!isTeacherOf(klass, me.key)) return json(200, { ok: false, error: 'Только учитель может добавлять задания' });
        if (klass.tasks.length >= 50) return json(200, { ok: false, error: 'В классе уже 50 заданий' });
        const t = data.task || {};
        const task = {
          id: crypto.randomBytes(4).toString('hex'),
          title: trim(t.title, 80).trim() || 'Задание',
          desc: trim(t.desc, 2000),
          kind: t.kind === 'build' ? 'build' : 'java',
          starter: trim(t.starter, 4000),
          expected: trim(t.expected, 500),
          created: now(),
        };
        klass.tasks.push(task);
        save();
        return json(200, { ok: true, task });
      }

      if (url === '/api/edu/task/delete') {
        if (needAuth()) return;
        const klass = cls(data.code);
        if (!klass || !isTeacherOf(klass, me.key)) return json(200, { ok: false, error: 'Нет доступа' });
        const before = klass.tasks.length;
        klass.tasks = klass.tasks.filter((t) => t.id !== data.taskId);
        save();
        return json(200, { ok: true, deleted: before !== klass.tasks.length });
      }

      // ---- работа ученика ----
      if (url === '/api/edu/work/save') {
        if (needAuth()) return;
        const klass = cls(data.code);
        if (!klass) return json(200, { ok: false, error: 'Класс не найден' });
        if (!isMemberOf(klass, me.key)) return json(200, { ok: false, error: 'Ты не в этом классе' });
        const task = klass.tasks.find((t) => t.id === data.taskId);
        if (!task) return json(200, { ok: false, error: 'Задание не найдено' });
        const works = classWorks(klass.code);
        (works[me.key] ||= {})[task.id] = { source: trim(data.source, 20000), ok: !!data.ok, at: now() };
        save();
        return json(200, { ok: true });
      }

      return json(404, { ok: false, error: 'unknown-method' });
    } catch (e) {
      console.error('api error:', e.message);
      return json(500, { ok: false, error: 'Ошибка сервера' });
    }
  });
});

const rate = new Map();

async function start() {
  console.log('[edu] сервер запускается, порт ' + PORT);
  srv.listen(PORT, '0.0.0.0', () => console.log('[edu] слушаю порт ' + PORT));
  try {
    storage = await createStorage();
    const loaded = await storage.load();
    if (loaded && typeof loaded === 'object') {
      db = {
        users: loaded.users || {},
        tokens: loaded.tokens || {},
        classes: loaded.classes || {},
        works: loaded.works || {},
      };
    }
    console.log(`[edu] данные загружены (${storage.kind}): пользователей ${Object.keys(db.users).length}, классов ${Object.keys(db.classes).length}`);
  } catch (e) {
    console.error('[edu] не удалось загрузить данные:', e.message);
  } finally {
    readyResolve();
  }
}

process.on('SIGTERM', async () => { await writeDb(); process.exit(0); });
process.on('SIGINT', async () => { await writeDb(); process.exit(0); });
process.on('unhandledRejection', (e) => console.error('unhandled:', e && e.message));

void start();
