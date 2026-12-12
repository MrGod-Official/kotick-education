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

export interface ClassCard { code: string; title: string; teacher: string; members: number; tasks: number; mine: boolean }
export const listClasses = (s: Session) => call<{ ok: boolean; classes?: ClassCard[]; error?: string }>('/api/edu/class/list', { name: s.name, token: s.token });
export const createClass = (s: Session, title: string) => call<{ ok: boolean; code?: string; error?: string }>('/api/edu/class/create', { name: s.name, token: s.token, title });
export const joinClass = (s: Session, code: string) => call<{ ok: boolean; code?: string; title?: string; error?: string }>('/api/edu/class/join', { name: s.name, token: s.token, code });

export interface Task { id: string; title: string; desc: string; kind: 'java' | 'build'; starter: string; expected: string }
export interface WorkInfo { code?: string; ok: boolean; at?: number }
export interface StudentRow { name: string; teacher: boolean; works: Record<string, WorkInfo> }
export interface ClassData {
  ok: boolean; error?: string; isTeacher?: boolean;
  klass?: { code: string; title: string; teacher: string; members: string[] };
  tasks?: Task[];
  myWorks?: Record<string, WorkInfo>;
  students?: StudentRow[];
}

export const getClass = (s: Session, code: string) => call<ClassData>('/api/edu/class/get', { name: s.name, token: s.token, code });
export const addTask = (s: Session, code: string, task: Omit<Task, 'id'>) => call<{ ok: boolean; task?: Task; error?: string }>('/api/edu/task/add', { name: s.name, token: s.token, code, task });
export const deleteTask = (s: Session, code: string, taskId: string) => call<{ ok: boolean; error?: string }>('/api/edu/task/delete', { name: s.name, token: s.token, code, taskId });
export const saveWork = (s: Session, code: string, taskId: string, source: string, ok: boolean) => call<{ ok: boolean; error?: string }>('/api/edu/work/save', { name: s.name, token: s.token, code, taskId, source, ok });
