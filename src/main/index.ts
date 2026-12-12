import { app, BrowserWindow, dialog, ipcMain } from 'electron';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import child from 'node:child_process';
import { promisify } from 'node:util';

const execFileP = promisify(child.execFile);
const isDev = process.env.NODE_ENV === 'development';

// Сервер Kotick: тот же, что у лаунчера (классы, аккаунты, работы)
const SERVER = 'https://kotick-server.onrender.com';

// =====================================================================
// Поиск JDK: нужен javac, чтобы ученик запускал свой Java-код прямо в классе
// =====================================================================
type Jdk = { home: string; javac: string; java: string; version: number };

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

// Запуск присланного кода: компиляция javac и выполнение java с таймаутом.
// Это учебная среда: ученик запускает свой собственный код у себя на компьютере.
ipcMain.handle('edu:run', async (_e, a: { source?: string; stdin?: string }) => {
  const source = String(a?.source ?? '');
  if (!source.trim()) return { ok: false, error: 'Пустой файл — нечего запускать' };
  if (source.length > 200000) return { ok: false, error: 'Слишком большой файл (максимум 200 000 символов)' };
  const jdk = findJdk();
  if (!jdk) {
    return { ok: false, error: 'Не найден JDK (javac). Установи JDK 21 с adoptium.net и перезапусти приложение.' };
  }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kotick-edu-'));
  try {
    fs.writeFileSync(path.join(dir, 'Main.java'), source, 'utf8');
    try {
      await execFileP(jdk.javac, ['-encoding', 'UTF-8', '-d', 'out', 'Main.java'], { cwd: dir, timeout: 60000, windowsHide: true });
    } catch (e: any) {
      const text = String(e?.stderr || e?.stdout || e?.message || 'Ошибка компиляции');
      return { ok: false, compile: text.slice(0, 8000) };
    }
    const res: { code: number | null; out: string; err: string } = await new Promise((resolve) => {
      const p = child.spawn(jdk.java, ['-Dfile.encoding=UTF-8', '-cp', 'out', 'Main'], { cwd: dir, windowsHide: true });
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
  } catch (e: any) {
    return { ok: false, error: String(e?.message ?? 'Не удалось запустить код') };
  } finally {
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* временная папка */ }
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
