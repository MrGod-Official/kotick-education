import { contextBridge, ipcRenderer } from 'electron';

const api = {
  server: () => ipcRenderer.invoke('edu:server') as Promise<string>,
  java: () => ipcRenderer.invoke('edu:java') as Promise<{ ok: boolean; home?: string; version?: number }>,
  ensureJava: () => ipcRenderer.invoke('edu:ensureJava') as Promise<{ ok: boolean; version?: number; home?: string; downloaded?: boolean; error?: string }>,
  onJavaProgress: (cb: (p: { percent: number; stage: string }) => void) => {
    const h = (_e: unknown, d: { percent: number; stage: string }) => cb(d);
    ipcRenderer.on('edu:java-progress', h);
    return () => { ipcRenderer.removeListener('edu:java-progress', h); };
  },
  run: (source: string, stdin?: string) =>
    ipcRenderer.invoke('edu:run', { source, stdin }) as Promise<{
      ok: boolean;
      output?: string;
      error?: string;
      compile?: string;
      exit?: number | null;
      timedOut?: boolean;
    }>,
  saveMcfunction: (text: string, name?: string) =>
    ipcRenderer.invoke('edu:saveMcfunction', { text, name }) as Promise<{ ok: boolean; path?: string }>,
};

contextBridge.exposeInMainWorld('kotickEdu', api);

export type KotickEduApi = typeof api;
