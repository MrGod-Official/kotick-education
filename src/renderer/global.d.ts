export {};

declare global {
  interface Window {
    kotickEdu?: {
      server: () => Promise<string>;
      java: () => Promise<{ ok: boolean; home?: string; version?: number }>;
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
