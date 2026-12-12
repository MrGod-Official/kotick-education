import { useState } from 'react';
import { LogIn, UserPlus, Cat } from 'lucide-react';
import { login, register, serverUrl, setServerUrl, type Session } from '../api';

// Экран входа: те же аккаунты, что в лаунчере и на сервере друзей
export default function Auth({ onLogin }: { onLogin: (s: Session) => void }) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [pass, setPass] = useState('');
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [showServer, setShowServer] = useState(false);
  const [server, setServer] = useState(serverUrl());

  const submit = async () => {
    if (!name.trim() || !pass) { setErr('Заполни ник и пароль'); return; }
    setBusy(true); setErr(null);
    try {
      if (mode === 'register') {
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { setErr('Нужен e-mail для регистрации'); return; }
        const r = await register(name.trim(), pass, email.trim());
        if (!r.ok) { setErr(r.error || 'Не удалось зарегистрироваться'); return; }
      }
      const r = await login(name.trim(), pass);
      if (!r.ok || !r.token) { setErr(r.error === 'wrong-pass' ? 'Неверный пароль' : r.error === 'no-user' ? 'Такого аккаунта нет — зарегистрируйся' : r.error || 'Ошибка входа'); return; }
      onLogin({ name: r.name || name.trim(), token: r.token });
    } catch {
      setErr('Сервер недоступен — проверь интернет');
    } finally { setBusy(false); }
  };

  return (
    <div className="min-h-full grid place-items-center p-8">
      <div className="w-full max-w-md rounded-3xl border border-line bg-panel/80 p-8 shadow-2xl">
        <div className="flex items-center gap-3 mb-6">
          <div className="grid place-items-center w-12 h-12 rounded-2xl bg-gradient-to-br from-purple-600 to-fuchsia-500">
            <Cat size={26} />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-purple-50">Вход в классы</h1>
            <p className="text-sm text-purple-300">Аккаунт лаунчера Kotick</p>
          </div>
        </div>

        <div className="flex gap-2 mb-5 p-1 rounded-2xl bg-night3 border border-line">
          {(['login', 'register'] as const).map((m) => (
            <button
              key={m}
              onClick={() => { setMode(m); setErr(null); }}
              className={`flex-1 py-2 rounded-xl font-bold text-sm transition ${mode === m ? 'bg-gradient-to-r from-purple-600 to-fuchsia-500 text-white' : 'text-purple-200 hover:bg-purple-500/10'}`}
            >
              {m === 'login' ? 'Войти' : 'Регистрация'}
            </button>
          ))}
        </div>

        <label className="block text-sm font-semibold text-purple-200 mb-1">Ник</label>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="например Bogdan" className="w-full mb-3 px-4 py-3 rounded-2xl bg-night3 border border-line text-purple-100 outline-none focus:border-purple-400" />

        <label className="block text-sm font-semibold text-purple-200 mb-1">Пароль</label>
        <input type="password" value={pass} onChange={(e) => setPass(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void submit()} className="w-full mb-3 px-4 py-3 rounded-2xl bg-night3 border border-line text-purple-100 outline-none focus:border-purple-400" />

        {mode === 'register' && (
          <>
            <label className="block text-sm font-semibold text-purple-200 mb-1">E-mail</label>
            <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="for@example.com" className="w-full mb-3 px-4 py-3 rounded-2xl bg-night3 border border-line text-purple-100 outline-none focus:border-purple-400" />
          </>
        )}

        {err && <div className="mb-3 text-sm font-semibold text-red-300 bg-red-500/10 border border-red-500/40 rounded-xl px-3 py-2">{err}</div>}

        <button
          onClick={() => void submit()}
          disabled={busy}
          className="w-full py-3 rounded-2xl font-extrabold text-white bg-gradient-to-r from-purple-600 to-fuchsia-500 disabled:opacity-60 flex items-center justify-center gap-2 shadow-[0_0_18px_rgba(168,85,247,0.4)]"
        >
          {mode === 'login' ? <LogIn size={18} /> : <UserPlus size={18} />}
          {busy ? 'Подожди…' : mode === 'login' ? 'Войти' : 'Зарегистрироваться и войти'}
        </button>

        <button onClick={() => setShowServer((v) => !v)} className="mt-4 text-xs text-purple-400 hover:text-purple-200 underline">
          {showServer ? 'Скрыть адрес сервера' : 'Свой адрес сервера'}
        </button>
        {showServer && (
          <div className="mt-2 flex gap-2">
            <input value={server} onChange={(e) => setServer(e.target.value)} className="flex-1 px-3 py-2 rounded-xl bg-night3 border border-line text-purple-100 text-sm" />
            <button onClick={() => { setServerUrl(server); window.location.reload(); }} className="px-3 py-2 rounded-xl bg-purple-600/70 text-sm font-bold">OK</button>
          </div>
        )}
      </div>
    </div>
  );
}
