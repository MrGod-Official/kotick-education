import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Copy, Check, Plus, Trash2, Users, BookOpen, Code2, Clock, Star, Lightbulb, X, Loader2, Gift } from 'lucide-react';
import {
  addTask, addTasks, cacheGet, cacheSet, deleteTask, getClass, getWork,
  type ClassData, type Session, type Task,
} from '../api';
import { PACKS, TEMPLATES, type HomeworkPack, type TaskDraft } from '../templates';
import TaskView from './TaskView';

const DAY = 24 * 60 * 60 * 1000;
const fmtDate = (ms: number) => new Date(ms).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
const isOverdue = (ms: number) => ms > 0 && ms < Date.now();

interface Viewing {
  student: string; task: Task; loading: boolean;
  work?: { source: string; ok: boolean; at?: number; student: string };
  error?: string;
}

export default function Classroom({ session, code, onBack }: { session: Session; code: string; onBack: () => void }) {
  const cacheKey = `class:${code}`;
  const [data, setData] = useState<ClassData | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [tab, setTab] = useState<'tasks' | 'students'>('tasks');
  const [copied, setCopied] = useState(false);
  const [openTask, setOpenTask] = useState<Task | null>(null);
  const [adding, setAdding] = useState(false);
  const [days, setDays] = useState(7);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [hintId, setHintId] = useState<string | null>(null);
  const [viewing, setViewing] = useState<Viewing | null>(null);
  const [custom, setCustom] = useState({ title: '', desc: '', kind: 'java' as Task['kind'], expected: '', starter: '', hint: '' });

  // Локальные правки сразу попадают в кэш — при следующем открытии класса всё видно без ожидания
  const apply = useCallback((fn: (d: ClassData) => ClassData) => {
    setData((prev) => {
      if (!prev) return prev;
      const next = fn(prev);
      cacheSet(cacheKey, next);
      return next;
    });
  }, [cacheKey]);

  const refresh = useCallback(async () => {
    try {
      const r = await getClass(session, code);
      if (!r.ok) { setErr(r.error || 'Не удалось открыть класс'); return; }
      setData(r);
      cacheSet(cacheKey, r);
      setErr(null);
    } catch { setErr('Сервер недоступен'); }
  }, [session, code, cacheKey]);

  useEffect(() => {
    const cached = cacheGet<ClassData>(cacheKey);
    if (cached?.ok && cached.klass) setData(cached);
    void refresh();
  }, [refresh, cacheKey]);

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch { /* буфер обмена недоступен */ }
  };

  const appendTasks = (added: Task[]) => apply((d) => {
    const tasks = [...(d.tasks || []), ...added];
    const totalPoints = tasks.reduce((s, t) => s + (t.points ?? 10), 0);
    return { ...d, tasks, totalPoints };
  });

  const addFromTemplate = async (t: TaskDraft, packTitle = '') => {
    const key = t.title;
    setBusyId(key); setErr(null);
    try {
      const r = await addTask(session, code, { ...t, pack: packTitle, dueAt: 0 });
      if (!r.ok || !r.task) { setErr(r.error || 'Не удалось добавить задание'); return; }
      appendTasks([r.task]);
    } catch { setErr('Сервер недоступен'); } finally { setBusyId(null); }
  };

  const addPack = async (p: HomeworkPack) => {
    setBusyId('pack:' + p.id); setErr(null);
    try {
      const dueAt = Date.now() + days * DAY;
      const payload = p.tasks.map((t) => ({ ...t, pack: p.title, dueAt }));
      const r = await addTasks(session, code, payload);
      if (!r.ok || !r.tasks) { setErr(r.error || 'Не удалось добавить набор'); return; }
      appendTasks(r.tasks);
    } catch { setErr('Сервер недоступен'); } finally { setBusyId(null); }
  };

  const addCustom = async () => {
    if (!custom.title.trim()) { setErr('Напиши название задания'); return; }
    setBusyId('custom'); setErr(null);
    try {
      const r = await addTask(session, code, {
        title: custom.title.trim(), desc: custom.desc.trim(), kind: custom.kind,
        expected: custom.expected.trim(), starter: custom.starter, hint: custom.hint.trim(), pack: '', dueAt: 0, points: 15,
      });
      if (!r.ok || !r.task) { setErr(r.error || 'Не удалось добавить задание'); return; }
      appendTasks([r.task]);
      setCustom({ title: '', desc: '', kind: 'java', expected: '', starter: '', hint: '' });
    } catch { setErr('Сервер недоступен'); } finally { setBusyId(null); }
  };

  const removeTask = async (id: string) => {
    if (!window.confirm('Удалить задание? Работы учеников по нему тоже пропадут.')) return;
    await deleteTask(session, code, id);
    apply((d) => {
      const tasks = (d.tasks || []).filter((t) => t.id !== id);
      const myWorks = { ...(d.myWorks || {}) };
      delete myWorks[id];
      const students = (d.students || []).map((s) => {
        const works = { ...s.works };
        delete works[id];
        return { ...s, works };
      });
      return { ...d, tasks, myWorks, students };
    });
  };

  const openWork = async (student: string, task: Task) => {
    setViewing({ student, task, loading: true });
    try {
      const r = await getWork(session, code, task.id, student);
      setViewing({ student, task, loading: false, work: r.work, error: r.ok ? undefined : (r.error || 'Работа не найдена') });
    } catch {
      setViewing({ student, task, loading: false, error: 'Сервер недоступен' });
    }
  };

  const groups = useMemo(() => {
    const map = new Map<string, { pack: string; dueAt: number; tasks: Task[] }>();
    for (const t of data?.tasks || []) {
      const pack = t.pack || '';
      if (!map.has(pack)) map.set(pack, { pack, dueAt: 0, tasks: [] });
      const g = map.get(pack)!;
      g.tasks.push(t);
      if (t.dueAt && (g.dueAt === 0 || t.dueAt < g.dueAt)) g.dueAt = t.dueAt;
    }
    return [...map.values()].sort((a, b) => (a.pack === '' ? 1 : 0) - (b.pack === '' ? 1 : 0) || a.dueAt - b.dueAt);
  }, [data?.tasks]);

  if (err && !data) {
    return (
      <div className="max-w-3xl mx-auto p-8">
        <button onClick={onBack} className="mb-4 inline-flex items-center gap-2 text-purple-300 hover:text-purple-100"><ArrowLeft size={16} /> назад</button>
        <div className="rounded-2xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-red-200 font-semibold">{err}</div>
      </div>
    );
  }

  if (!data?.klass) return <div className="p-8 text-purple-300">Открываю класс…</div>;

  if (openTask) {
    const live = (data.tasks || []).find((t) => t.id === openTask.id) || openTask;
    return (
      <TaskView
        session={session}
        code={code}
        task={live}
        saved={data.myWorks?.[live.id] || null}
        onSolved={(taskId) => apply((d) => {
          const works = { ...(d.myWorks || {}) };
          const prev = works[taskId];
          if (!prev?.ok) {
            const t = (d.tasks || []).find((x) => x.id === taskId);
            works[taskId] = { ...(prev || {}), ok: true, at: Date.now(), points: t?.points ?? 10 };
          }
          return { ...d, myWorks: works };
        })}
        onClose={() => { setOpenTask(null); void refresh(); }}
      />
    );
  }

  const tasks = data.tasks || [];
  const students = data.students || [];
  const doneCount = tasks.filter((t) => data.myWorks?.[t.id]?.ok).length;
  const totalWorks = students.reduce((n, s) => n + Object.values(s.works).filter((w) => w.ok).length, 0);
  const numberById = new Map(tasks.map((t, i) => [t.id, i + 1]));

  const renderTask = (t: Task) => {
    const w = data.myWorks?.[t.id];
    const n = numberById.get(t.id) || 0;
    return (
      <div key={t.id} className="rounded-2xl border border-line bg-panel/70 p-4">
        <div className="flex items-center gap-4">
          <div className="grid place-items-center w-10 h-10 rounded-xl bg-purple-600/30 text-purple-100 font-extrabold shrink-0">{n}</div>
          <div className="flex-1 min-w-0">
            <div className="font-bold text-purple-50 truncate flex items-center gap-2">
              {t.title}
              {t.level ? <span className="text-[11px] text-amber-300 font-semibold" title={`Сложность ${t.level} из 3`}>{'★'.repeat(t.level)}</span> : null}
              <span className="text-[11px] text-fuchsia-300 bg-fuchsia-500/10 border border-fuchsia-500/30 rounded px-1.5 py-0.5">+{t.points ?? 10} баллов</span>
            </div>
            <div className="text-xs text-purple-300 truncate">{t.kind === 'java' ? 'Java-программа' : 'Постройка командами'} · {t.desc}</div>
          </div>
          {t.hint && (
            <button onClick={() => setHintId(hintId === t.id ? null : t.id)} className="p-2 rounded-xl text-amber-300 hover:bg-amber-400/10" title="Подсказка">
              <Lightbulb size={16} />
            </button>
          )}
          {w?.ok && <span className="text-xs font-bold text-green-300 bg-green-500/10 border border-green-500/40 rounded-lg px-2 py-1 shrink-0">сдано</span>}
          <button onClick={() => setOpenTask(t)} className="px-4 py-2 rounded-xl bg-purple-600/70 hover:bg-purple-600 text-white font-bold inline-flex items-center gap-2 shrink-0">
            <Code2 size={16} /> {w?.ok ? 'Открыть' : 'Решить'}
          </button>
          {data.isTeacher && (
            <button onClick={() => void removeTask(t.id)} className="p-2 rounded-xl text-purple-300 hover:bg-red-500/20 hover:text-red-300 shrink-0" title="Удалить задание">
              <Trash2 size={16} />
            </button>
          )}
        </div>
        {hintId === t.id && t.hint && (
          <div className="mt-3 ml-14 text-sm rounded-xl border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-amber-100">
            💡 {t.hint}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="max-w-6xl mx-auto p-8">
      <button onClick={onBack} className="mb-4 inline-flex items-center gap-2 text-purple-300 hover:text-purple-100"><ArrowLeft size={16} /> к классам</button>

      <div className="rounded-3xl border border-line bg-panel/70 p-6 mb-6">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex-1 min-w-[240px]">
            <h1 className="text-3xl font-extrabold text-purple-50">{data.klass.title}</h1>
            <p className="text-purple-300 text-sm">
              Учитель: {data.klass.teacher} · {data.isTeacher ? 'это твой класс' : 'ты ученик'}
            </p>
            {!data.isTeacher && tasks.length > 0 && (
              <p className="text-purple-200 text-sm mt-1">
                Сдано: <b>{doneCount} из {tasks.length}</b> · баллов: <b>{data.myPoints ?? 0} из {data.totalPoints ?? 0}</b>
              </p>
            )}
          </div>
          <button onClick={() => void copyCode()} className="px-4 py-3 rounded-2xl bg-night3 border border-line font-mono text-lg tracking-widest text-fuchsia-200 inline-flex items-center gap-2 hover:border-purple-400" title="Скопировать код класса">
            {code} {copied ? <Check size={16} className="text-green-400" /> : <Copy size={16} />}
          </button>
        </div>
        {data.isTeacher && <p className="mt-3 text-sm text-purple-300">Передай код ученикам — они войдут по нему на вкладке «Классы».</p>}
      </div>

      <div className="flex gap-2 mb-5">
        <button onClick={() => setTab('tasks')} className={`px-4 py-2 rounded-xl font-bold inline-flex items-center gap-2 ${tab === 'tasks' ? 'bg-purple-600/70 text-white' : 'bg-night3 border border-line text-purple-200'}`}>
          <BookOpen size={16} /> Задания ({tasks.length})
        </button>
        {data.isTeacher && (
          <button onClick={() => setTab('students')} className={`px-4 py-2 rounded-xl font-bold inline-flex items-center gap-2 ${tab === 'students' ? 'bg-purple-600/70 text-white' : 'bg-night3 border border-line text-purple-200'}`}>
            <Users size={16} /> Ученики ({students.length}) · сдано {totalWorks}
          </button>
        )}
      </div>

      {err && <div className="mb-4 rounded-2xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-red-200 font-semibold">{err}</div>}

      {tab === 'tasks' ? (
        <>
          {data.isTeacher && (
            <div className="mb-5">
              <button onClick={() => setAdding((v) => !v)} className="px-4 py-2 rounded-xl bg-gradient-to-r from-purple-600 to-fuchsia-500 text-white font-bold inline-flex items-center gap-2">
                <Plus size={16} /> Добавить задание или домашку
              </button>
              {adding && (
                <div className="mt-4 rounded-3xl border border-line bg-panel/60 p-5 space-y-6">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="text-sm font-bold text-purple-100 flex items-center gap-1"><Clock size={15} /> Срок сдачи для домашки:</span>
                    {[3, 7, 14].map((d) => (
                      <button key={d} onClick={() => setDays(d)} className={`px-3 py-1.5 rounded-xl text-sm font-bold ${days === d ? 'bg-purple-600 text-white' : 'bg-night3 border border-line text-purple-200'}`}>{d} дн.</button>
                    ))}
                  </div>

                  <div>
                    <div className="text-sm font-extrabold text-purple-50 mb-3 flex items-center gap-2"><Gift size={16} className="text-fuchsia-300" /> Наборы домашки — несколько заданий одним нажатием</div>
                    <div className="grid md:grid-cols-2 gap-3">
                      {PACKS.map((p) => (
                        <div key={p.id} className="rounded-2xl border border-line bg-panel/70 p-4 hover:border-purple-400 transition flex flex-col gap-2">
                          <div>
                            <div className="font-bold text-purple-50">{p.title}</div>
                            <div className="text-xs text-purple-300">{p.subject} · {p.tasks.length} задания · {p.tasks.reduce((s, t) => s + (t.points ?? 10), 0)} баллов</div>
                          </div>
                          <button
                            onClick={() => void addPack(p)}
                            disabled={busyId === 'pack:' + p.id}
                            className="self-start px-3 py-1.5 rounded-xl bg-fuchsia-600/80 hover:bg-fuchsia-600 text-white font-bold text-sm inline-flex items-center gap-2 disabled:opacity-60"
                          >
                            {busyId === 'pack:' + p.id ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
                            Добавить набор (срок {days} дн.)
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="text-sm font-extrabold text-purple-50 mb-3">Отдельные задания</div>
                    <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-3">
                      {TEMPLATES.map((t) => (
                        <button
                          key={t.title}
                          onClick={() => void addFromTemplate(t)}
                          disabled={busyId === t.title}
                          className="text-left rounded-2xl border border-line bg-panel/70 p-4 hover:border-purple-400 transition disabled:opacity-60"
                        >
                          <div className="font-bold text-purple-50 mb-1 flex items-center justify-between gap-2">
                            <span>{t.title}</span>
                            <span className="text-[11px] text-fuchsia-300 shrink-0">+{t.points ?? 10}</span>
                          </div>
                          <div className="text-xs text-purple-300 line-clamp-3">{t.desc}</div>
                          <div className="mt-2 text-[11px] uppercase tracking-wide text-fuchsia-300">{t.kind === 'java' ? 'Java · вывод' : 'Java · команды Minecraft'}</div>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="text-sm font-extrabold text-purple-50 mb-3">Своё задание</div>
                    <div className="grid md:grid-cols-2 gap-3">
                      <input value={custom.title} onChange={(e) => setCustom({ ...custom, title: e.target.value })} placeholder="Название, например «Свой маяк»" className="px-4 py-2.5 rounded-2xl bg-night3 border border-line text-purple-100 outline-none focus:border-purple-400" />
                      <select value={custom.kind} onChange={(e) => setCustom({ ...custom, kind: e.target.value as Task['kind'] })} className="px-4 py-2.5 rounded-2xl bg-night3 border border-line text-purple-100 outline-none">
                        <option value="java">Java — проверить вывод программы</option>
                        <option value="build">Постройка — проверить команды setblock</option>
                      </select>
                      <input value={custom.desc} onChange={(e) => setCustom({ ...custom, desc: e.target.value })} placeholder="Что нужно сделать" className="px-4 py-2.5 rounded-2xl bg-night3 border border-line text-purple-100 outline-none focus:border-purple-400" />
                      <input value={custom.expected} onChange={(e) => setCustom({ ...custom, expected: e.target.value })} placeholder={custom.kind === 'build' ? 'Минимум команд setblock (число)' : 'Что должно быть в выводе'} className="px-4 py-2.5 rounded-2xl bg-night3 border border-line text-purple-100 outline-none focus:border-purple-400" />
                      <input value={custom.hint} onChange={(e) => setCustom({ ...custom, hint: e.target.value })} placeholder="Подсказка (необязательно)" className="px-4 py-2.5 rounded-2xl bg-night3 border border-line text-purple-100 outline-none focus:border-purple-400" />
                      <textarea value={custom.starter} onChange={(e) => setCustom({ ...custom, starter: e.target.value })} placeholder="Стартовый код (необязательно)" rows={2} className="px-4 py-2.5 rounded-2xl bg-night3 border border-line text-purple-100 outline-none focus:border-purple-400 code-area" />
                    </div>
                    <button onClick={() => void addCustom()} disabled={busyId === 'custom'} className="mt-3 px-4 py-2 rounded-xl bg-purple-600/70 hover:bg-purple-600 text-white font-bold inline-flex items-center gap-2 disabled:opacity-60">
                      {busyId === 'custom' ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />} Добавить своё задание
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {tasks.length === 0 ? (
            <div className="rounded-3xl border border-line bg-panel/50 p-10 text-center text-purple-300">
              {data.isTeacher ? 'Добавь первую домашку или задание — ученики увидят их сразу.' : 'Учитель ещё не добавил задания.'}
            </div>
          ) : (
            <div className="space-y-6">
              {groups.map((g) => {
                const done = g.tasks.filter((t) => data.myWorks?.[t.id]?.ok).length;
                const points = g.tasks.reduce((s, t) => s + (t.points ?? 10), 0);
                const overdue = isOverdue(g.dueAt);
                return (
                  <section key={g.pack || '_other'}>
                    <div className="flex flex-wrap items-center gap-3 mb-2 px-1">
                      <h2 className="font-extrabold text-purple-50">{g.pack || 'Задания'}</h2>
                      {g.dueAt > 0 && (
                        <span className={`inline-flex items-center gap-1 text-xs font-bold rounded-lg px-2 py-1 border ${overdue ? 'text-red-300 border-red-500/40 bg-red-500/10' : 'text-amber-200 border-amber-400/40 bg-amber-400/10'}`}>
                          <Clock size={12} /> до {fmtDate(g.dueAt)}{overdue ? ' · срок вышел' : ''}
                        </span>
                      )}
                      <span className="text-xs text-purple-300 inline-flex items-center gap-1"><Star size={12} /> {points} баллов</span>
                      {!data.isTeacher && <span className="text-xs text-purple-300 ml-auto">сдано {done} из {g.tasks.length}</span>}
                    </div>
                    <div className="space-y-3">{g.tasks.map(renderTask)}</div>
                  </section>
                );
              })}
            </div>
          )}
        </>
      ) : (
        <div className="rounded-3xl border border-line bg-panel/70 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-night3 text-purple-300">
              <tr>
                <th className="text-left px-4 py-3 font-bold">Ученик</th>
                {tasks.map((t, i) => <th key={t.id} className="px-2 py-3 font-bold" title={t.title}>№{i + 1}</th>)}
                <th className="px-4 py-3 font-bold">Сдано</th>
                <th className="px-4 py-3 font-bold">Баллы</th>
              </tr>
            </thead>
            <tbody>
              {students.map((s) => {
                const done = tasks.filter((t) => s.works[t.id]?.ok).length;
                return (
                  <tr key={s.name} className="border-t border-line">
                    <td className="px-4 py-3 font-bold text-purple-100 whitespace-nowrap">{s.name}{s.teacher ? ' 👑' : ''}</td>
                    {tasks.map((t) => {
                      const w = s.works[t.id];
                      return (
                        <td key={t.id} className="px-2 py-3 text-center">
                          {w ? (
                            <button onClick={() => void openWork(s.name, t)} className="px-1.5 py-1 rounded-lg hover:bg-purple-500/20" title="Посмотреть код ученика">{w.ok ? '✅' : '✏️'}</button>
                          ) : <span className="opacity-60">—</span>}
                        </td>
                      );
                    })}
                    <td className="px-4 py-3 text-purple-200 font-bold">{done}/{tasks.length}</td>
                    <td className="px-4 py-3 text-fuchsia-200 font-bold">{s.points ?? 0}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {viewing && (
        <div className="fixed inset-0 z-40 bg-black/70 flex items-center justify-center p-6" onClick={() => setViewing(null)}>
          <div className="w-full max-w-3xl max-h-[85vh] overflow-auto rounded-3xl border border-line bg-panel p-6" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start gap-4 mb-3">
              <div className="flex-1">
                <div className="font-extrabold text-purple-50">{viewing.student} · {viewing.task.title}</div>
                <div className="text-xs text-purple-300">
                  {viewing.work?.ok ? 'засчитано' : 'черновик'}{viewing.work?.at ? ` · ${new Date(viewing.work.at).toLocaleString('ru-RU')}` : ''}
                </div>
              </div>
              <button onClick={() => setViewing(null)} className="p-2 rounded-xl hover:bg-purple-500/20 text-purple-200"><X size={18} /></button>
            </div>
            {viewing.loading ? (
              <div className="text-purple-300 flex items-center gap-2"><Loader2 size={16} className="animate-spin" /> Загружаю работу…</div>
            ) : viewing.error ? (
              <div className="text-red-300 font-semibold">{viewing.error}</div>
            ) : (
              <pre className="code-area whitespace-pre-wrap text-purple-50 bg-night3/70 rounded-2xl p-4 text-sm overflow-auto max-h-[60vh]">{viewing.work?.source || '(пусто)'}</pre>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
