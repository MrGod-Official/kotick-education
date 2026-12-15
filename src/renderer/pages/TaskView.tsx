import { useEffect, useState } from 'react';
import { ArrowLeft, Play, Save, Download, CheckCircle2, XCircle, MonitorDown, Clock, Lightbulb } from 'lucide-react';
import { saveWork, type Session, type Task, type WorkInfo } from '../api';
import WorldPreview, { parseCommands, type Block } from '../components/WorldPreview';

interface RunResult { ok: boolean; output?: string; error?: string; compile?: string; exit?: number | null; timedOut?: boolean }

const fmtDue = (ms: number) => new Date(ms).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });

export default function TaskView({ session, code, task, saved, onClose, onSolved }: {
  session: Session; code: string; task: Task; saved: WorkInfo | null; onClose: () => void; onSolved?: (taskId: string) => void;
}) {
  const draftKey = `edu:draft:${code}:${task.id}`;
  const [source, setSource] = useState(() => {
    try { return localStorage.getItem(draftKey) || saved?.code || task.starter || ''; } catch { return saved?.code || task.starter || ''; }
  });
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<RunResult | null>(null);
  const [passed, setPassed] = useState(!!saved?.ok);
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [java, setJava] = useState<{ ok: boolean; version?: number; home?: string } | null>(null);
  const [javaProg, setJavaProg] = useState<{ percent: number; stage: string } | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [showHint, setShowHint] = useState(false);

  useEffect(() => window.kotickEdu?.onJavaProgress((p) => setJavaProg(p)), []);

  // Черновик кода хранится на этом компьютере: закрыл окно — при возврате всё на месте
  useEffect(() => {
    const t = setTimeout(() => { try { localStorage.setItem(draftKey, source); } catch { /* localStorage переполнен */ } }, 400);
    return () => clearTimeout(t);
  }, [source, draftKey]);

  const prepareJava = async () => {
    setNote(null);
    const r = await window.kotickEdu?.ensureJava();
    setJavaProg(null);
    if (r?.ok) { setJava({ ok: true, version: r.version }); setNote('Java готова — можно запускать программу.'); }
    else setNote(r?.error || 'Не удалось скачать Java');
  };

  useEffect(() => {
    window.kotickEdu?.java().then(setJava).catch(() => setJava({ ok: false }));
    let draft: string | null = null;
    try { draft = localStorage.getItem(draftKey); } catch { /* нет доступа */ }
    setSource(draft || saved?.code || task.starter || '');
    setPassed(!!saved?.ok);
    setResult(null);
    setNote(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [task.id]);

  useEffect(() => {
    if (!result?.ok) return;
    const out = (result.output || '') + (result.error || '');
    if (task.kind === 'build') setBlocks(parseCommands(result.output || '').blocks);
    else setBlocks([]);
    void out;
  }, [result, task.kind]);

  const check = (r: RunResult): boolean => {
    if (!r.ok) return false;
    const out = ((r.output || '') + (r.error || '')).trim();
    if (task.kind === 'build') {
      const { blocks, bad } = parseCommands(r.output || '');
      if (bad.length) { setNote(`Строки, которые не являются командами setblock: ${bad.slice(0, 3).join(' | ')}`); return false; }
      const need = Number(task.expected) || 1;
      if (blocks.length < need) { setNote(`Команд setblock: ${blocks.length}, нужно минимум ${need}`); return false; }
      return true;
    }
    const expected = (task.expected || '').trim();
    if (!expected) return true;
    const ok = out.includes(expected);
    if (!ok) setNote(`В выводе нет «${expected}». Проверь текст: регистр и пробелы важны.`);
    return ok;
  };

  const run = async () => {
    setBusy(true); setNote(null);
    try {
      const r = await window.kotickEdu?.run(source);
      if (!r) { setResult({ ok: false, error: 'Запуск доступен только в приложении Education' }); return; }
      setResult(r);
      const good = check(r);
      setPassed(good);
      if (good && !saved?.ok) {
        await saveWork(session, code, task.id, source, true);
        onSolved?.(task.id);
        setNote('Задание засчитано — работа сохранена для учителя.');
      }
    } catch {
      setResult({ ok: false, error: 'Не удалось запустить код' });
    } finally { setBusy(false); }
  };

  const submit = async () => {
    setBusy(true);
    try {
      await saveWork(session, code, task.id, source, passed);
      setNote(passed ? 'Работа сдана учителю.' : 'Черновик сохранён. Запусти и проверь программу, чтобы засчитать задание.');
    } finally { setBusy(false); }
  };

  const exportFn = async () => {
    const lines = (result?.output || '')
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l) => (l.startsWith('/') ? l.slice(1) : l));
    if (!lines.length) { setNote('Сначала запусти программу — она должна напечатать команды setblock.'); return; }
    try {
      const r = await window.kotickEdu?.saveMcfunction(lines.join('\n') + '\n', task.title);
      if (r?.ok) setNote(`Функция сохранена: ${r.path}. Положи её в датапак: data/kotick/functions/build.mcfunction`);
    } catch { setNote('Не удалось сохранить файл'); }
  };

  const compileErrors = result && !result.ok ? result.compile || result.error || 'Не удалось скомпилировать' : '';
  const outText = result?.ok ? result.output || '' : '';
  const errText = result?.ok ? result.error || '' : '';

  return (
    <div className="max-w-6xl mx-auto p-8">
      <button onClick={onClose} className="mb-4 inline-flex items-center gap-2 text-purple-300 hover:text-purple-100"><ArrowLeft size={16} /> к заданиям</button>

      <div className="flex flex-wrap items-start gap-4 mb-4">
        <div className="flex-1 min-w-[260px]">
          <h1 className="text-2xl font-extrabold text-purple-50">{task.title}</h1>
          <p className="text-sm text-purple-300 mt-1">{task.desc}</p>
          <div className="flex flex-wrap items-center gap-2 mt-2 text-xs">
            {task.pack && <span className="px-2 py-0.5 rounded-lg bg-fuchsia-500/15 border border-fuchsia-500/30 text-fuchsia-200 font-bold">{task.pack}</span>}
            {task.dueAt ? <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border font-bold ${task.dueAt < Date.now() ? 'text-red-300 border-red-500/40 bg-red-500/10' : 'text-amber-200 border-amber-400/40 bg-amber-400/10'}`}><Clock size={12} /> до {fmtDue(task.dueAt)}</span> : null}
            <span className="px-2 py-0.5 rounded-lg bg-purple-500/15 border border-purple-500/30 text-purple-200 font-bold">+{task.points ?? 10} баллов</span>
            {task.hint && (
              <button onClick={() => setShowHint((v) => !v)} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border border-amber-400/40 bg-amber-400/10 text-amber-200 font-bold hover:bg-amber-400/20">
                <Lightbulb size={12} /> {showHint ? 'Скрыть подсказку' : 'Подсказка'}
              </button>
            )}
          </div>
          {showHint && task.hint && (
            <div className="mt-2 text-sm rounded-xl border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-amber-100">💡 {task.hint}</div>
          )}
        </div>
        <div className={`px-3 py-2 rounded-xl text-sm font-bold border ${passed ? 'text-green-300 border-green-500/40 bg-green-500/10' : 'text-purple-300 border-line bg-night3'}`}>
          {passed ? 'Засчитано' : 'Не сдано'}
        </div>
      </div>

      {java && !java.ok && (
        <div className="mb-4 rounded-2xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-amber-200 text-sm flex items-start gap-2">
          <MonitorDown size={18} className="mt-0.5 shrink-0" />
          <div className="flex-1">
            JDK не найден — при первом запуске скачаю <b>Java 21</b> автоматически (около 196 МБ). Можно скачать заранее:
            <button onClick={() => void prepareJava()} className="ml-2 px-3 py-1 rounded-lg bg-amber-400/20 border border-amber-400/40 font-bold hover:bg-amber-400/30">
              Скачать Java
            </button>
          </div>
        </div>
      )}

      <div className="grid lg:grid-cols-2 gap-4">
        <div className="rounded-3xl border border-line bg-panel/70 overflow-hidden">
          <div className="px-4 py-2 text-xs font-bold text-purple-300 bg-night3 border-b border-line flex justify-between">
            <span>Main.java</span>
            {java?.ok && <span className="text-purple-400">JDK {java.version || ''}</span>}
          </div>
          <textarea
            value={source}
            onChange={(e) => setSource(e.target.value)}
            spellCheck={false}
            onKeyDown={(e) => {
              if (e.key === 'Tab') {
                e.preventDefault();
                const el = e.currentTarget;
                const s = el.selectionStart;
                setSource(source.slice(0, s) + '    ' + source.slice(el.selectionEnd));
                requestAnimationFrame(() => { el.selectionStart = el.selectionEnd = s + 4; });
              }
              if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); void run(); }
            }}
            className="code-area w-full h-[420px] p-4 bg-night3/60 text-purple-50 outline-none resize-none"
          />
          <div className="flex flex-wrap gap-2 p-3 border-t border-line bg-night3/40">
            <button onClick={() => void run()} disabled={busy} className="px-4 py-2 rounded-xl bg-gradient-to-r from-purple-600 to-fuchsia-500 text-white font-extrabold inline-flex items-center gap-2 disabled:opacity-60">
              <Play size={16} /> Запустить
            </button>
            <button onClick={() => void submit()} disabled={busy} className="px-4 py-2 rounded-xl bg-night3 border border-line text-purple-100 font-bold inline-flex items-center gap-2">
              <Save size={16} /> Сохранить / сдать
            </button>
            {task.kind === 'build' && (
              <button onClick={() => void exportFn()} className="px-4 py-2 rounded-xl bg-night3 border border-line text-purple-100 font-bold inline-flex items-center gap-2">
                <Download size={16} /> .mcfunction
              </button>
            )}
            <span className="ml-auto self-center text-xs text-purple-400">Ctrl+Enter — запуск</span>
          </div>
        </div>

        <div className="space-y-4">
          <div className="rounded-3xl border border-line bg-panel/70 p-4 min-h-[180px]">
            <div className="text-xs font-bold text-purple-300 mb-2">Результат</div>
            {javaProg && (
              <div className="mb-3">
                <div className="text-sm text-purple-200 mb-1">{javaProg.stage} · {Math.round(javaProg.percent)}%</div>
                <div className="h-2 rounded-full bg-night3 overflow-hidden">
                  <div className="h-full bg-gradient-to-r from-purple-500 to-fuchsia-400" style={{ width: javaProg.percent + "%" }} />
                </div>
              </div>
            )}
            {!result ? (
              <div className="text-sm text-purple-400">Нажми «Запустить» — сюда попадёт вывод программы и ошибки компиляции.</div>
            ) : result.ok ? (
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-sm font-bold text-green-300"><CheckCircle2 size={16} /> программа выполнилась</div>
                {outText && <pre className="code-area whitespace-pre-wrap text-green-100 bg-black/30 rounded-xl p-3 max-h-48 overflow-auto">{outText}</pre>}
                {errText && <pre className="code-area whitespace-pre-wrap text-red-200 bg-red-900/20 rounded-xl p-3 max-h-40 overflow-auto">{errText}</pre>}
                {result.timedOut && <div className="text-amber-300 text-sm">Программа работала слишком долго и была остановлена (15 секунд).</div>}
              </div>
            ) : (
              <div>
                <div className="flex items-center gap-2 text-sm font-bold text-red-300 mb-2"><XCircle size={16} /> не удалось выполнить</div>
                <pre className="code-area whitespace-pre-wrap text-red-200 bg-red-900/20 rounded-xl p-3 max-h-64 overflow-auto">{compileErrors}</pre>
              </div>
            )}
            {note && <div className="mt-3 text-sm font-semibold text-fuchsia-200">{note}</div>}
          </div>

          {task.kind === 'build' && blocks.length > 0 && <WorldPreview blocks={blocks} />}
        </div>
      </div>
    </div>
  );
}
