import { app, BrowserWindow, dialog, ipcMain } from 'electron';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import child from 'node:child_process';
import crypto from 'node:crypto';
import https from 'node:https';
import { promisify } from 'node:util';

const execFileP = promisify(child.execFile);
const isDev = process.env.NODE_ENV === 'development';

// Сервер Kotick: тот же, что у лаунчера (классы, аккаунты, работы)
const SERVER = 'https://kotick-education-server.onrender.com';

// =====================================================================
// Поиск JDK: нужен javac, чтобы ученик запускал свой Java-код прямо в классе
// =====================================================================
type Jdk = { home: string; javac: string; java: string; version: number };

// Темур JDK 21 для Windows x64: скачивается сам, если на компьютере нет javac
const JDK_URL = 'https://api.adoptium.net/v3/binary/latest/21/ga/windows/x64/jdk/hotspot/normal/eclipse';
const localJdkRoot = () => path.join(app.getPath('userData'), 'jdk');

function jdkVersion(home: string): number {
  const m = /jdk-?(\d+)(?:\.(\d+))?/i.exec(path.basename(home));
  if (m) return Number(m[1]);
  return 0;
}

function scanJdks(): Jdk[] {
  const roots: string[] = [];
  const env = process.env;
  if (env.JAVA_HOME) roots.push(env.JAVA_HOME);
  const dirs = [
    env['ProgramFiles'],
    env['ProgramFiles(x86)'],
    env.LOCALAPPDATA ? path.join(env.LOCALAPPDATA, 'Programs') : undefined,
  ].filter(Boolean) as string[];
  const vendors = ['Eclipse Adoptium', 'Java', 'Microsoft', 'Zulu', 'BellSoft', 'Amazon Corretto', 'JetBrains'];
  for (const d of dirs) {
    for (const v of vendors) {
      const base = path.join(d, v);
      try {
        for (const e of fs.readdirSync(base, { withFileTypes: true })) {
          if (e.isDirectory()) roots.push(path.join(base, e.name));
        }
      } catch { /* папки нет */ }
    }
  }
  const out: Jdk[] = [];
  // JDK, скачанный самим приложением, лежит в userData/jdk (в том числе распакованный)
  try {
    const local = localJdkRoot();
    for (const e of fs.readdirSync(local, { withFileTypes: true })) {
      if (!e.isDirectory()) continue;
      const dir = path.join(local, e.name);
      if (e.name === 'unpack') {
        for (const sub of fs.readdirSync(dir, { withFileTypes: true })) {
          if (sub.isDirectory()) roots.push(path.join(dir, sub.name));
        }
      } else {
        roots.push(dir);
      }
    }
  } catch { /* ещё не скачан */ }
  for (const home of roots) {
    const javac = path.join(home, 'bin', 'javac.exe');
    const java = path.join(home, 'bin', 'java.exe');
    if (fs.existsSync(javac) && fs.existsSync(java)) out.push({ home, javac, java, version: jdkVersion(home) });
  }
  return out.sort((a, b) => b.version - a.version);
}

function findJdk(): Jdk | null {
  return scanJdks()[0] ?? null;
}

// ---------------------------------------------------------------------
// Автоматическая загрузка JDK: если javac на компьютере нет, приложение
// само скачивает Temurin JDK 21 (~196 МБ) и распаковывает в свою папку.
// ---------------------------------------------------------------------
function downloadFile(url: string, dest: string, onProgress: (got: number, total: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const go = (u: string, depth = 0) => {
      if (depth > 6) return reject(new Error('Слишком много перенаправлений'));
      https.get(u, { headers: { 'User-Agent': 'KotickEducation' } }, (res) => {
        const code = res.statusCode || 0;
        if (code >= 300 && code < 400 && res.headers.location) {
          res.resume();
          return go(new URL(res.headers.location, u).toString(), depth + 1);
        }
        if (code !== 200) { res.resume(); return reject(new Error('Сервер загрузки ответил ' + code)); }
        const total = Number(res.headers['content-length'] || 0);
        let got = 0;
        const out = fs.createWriteStream(dest);
        res.on('data', (c: Buffer) => { got += c.length; onProgress(got, total); });
        res.on('error', reject);
        out.on('error', reject);
        out.on('finish', () => out.close(() => resolve()));
        res.pipe(out);
      }).on('error', reject);
    };
    go(url);
  });
}

// Распаковка zip силами самого приложения: внешние tar/PowerShell на кириллице
// в пути (частый случай — русское имя пользователя) ломаются.
async function unzip(zip: string, dir: string): Promise<void> {
  fs.mkdirSync(dir, { recursive: true });
  const extract = require('extract-zip') as (src: string, opts: { dir: string }) => Promise<void>;
  await extract(zip, { dir });
}
function findExtractedJdk(dir: string): Jdk | null {
  const stack = [dir];
  while (stack.length) {
    const d = stack.pop()!;
    const javac = path.join(d, 'bin', 'javac.exe');
    if (fs.existsSync(javac)) return { home: d, javac, java: path.join(d, 'bin', 'java.exe'), version: jdkVersion(d) };
    try {
      for (const e of fs.readdirSync(d, { withFileTypes: true })) if (e.isDirectory()) stack.push(path.join(d, e.name));
    } catch { /* нет доступа */ }
  }
  return null;
}

let downloading: Promise<Jdk> | null = null;

// Возвращает JDK: установленный в системе или скачанный самим приложением
async function ensureJdk(emit: (p: { percent: number; stage: string }) => void): Promise<Jdk> {
  const found = findJdk();
  if (found) return found;
  if (downloading) return downloading;

  downloading = (async () => {
    const root = localJdkRoot();
    fs.mkdirSync(root, { recursive: true });
    const zip = path.join(root, 'temurin21.zip');
    emit({ percent: 0, stage: 'Скачиваю Java 21 (JDK, около 196 МБ)' });
    await downloadFile(JDK_URL, zip, (got, total) => {
      emit({ percent: total ? Math.min(99, (got / total) * 100) : 0, stage: 'Скачиваю Java 21 (JDK)' });
    });
    emit({ percent: 100, stage: 'Распаковываю Java' });
    const unpack = path.join(root, 'unpack');
    fs.rmSync(unpack, { recursive: true, force: true });
    await unzip(zip, unpack);
    const jdk = findExtractedJdk(unpack);
    fs.rmSync(zip, { force: true });
    if (!jdk) throw new Error('Не удалось распаковать JDK');
    emit({ percent: 100, stage: 'Java готова' });
    return jdk;
  })();

  try {
    return await downloading;
  } finally {
    downloading = null;
  }
}
// Запуск присланного кода: компиляция javac и выполнение java с таймаутом.
// Это учебная среда: ученик запускает свой собственный код у себя на компьютере.
// Скомпилированные классы кэшируются по хешу исходника — повторный запуск того же кода
// не ждёт javac (обычно это больше половины времени запуска).
const classCacheRoot = () => path.join(app.getPath('userData'), 'class-cache');

function copyDir(src: string, dst: string) {
  fs.mkdirSync(dst, { recursive: true });
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, e.name);
    const d = path.join(dst, e.name);
    if (e.isDirectory()) copyDir(s, d);
    else fs.copyFileSync(s, d);
  }
}

function pruneClassCache() {
  try {
    const root = classCacheRoot();
    const items = fs.readdirSync(root, { withFileTypes: true })
      .filter((e) => e.isDirectory())
      .map((e) => ({ p: path.join(root, e.name), t: fs.statSync(path.join(root, e.name)).mtimeMs }))
      .sort((a, b) => b.t - a.t);
    for (const it of items.slice(200)) fs.rmSync(it.p, { recursive: true, force: true });
  } catch { /* кэш не критичен */ }
}

ipcMain.handle('edu:run', async (e, a: { source?: string; stdin?: string }) => {
  const source = String(a?.source ?? '');
  if (!source.trim()) return { ok: false, error: 'Пустой файл — нечего запускать' };
  if (source.length > 200000) return { ok: false, error: 'Слишком большой файл (максимум 200 000 символов)' };
  const emit = (m: object) => { if (!e.sender.isDestroyed()) e.sender.send('edu:java-progress', m); };
  let jdk = findJdk();
  if (!jdk) {
    try {
      jdk = await ensureJdk((p) => emit(p));
    } catch (err: any) {
      return { ok: false, error: 'Не удалось скачать Java: ' + String(err?.message ?? err) };
    }
  }
  const hash = crypto.createHash('sha1').update(source).digest('hex').slice(0, 20);
  const cacheDir = path.join(classCacheRoot(), hash);
  if (!fs.existsSync(path.join(cacheDir, 'Main.class'))) {
    const build = fs.mkdtempSync(path.join(os.tmpdir(), 'kotick-edu-build-'));
    try {
      fs.writeFileSync(path.join(build, 'Main.java'), source, 'utf8');
      try {
        await execFileP(jdk.javac, ['-encoding', 'UTF-8', '-d', 'out', 'Main.java'], { cwd: build, timeout: 60000, windowsHide: true });
      } catch (err: any) {
        const text = String(err?.stderr || err?.stdout || err?.message || 'Ошибка компиляции');
        return { ok: false, compile: text.slice(0, 8000) };
      }
      fs.mkdirSync(cacheDir, { recursive: true });
      copyDir(path.join(build, 'out'), cacheDir);
      pruneClassCache();
    } catch (err: any) {
      return { ok: false, error: String(err?.message ?? 'Не удалось скомпилировать') };
    } finally {
      try { fs.rmSync(build, { recursive: true, force: true }); } catch { /* временная папка */ }
    }
  }
  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kotick-edu-run-'));
  try {
    const res: { code: number | null; out: string; err: string } = await new Promise((resolve) => {
      const p = child.spawn(jdk.java, ['-Dfile.encoding=UTF-8', '-XX:TieredStopAtLevel=1', '-cp', cacheDir, 'Main'], { cwd: workDir, windowsHide: true });
      let out = '';
      let err = '';
      p.stdout.on('data', (d) => { out += d; });
      p.stderr.on('data', (d) => { err += d; });
      const t = setTimeout(() => { p.kill(); }, 15000);
      p.on('close', (code) => { clearTimeout(t); resolve({ code, out, err }); });
      p.stdin.on('error', () => { /* программа не читает ввод */ });
      if (a?.stdin) p.stdin.end(a.stdin); else p.stdin.end();
    });
    return {
      ok: true,
      output: res.out.slice(0, 20000),
      error: res.err.slice(0, 8000),
      exit: res.code,
      timedOut: res.code === null,
    };
  } catch (err: any) {
    return { ok: false, error: String(err?.message ?? 'Не удалось запустить код') };
  } finally {
    try { fs.rmSync(workDir, { recursive: true, force: true }); } catch { /* временная папка */ }
  }
});

// Скачать JDK заранее (кнопка «Подготовить Java») и вернуть его версию
ipcMain.handle('edu:ensureJava', async (e) => {
  const emit = (p: object) => { if (!e.sender.isDestroyed()) e.sender.send('edu:java-progress', p); };
  const had = !!findJdk();
  try {
    const jdk = await ensureJdk((p) => emit(p));
    return { ok: true, version: jdk.version, home: jdk.home, downloaded: !had };
  } catch (err: any) {
    return { ok: false, error: String(err?.message ?? err) };
  }
});
ipcMain.handle('edu:java', () => {
  const jdk = findJdk();
  return jdk ? { ok: true, home: jdk.home, version: jdk.version } : { ok: false };
});

// Экспорт собранных команд Minecraft в .mcfunction (датапак для игры)
ipcMain.handle('edu:saveMcfunction', async (_e, a: { text?: string; name?: string }) => {
  const win = BrowserWindow.getFocusedWindow();
  const r = await dialog.showSaveDialog(win!, {
    title: 'Сохранить функцию для Minecraft',
    defaultPath: `${String(a?.name || 'build').replace(/[^\w.-]+/g, '-')}.mcfunction`,
    filters: [{ name: 'Minecraft function', extensions: ['mcfunction'] }],
  });
  if (r.canceled || !r.filePath) return { ok: false };
  fs.writeFileSync(r.filePath, String(a?.text ?? ''), 'utf8');
  return { ok: true, path: r.filePath };
});

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 1024,
    minHeight: 640,
    title: 'Kotick Launcher Education',
    backgroundColor: '#120a2b',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  if (isDev) win.loadURL('http://localhost:5174');
  else win.loadFile(path.join(__dirname, '../renderer/index.html'));
}

ipcMain.handle('edu:server', () => SERVER);

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
