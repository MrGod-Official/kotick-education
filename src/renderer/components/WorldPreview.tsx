// Мини-превью постройки: собирает setblock-команды в площадку 16×16
export interface Block { x: number; y: number; z: number; block: string }

const COLORS: Record<string, string> = {
  stone: '#8b8b8b',
  cobblestone: '#6e6e6e',
  dirt: '#8b5a2b',
  grass_block: '#5aa02c',
  oak_planks: '#b98a4b',
  oak_log: '#6b4a25',
  sand: '#dcc48a',
  glass: '#a8e0f0',
  water: '#3b7fd4',
  gold_block: '#f2c94c',
  diamond_block: '#4fe0d0',
  red_wool: '#c0392b',
  blue_wool: '#2f6fd0',
  brick: '#a34b3c',
  glowstone: '#f5d76e',
  obsidian: '#2b1b4a',
};

export const colorOf = (block: string) => {
  const name = block.replace(/^minecraft:/, '').replace(/\[.*]$/, '');
  return COLORS[name] ?? '#a855f7';
};

// «setblock 8 0 8 minecraft:stone» → {x:8, y:0, z:8, block}
export function parseCommands(output: string): { blocks: Block[]; bad: string[] } {
  const blocks: Block[] = [];
  const bad: string[] = [];
  for (const raw of output.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const m = /^\/?setblock\s+(-?\d+)\s+(-?\d+)\s+(-?\d+)\s+([a-z0-9_:./]+)$/i.exec(line);
    if (!m) { bad.push(line.slice(0, 80)); continue; }
    blocks.push({ x: Number(m[1]), y: Number(m[2]), z: Number(m[3]), block: m[4].toLowerCase() });
  }
  return { blocks, bad };
}

export default function WorldPreview({ blocks }: { blocks: Block[] }) {
  const SIZE = 16;
  const top = new Map<string, Block>();
  for (const b of blocks) {
    if (b.x < 0 || b.z < 0 || b.x >= SIZE || b.z >= SIZE) continue;
    const key = `${b.x}:${b.z}`;
    const cur = top.get(key);
    if (!cur || b.y > cur.y) top.set(key, b);
  }

  return (
    <div className="rounded-2xl border border-line bg-night3/70 p-3">
      <div className="text-xs text-purple-300 mb-2">Превью площадки (вид сверху, 16×16)</div>
      <div className="grid gap-[2px]" style={{ gridTemplateColumns: `repeat(${SIZE}, minmax(0, 1fr))` }}>
        {Array.from({ length: SIZE * SIZE }, (_, i) => {
          const x = i % SIZE;
          const z = Math.floor(i / SIZE);
          const b = top.get(`${x}:${z}`);
          return (
            <div
              key={i}
              title={b ? `x${b.x} y${b.y} z${b.z} · ${b.block}` : 'пусто'}
              style={{ background: b ? colorOf(b.block) : 'rgba(255,255,255,0.04)', height: 18 }}
              className="rounded-[3px]"
            />
          );
        })}
      </div>
      <div className="mt-2 text-xs text-purple-300">Блоков: {blocks.length}</div>
    </div>
  );
}
