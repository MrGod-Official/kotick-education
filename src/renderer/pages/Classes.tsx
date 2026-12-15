import { useCallback, useEffect, useState } from 'react';
import { Plus, KeyRound, Users, BookOpen, Crown, RefreshCw } from 'lucide-react';
import { cacheGet, cacheSet, createClass, joinClass, listClasses, type ClassCard, type Session } from '../api';

export default function Classes({ session, onOpen }: { session: Session; onOpen: (code: string) => void }) {
  const cacheKey = `classes:${session.name}`;
  const [items, setItems] = useState<ClassCard[]>(() => cacheGet<ClassCard[]>(cacheKey) || []);
  const [loading, setLoading] = useState(() => !cacheGet<ClassCard[]>(cacheKey));
  const [err, setErr] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setErr(null);
    try {
      const r = await listClasses(session);
      if (!r.ok) { setErr(r.error || 'Не удалось загрузить классы'); return; }
      const list = r.classes || [];
      setItems(list);
      cacheSet(cacheKey, list);
    } catch { setErr('Сервер недоступен'); } finally { setLoading(false); }
  }, [session, cacheKey]);

  useEffect(() => { void refresh(true); }, [refresh]);

  const onCreate = async () => {
    if (!title.trim()) { setErr('Назови класс, например «7Б информатика»'); return; }
    setBusy(true); setErr(null);
    try {
      const r = await createClass(session, title.trim());
      if (!r.ok || !r.code) { setErr(r.error || 'Не удалось создать класс'); return; }
      setTitle('');
      await refresh(true);
      onOpen(r.code);
    } catch { setErr('Сервер недоступен'); } finally { setBusy(false); }
  };

  const onJoin = async () => {
    const c = code.trim().toUpperCase();
    if (!c) { setErr('Введи код класса'); return; }
    setBusy(true); setErr(null);
    try {
      const r = await joinClass(session, c);
      if (!r.ok) { setErr(r.error || 'Не удалось войти в класс'); return; }
      setCode('');
      onOpen(c);
    } catch { setErr('Сервер недоступен'); } finally { setBusy(false); }
  };

  return (
    <div className="max-w-6xl mx-auto p-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-3xl font-extrabold text-purple-50">Мои классы</h1>
        <button onClick={() => void refresh(false)} className="px-4 py-2 rounded-xl bg-night3 border border-line text-purple-200 font-semibold flex items-center gap-2 hover:bg-purple-500/15">
          <RefreshCw size={16} className={loading ? 'animate-spin' : ''} /> Обновить
        </button>
      </div>

      {err && <div className="mb-4 rounded-2xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-red-200 font-semibold">{err}</div>}

      <div className={`grid gap-4 mb-8 ${session.role === 'teacher' ? 'md:grid-cols-2' : ''}`}>
        {session.role === 'teacher' && <div className="rounded-3xl border border-line bg-panel/70 p-6">
          <div className="flex items-center gap-2 font-extrabold text-purple-50 mb-3"><Plus size={18} /> Создать класс</div>
          <p className="text-sm text-purple-300 mb-3">Ты станешь учителем: получишь код, по которому ученики войдут в класс.</p>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="7Б, информатика"
            className="w-full mb-3 px-4 py-3 rounded-2xl bg-night3 border border-line text-purple-100 outline-none focus:border-purple-400"
          />
          <button onClick={() => void onCreate()} disabled={busy} className="w-full py-3 rounded-2xl font-extrabold text-white bg-gradient-to-r from-purple-600 to-fuchsia-500 disabled:opacity-60">
            Создать класс
          </button>
        </div>}

        <div className="rounded-3xl border border-line bg-panel/70 p-6">
          <div className="flex items-center gap-2 font-extrabold text-purple-50 mb-3"><KeyRound size={18} /> Войти по коду</div>
          <p className="text-sm text-purple-300 mb-3">Учитель даёт код из 5 символов — введи его, чтобы попасть в класс.</p>
          <input
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="K7A2F"
            maxLength={8}
            className="w-full mb-3 px-4 py-3 rounded-2xl bg-night3 border border-line text-purple-100 font-mono tracking-widest outline-none focus:border-purple-400"
          />
          <button onClick={() => void onJoin()} disabled={busy} className="w-full py-3 rounded-2xl font-extrabold text-white bg-gradient-to-r from-fuchsia-600 to-purple-500 disabled:opacity-60">
            Войти в класс
          </button>
        </div>
      </div>

      {loading && items.length === 0 ? (
        <div className="text-purple-300">Загружаю классы…</div>
      ) : items.length === 0 ? (
        <div className="rounded-3xl border border-line bg-panel/50 p-10 text-center text-purple-300">
          Пока нет классов. Создай свой или войди по коду учителя.
        </div>
      ) : (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
          {items.map((c) => (
            <button
              key={c.code}
              onClick={() => onOpen(c.code)}
              className="text-left rounded-3xl border border-line bg-panel/70 p-5 hover:border-purple-400 hover:shadow-[0_0_20px_rgba(168,85,247,0.25)] transition"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="font-extrabold text-purple-50 text-lg truncate">{c.title}</span>
                {c.mine ? <Crown size={16} className="text-yellow-300 shrink-0" /> : null}
              </div>
              <div className="text-xs font-mono text-fuchsia-300 mb-3">{c.code}</div>
              <div className="flex items-center gap-4 text-sm text-purple-300">
                <span className="inline-flex items-center gap-1"><Users size={14} /> {c.members}</span>
                <span className="inline-flex items-center gap-1"><BookOpen size={14} /> {c.tasks} заданий</span>
                {c.packs ? <span className="text-fuchsia-300">· {c.packs} домашки</span> : null}
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
