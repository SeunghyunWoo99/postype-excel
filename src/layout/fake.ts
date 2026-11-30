/** 위장용 가짜 값. 같은 글은 같은 날 언제 열어도 같은 값이 나오게 시드를 쓴다. */

export type Random = () => number;

export function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function mulberry32(seed: number): Random {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function pick<T>(rnd: Random, items: readonly T[]): T {
  return items[Math.floor(rnd() * items.length)]!;
}

export function weighted<T>(rnd: Random, entries: ReadonlyArray<readonly [T, number]>): T {
  const total = entries.reduce((s, [, w]) => s + w, 0);
  let r = rnd() * total;
  for (const [value, w] of entries) {
    r -= w;
    if (r < 0) return value;
  }
  return entries[entries.length - 1]![0];
}

export function intBetween(rnd: Random, min: number, max: number): number {
  return min + Math.floor(rnd() * (max - min + 1));
}

const pad = (n: number) => String(n).padStart(2, '0');

export function formatDate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

const isWeekend = (d: Date) => d.getDay() === 0 || d.getDay() === 6;

/** 주말을 건너뛰며 n 영업일 이동. n은 음수 가능 */
export function addBusinessDays(d: Date, n: number): Date {
  const out = startOfDay(d);
  const step = n < 0 ? -1 : 1;
  let left = Math.abs(n);
  while (isWeekend(out)) out.setDate(out.getDate() - 1);
  while (left > 0) {
    out.setDate(out.getDate() + step);
    if (!isWeekend(out)) left--;
  }
  return out;
}

/** 그 달의 몇째 주. 1~7일이 1주, 29~31일이 5주 */
export function weekOfMonth(d: Date): number {
  return Math.ceil(d.getDate() / 7);
}

export function defaultFileName(now: Date): string {
  return `주간업무_정리_${now.getMonth() + 1}월${weekOfMonth(now)}주.xlsx`;
}

/** 오늘 날짜와 글 번호로 시드를 만든다 */
export function seedFor(id: string, now: Date): number {
  return hashString(`${id}:${formatDate(now)}`);
}

/**
 * 시트 탭 이름. 엑셀 시트 이름에 못 쓰는 글자는 뺀다.
 * "14화. 새벽 네 시" → "14화", "EP.3 시작" → "EP3"
 */
export function sheetLabel(title: string): string {
  const t = title.replace(/[:\\/?*[\]]/g, ' ').trim();
  const episode = /(\d+)\s*화/.exec(t);
  if (episode) return `${episode[1]}화`;
  const ep = /\bep\.?\s*(\d+)/i.exec(t);
  if (ep) return `EP${ep[1]}`;
  const hash = /#\s*(\d+)/.exec(t);
  if (hash) return `#${hash[1]}`;
  const chars = Array.from(t);
  if (chars.length === 0) return 'Sheet1';
  return chars.length > 10 ? `${chars.slice(0, 10).join('')}…` : t;
}
