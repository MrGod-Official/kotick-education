import { useEffect, useState } from 'react';
import { LogOut, Server, Cat } from 'lucide-react';
import { initServer, loadSession, ping, saveSession, serverUrl, type Session } from './api';
import Auth from './pages/Auth';
import Classes from './pages/Classes';
import Classroom from './pages/Classroom';

type View = { page: 'classes' } | { page: 'class'; code: string };

export default function App() {
  const [session, setSession] = useState<Session | null>(() => loadSession());
  const [view, setView] = useState<View>({ page: 'classes' });
  const [ready, setReady] = useState(false);
  const [serverUp, setServerUp] = useState<boolean | null>(null);

  useEffect(() => {
    void initServer().finally(() => setReady(true));
  }, []);

  // Держим сервер прогретым: бесплатный хостинг засыпает, и первый запрос ждёт до 30 секунд
  useEffect(() => {
    let stop = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const check = async () => {
      const ok = await ping();
      if (stop) return;
      setServerUp(ok);
      if (!ok) timer = setTimeout(() => void check(), 4000);
    };
    void check();
    return () => { stop = true; if (timer) clearTimeout(timer); };
  }, []);

  const logout = () => {
    saveSession(null);
    setSession(null);
    setView({ page: 'classes' });
  };

  return (
    <div className="h-full flex flex-col">
      <header className="flex items-center gap-4 px-6 py-3 border-b border-line bg-night/70 backdrop-blur">
        <div className="flex items-center gap-3">
          <div className="grid place-items-center w-10 h-10 rounded-2xl bg-gradient-to-br from-purple-600 to-fuchsia-500 shadow-[0_0_18px_rgba(168,85,247,0.5)]">
            <Cat size={22} />
          </div>
          <div>
            <div className="font-extrabold text-purple-50 leading-tight">Kotick Launcher Education</div>
            <div className="text-xs text-purple-300">Классы и программирование Minecraft на Java · Создатель: God 3D</div>
          </div>
        </div>
        <div className="ml-auto flex items-center gap-3 text-sm">
          <span
            className="hidden md:inline-flex items-center gap-1.5 text-purple-300"
            title={serverUrl() + (serverUp === false ? ' · бесплатный хостинг просыпается до 30 секунд' : '')}
          >
            <Server size={14} />
            <span className={`w-2 h-2 rounded-full ${serverUp === true ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]' : serverUp === false ? 'bg-amber-400 animate-pulse' : 'bg-purple-400'}`} />
            {serverUp === true ? 'сервер на связи' : serverUp === false ? 'сервер просыпается…' : 'подключаюсь…'}
          </span>
          {session && (
            <>
              <span className="font-bold text-purple-100">{session.name}</span>
              <span className="text-xs px-2 py-1 rounded-lg bg-purple-500/20 text-purple-200">{session.role === 'teacher' ? 'учитель' : 'ученик'}</span>
              <button onClick={logout} className="p-2 rounded-xl hover:bg-purple-500/20 text-purple-200" title="Выйти">
                <LogOut size={18} />
              </button>
            </>
          )}
        </div>
      </header>

      <main className="flex-1 min-h-0 overflow-y-auto">
        {!ready ? (
          <div className="h-full grid place-items-center text-purple-300">Подключаюсь к серверу…</div>
        ) : !session ? (
          <Auth onLogin={(s) => { saveSession(s); setSession(s); }} />
        ) : view.page === 'classes' ? (
          <Classes session={session} onOpen={(code) => setView({ page: 'class', code })} />
        ) : (
          <Classroom session={session} code={view.code} onBack={() => setView({ page: 'classes' })} />
        )}
      </main>
    </div>
  );
}
