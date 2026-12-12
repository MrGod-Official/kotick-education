export {};

declare global {
  interface Window {
    kotickEdu?: {
      server: () => Promise<string>;
      java: () => Promise<{ ok: boolean; home?: string; version?: number }>;
      ensureJava: () => Promise<{ ok: boolean; version?: number; home?: string; downloaded?: boolean; error?: string }>;
      onJavaProgress: (cb: (p: { percent: number; stage: string }) => void) => () => void;
      run: (source: string, stdin?: string) => Promise<{
        ok: boolean;
        output?: string;
        error?: string;
        compile?: string;
        exit?: number | null;
        timedOut?: boolean;
      }>;
      saveMcfunction: (text: string, name?: string) => Promise<{ ok: boolean; path?: string }>;
    };
  }
}
