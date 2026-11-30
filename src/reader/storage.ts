/**
 * 설정과 읽던 위치. 포스타입 출처의 localStorage에 저장한다.
 * 사생활 보호 모드나 저장소 차단 환경에서는 조용히 기본값을 쓴다.
 */

export type ViewMode = 'table' | 'flow';
export type ThemePref = 'system' | 'light' | 'dark';

export interface Settings {
  mode: ViewMode;
  theme: ThemePref;
  /** 퍼센트 */
  zoom: number;
}

export const DEFAULT_SETTINGS: Settings = { mode: 'table', theme: 'system', zoom: 100 };
export const ZOOM_STEPS = [70, 80, 90, 100, 110, 125, 150, 175, 200];

const SETTINGS_KEY = 'pxl:settings';
const POSITIONS_KEY = 'pxl:positions';
const MAX_POSITIONS = 300;

function read<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // 저장 못 해도 읽기는 계속된다
  }
}

export function loadSettings(): Settings {
  const s = read<Partial<Settings>>(SETTINGS_KEY) ?? {};
  return {
    mode: s.mode === 'flow' ? 'flow' : 'table',
    theme: s.theme === 'light' || s.theme === 'dark' ? s.theme : 'system',
    zoom: typeof s.zoom === 'number' && ZOOM_STEPS.includes(s.zoom) ? s.zoom : 100,
  };
}

export function saveSettings(s: Settings): void {
  write(SETTINGS_KEY, s);
}

export function stepZoom(current: number, dir: 1 | -1): number {
  const i = ZOOM_STEPS.indexOf(current);
  const base = i < 0 ? ZOOM_STEPS.indexOf(100) : i;
  return ZOOM_STEPS[Math.max(0, Math.min(ZOOM_STEPS.length - 1, base + dir))]!;
}

/** 화면 맨 위에 보이던 본문 블록 번호. 모드가 바뀌어도 같은 곳을 가리킨다 */
export interface ReadingPosition {
  block: number;
  t: number;
}

type PositionMap = Record<string, ReadingPosition>;

export function loadPosition(postId: string): ReadingPosition | null {
  const p = read<PositionMap>(POSITIONS_KEY)?.[postId];
  return p && typeof p.block === 'number' ? p : null;
}

export function savePosition(postId: string, block: number): void {
  const map = read<PositionMap>(POSITIONS_KEY) ?? {};
  map[postId] = { block, t: Date.now() };
  const ids = Object.keys(map);
  if (ids.length > MAX_POSITIONS) {
    ids.sort((a, b) => map[a]!.t - map[b]!.t);
    for (const id of ids.slice(0, ids.length - MAX_POSITIONS)) delete map[id];
  }
  write(POSITIONS_KEY, map);
}
