import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Copy, Check, Plus, Trash2, Users, BookOpen, Code2 } from 'lucide-react';
import { addTask, deleteTask, getClass, type ClassData, type Session, type Task } from '../api';
import TaskView from './TaskView';

// Задания, которые учитель добавляет в один клик
const TEMPLATES: Omit<Task, 'id'>[] = [
  {
    title: 'Привет, Minecraft!',
    desc: 'Выведи в консоль строку Hello, Minecraft! — это первая программа любого майнкрафтера.',
    kind: 'java',
    expected: 'Hello, Minecraft!',
    starter: `public class Main {
    public static void main(String[] args) {
        // выведи строку Hello, Minecraft!
        System.out.println("...");
    }
}`,
  },
  {
    title: 'Фундамент 4×4',
    desc: 'Напечатай 16 команд setblock, чтобы получить площадку 4×4 из камня на высоте 0.',
    kind: 'build',
    expected: '16',
    starter: `public class Main {
    public static void main(String[] args) {
        for (int x = 0; x < 4; x++) {
            for (int z = 0; z < 4; z++) {
                // setblock <x> <y> <z> <блок>
                System.out.println("...");
            }
        }
    }
}`,
  },
  {
    title: 'Башня из 5 блоков',
    desc: 'Поставь башню из пяти блоков по вертикали: setblock 8 0 8 ... и до высоты 4.',
    kind: 'build',
    expected: '5',
    starter: `public class Main {
    public static void main(String[] args) {
        for (int y = 0; y < 5; y++) {
            System.out.println("setblock 8 " + y + " 8 minecraft:oak_planks");
        }
    }
}`,
  },
  {
    title: 'Метод и переменные',
    desc: 'Создай переменную name = "Steve" и метод buildHouse(), который печатает: Steve построил дом',
    kind: 'java',
    expected: 'Steve построил дом',
    starter: `public class Main {
    static void buildHouse(String who) {
        // напечатай: <who> построил дом
    }

    public static void main(String[] args) {
        String name = "Steve";
        buildHouse(name);
    }
}`,
  },
];

export default function Classroom({ session, code, onBack }: { session: Session; code: string; onBack: () => void }) {
  const [data, setData] = useState<ClassData | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [tab, setTab] = useState<'tasks' | 'students'>('tasks');
  const [copied, setCopied] = useState(false);
  const [openTask, setOpenTask] = useState<Task | null>(null);
  const [adding, setAdding] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const r = await getClass(session, code);
      if (!r.ok) { setErr(r.error || 'Не удалось открыть класс'); return; }
      setData(r); setErr(null);
    } catch { setErr('Сервер недоступен'); }
  }, [session, code]);

  useEffect(() => { void refresh(); }, [refresh]);

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch { /* буфер обмена недоступен */ }
  };

  const addFromTemplate = async (t: Omit<Task, 'id'>) => {
    const r = await addTask(session, code, t);
    if (!r.ok) { setErr(r.error || 'Не удалось добавить задание'); return; }
    setAdding(false);
    await refresh();
  };

  const removeTask = async (id: string) => {
    if (!window.confirm('Удалить задание? Работы учеников по нему тоже пропадут.')) return;
    await deleteTask(session, code, id);
    await refresh();
  };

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
    return (
      <TaskView
        session={session}
        code={code}
        task={openTask}
        saved={data.myWorks?.[openTask.id] || null}
        onClose={() => { setOpenTask(null); void refresh(); }}
      />
    );
  }

  const tasks = data.tasks || [];
  const students = data.students || [];
  const totalWorks = students.reduce((n, s) => n + Object.values(s.works).filter((w) => w.ok).length, 0);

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
            <div className="mb-4">
              <button onClick={() => setAdding((v) => !v)} className="px-4 py-2 rounded-xl bg-gradient-to-r from-purple-600 to-fuchsia-500 text-white font-bold inline-flex items-center gap-2">
                <Plus size={16} /> Добавить задание
              </button>
              {adding && (
                <div className="mt-4 grid md:grid-cols-2 gap-3">
                  {TEMPLATES.map((t) => (
                    <button key={t.title} onClick={() => void addFromTemplate(t)} className="text-left rounded-2xl border border-line bg-panel/70 p-4 hover:border-purple-400 transition">
                      <div className="font-bold text-purple-50 mb-1">{t.title}</div>
                      <div className="text-xs text-purple-300 line-clamp-3">{t.desc}</div>
                      <div className="mt-2 text-[11px] uppercase tracking-wide text-fuchsia-300">{t.kind === 'java' ? 'Java · вывод' : 'Java · команды Minecraft'}</div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {tasks.length === 0 ? (
            <div className="rounded-3xl border border-line bg-panel/50 p-10 text-center text-purple-300">
              {data.isTeacher ? 'Добавь первое задание — ученики увидят его сразу.' : 'Учитель ещё не добавил задания.'}
            </div>
          ) : (
            <div className="space-y-3">
              {tasks.map((t, i) => {
                const w = data.myWorks?.[t.id];
                return (
                  <div key={t.id} className="rounded-2xl border border-line bg-panel/70 p-4 flex items-center gap-4">
                    <div className="grid place-items-center w-10 h-10 rounded-xl bg-purple-600/30 text-purple-100 font-extrabold">{i + 1}</div>
                    <div className="flex-1 min-w-0">
                      <div className="font-bold text-purple-50 truncate">{t.title}</div>
                      <div className="text-xs text-purple-300 truncate">{t.kind === 'java' ? 'Java-программа' : 'Постройка командами'} · {t.desc}</div>
                    </div>
                    {w?.ok && <span className="text-xs font-bold text-green-300 bg-green-500/10 border border-green-500/40 rounded-lg px-2 py-1">сдано</span>}
                    <button onClick={() => setOpenTask(t)} className="px-4 py-2 rounded-xl bg-purple-600/70 hover:bg-purple-600 text-white font-bold inline-flex items-center gap-2">
                      <Code2 size={16} /> {w?.ok ? 'Открыть' : 'Решить'}
                    </button>
                    {data.isTeacher && (
                      <button onClick={() => void removeTask(t.id)} className="p-2 rounded-xl text-purple-300 hover:bg-red-500/20 hover:text-red-300" title="Удалить задание">
                        <Trash2 size={16} />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </>
      ) : (
        <div className="rounded-3xl border border-line bg-panel/70 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-night3 text-purple-300">
              <tr>
                <th className="text-left px-4 py-3 font-bold">Ученик</th>
                {tasks.map((t, i) => <th key={t.id} className="px-2 py-3 font-bold" title={t.title}>№{i + 1}</th>)}
                <th className="px-4 py-3 font-bold">Сдано</th>
              </tr>
            </thead>
            <tbody>
              {students.map((s) => {
                const done = tasks.filter((t) => s.works[t.id]?.ok).length;
                return (
                  <tr key={s.name} className="border-t border-line">
                    <td className="px-4 py-3 font-bold text-purple-100">{s.name}{s.teacher ? ' 👑' : ''}</td>
                    {tasks.map((t) => {
                      const w = s.works[t.id];
                      return <td key={t.id} className="px-2 py-3 text-center">{w?.ok ? '✅' : w ? '✏️' : '—'}</td>;
                    })}
                    <td className="px-4 py-3 text-purple-200 font-bold">{done}/{tasks.length}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
