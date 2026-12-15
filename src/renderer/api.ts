// Клиент сервера Kotick: вход, классы, задания, сдачи.
// Токен сессии хранится в localStorage; пароль на диск не пишем.
let base = 'https://kotick-education-server.onrender.com';

export async function initServer(): Promise<void> {
  try {
    const s = await window.kotickEdu?.server();
    if (s) base = s;
  } catch { /* приложение открыто не в Electron */ }
}

export const serverUrl = () => localStorage.getItem('edu:server') || base;
export const setServerUrl = (u: string) => localStorage.setItem('edu:server', u.trim().replace(/\/+$/, ''));

export interface Session { name: string; token: string; role: 'teacher' | 'student' }

const TOKEN = 'edu:token';
const ROLE_KEY = 'edu:role';
const NAME = 'edu:name';

export const loadSession = (): Session | null => {
  const token = localStorage.getItem(TOKEN);
  const name = localStorage.getItem(NAME);
  const role = localStorage.getItem(ROLE_KEY) === 'teacher' ? 'teacher' : 'student';
  return token && name ? { name, token, role } : null;
};

export const saveSession = (s: Session | null) => {
  if (!s) {
    localStorage.removeItem(TOKEN);
    localStorage.removeItem(NAME);
    localStorage.removeItem(ROLE_KEY);
    return;
  }
  localStorage.setItem(TOKEN, s.token);
  localStorage.setItem(NAME, s.name);
  localStorage.setItem(ROLE_KEY, s.role);
};

// Локальный кэш: список классов и класс открываются мгновенно, а свежие данные
// подтягиваются с сервера следом (stale-while-revalidate).
export function cacheGet<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem('edu:cache:' + key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch { return null; }
}
export function cacheSet(key: string, value: unknown): void {
  try { localStorage.setItem('edu:cache:' + key, JSON.stringify(value)); } catch { /* переполнен localStorage */ }
}
export function cacheDel(key: string): void {
  try { localStorage.removeItem('edu:cache:' + key); } catch { /* нет доступа */ }
}

// Быстрая проверка «сервер жив»: будит бесплатный хостинг, пока ученик вводит пароль
export async function ping(): Promise<boolean> {
  try {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 8000);
    const r = await fetch(serverUrl() + '/api/health', { signal: ctl.signal, cache: 'no-store' });
    clearTimeout(t);
    return r.ok;
  } catch { return false; }
}

async function call<T>(path: string, body: Record<string, unknown>): Promise<T> {
  const res = await fetch(serverUrl() + path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => null);
  if (!data) throw new Error('Сервер вернул пустой ответ');
  return data as T;
}

export interface AuthAnswer { ok: boolean; name?: string; token?: string; role?: 'teacher' | 'student'; error?: string }
export const login = (name: string, pass: string) => call<AuthAnswer>('/api/edu/login', { name, pass });
export const register = (name: string, pass: string, role: 'teacher' | 'student') => call<AuthAnswer>('/api/edu/register', { name, pass, role });

export interface ClassCard { code: string; title: string; teacher: string; members: number; tasks: number; packs?: number; mine: boolean }
export const listClasses = (s: Session) => call<{ ok: boolean; classes?: ClassCard[]; error?: string }>('/api/edu/class/list', { name: s.name, token: s.token });
export const createClass = (s: Session, title: string) => call<{ ok: boolean; code?: string; error?: string }>('/api/edu/class/create', { name: s.name, token: s.token, title });
export const joinClass = (s: Session, code: string) => call<{ ok: boolean; code?: string; title?: string; error?: string }>('/api/edu/class/join', { name: s.name, token: s.token, code });

export interface Task {
  id: string; title: string; desc: string; kind: 'java' | 'build'; starter: string; expected: string;
  pack?: string; dueAt?: number; points?: number; level?: number; hint?: string;
}
export interface WorkInfo { code?: string; ok: boolean; at?: number; points?: number }
export interface StudentRow { name: string; teacher: boolean; points?: number; works: Record<string, WorkInfo> }
export interface ClassData {
  ok: boolean; error?: string; isTeacher?: boolean;
  klass?: { code: string; title: string; teacher: string; members: string[] };
  tasks?: Task[];
  myWorks?: Record<string, WorkInfo>;
  myPoints?: number;
  totalPoints?: number;
  students?: StudentRow[];
}

export const getClass = (s: Session, code: string) => call<ClassData>('/api/edu/class/get', { name: s.name, token: s.token, code });
export const addTask = (s: Session, code: string, task: Omit<Task, 'id'>) => call<{ ok: boolean; task?: Task; error?: string }>('/api/edu/task/add', { name: s.name, token: s.token, code, task });
export const addTasks = (s: Session, code: string, tasks: Omit<Task, 'id'>[]) => call<{ ok: boolean; tasks?: Task[]; error?: string }>('/api/edu/task/addMany', { name: s.name, token: s.token, code, tasks });
export const updateTask = (s: Session, code: string, taskId: string, patch: Partial<Omit<Task, 'id'>>) => call<{ ok: boolean; task?: Task; error?: string }>('/api/edu/task/update', { name: s.name, token: s.token, code, taskId, task: patch });
export const deleteTask = (s: Session, code: string, taskId: string) => call<{ ok: boolean; error?: string }>('/api/edu/task/delete', { name: s.name, token: s.token, code, taskId });
export const saveWork = (s: Session, code: string, taskId: string, source: string, ok: boolean) => call<{ ok: boolean; points?: number; error?: string }>('/api/edu/work/save', { name: s.name, token: s.token, code, taskId, source, ok });
export const getWork = (s: Session, code: string, taskId: string, student: string) => call<{ ok: boolean; work?: { source: string; ok: boolean; at?: number; student: string }; error?: string }>('/api/edu/work/get', { name: s.name, token: s.token, code, taskId, student });
