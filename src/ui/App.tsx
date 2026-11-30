import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { buildBossSheet } from '../layout/boss';
import { buildFlowSheet, type Measure } from '../layout/flow';
import { sheetLabel } from '../layout/fake';
import { DEFAULT_COL_WIDTH, ROW_HEADER_WIDTH, cellAddress, type SheetModel } from '../layout/sheet';
import { buildTableSheet, contentWidthFor } from '../layout/table';
import type { Post, PostRef } from '../parser/types';
import { loadPosition, savePosition, stepZoom, type Settings, type ThemePref, type ViewMode } from '../reader/storage';
import type { Store } from '../reader/store';
import { FormulaBar } from './FormulaBar';
import { Grid, type GridApi, type Selection } from './Grid';
import { Ribbon, type RibbonTab } from './Ribbon';
import { SheetTabs, type SheetTab } from './SheetTabs';
import { StatusBar } from './StatusBar';
import { TitleBar } from './TitleBar';
import { useStore } from './useStore';

export interface ViewerState {
  status: 'loading' | 'ready' | 'error';
  post: Post | null;
  error?: string;
  boss: boolean;
  settings: Settings;
  systemDark: boolean;
  fileName: string;
}

export interface ViewerActions {
  navigate(ref: PostRef): void;
  exit(): void;
  toggleBoss(): void;
  updateSettings(patch: Partial<Settings>): void;
}

export type KeyHandler = (e: KeyboardEvent) => boolean;

interface Props {
  store: Store<ViewerState>;
  actions: ViewerActions;
  keyRef: { current: KeyHandler | null };
}

export const CELL_FONT = '11pt "Malgun Gothic", "맑은 고딕", "Apple SD Gothic Neo", "Noto Sans KR", "NanumGothic", sans-serif';
const FLOW_MAX_WIDTH = 760;

export function resolveTheme(pref: ThemePref, systemDark: boolean): 'light' | 'dark' {
  return pref === 'system' ? (systemDark ? 'dark' : 'light') : pref;
}

function createMeasure(): Measure {
  const ctx = document.createElement('canvas').getContext('2d');
  if (!ctx) return (s) => Array.from(s).length * 15;
  ctx.font = CELL_FONT;
  return (s) => ctx.measureText(s).width;
}

/** block 이상인 본문 블록을 보여주는 첫 행 */
function rowForBlock(model: SheetModel, block: number): number {
  const i = model.rows.findIndex((r) => r.blockIndex >= block);
  return i < 0 ? Math.max(0, model.rows.length - 1) : i;
}

/** row부터 아래로 처음 나오는 본문 블록 번호 */
function blockAtOrAfter(model: SheetModel, row: number): number {
  for (let i = Math.max(0, row); i < model.rows.length; i++) {
    const b = model.rows[i]!.blockIndex;
    if (b >= 0) return b;
  }
  return -1;
}

function messageSheet(message: string | null): SheetModel {
  const rows: SheetModel['rows'] = [{ key: 'e0', blockIndex: -1, cells: [] }];
  if (message) rows.push({ key: 'm', blockIndex: -1, source: message, cells: [undefined, { text: message, tone: 'notice', overflow: true }] });
  return { kind: 'flow', columns: [{ width: DEFAULT_COL_WIDTH }, { width: DEFAULT_COL_WIDTH }], rows, frozenRows: 0, textCol: 1, initial: { row: 0, col: 0 } };
}

export function App({ store, actions, keyRef }: Props) {
  const state = useStore(store);
  const { post, boss, settings } = state;
  const theme = resolveTheme(settings.theme, state.systemDark);
  const zoom = settings.zoom / 100;

  const [tab, setTab] = useState<RibbonTab>('home');
  const [gridWidth, setGridWidth] = useState(0);
  const measure = useMemo(createMeasure, []);
  const now = useMemo(() => new Date(), [post?.id]);

  const model = useMemo<SheetModel>(() => {
    if (boss) return buildBossSheet(now);
    if (!post) return messageSheet(state.status === 'error' ? `※ 본문을 불러오지 못했습니다. ${state.error ?? ''} Alt+X로 원래 화면을 확인하세요.` : null);
    const avail = (gridWidth || 1200) / zoom - ROW_HEADER_WIDTH;
    if (settings.mode === 'flow') {
      const width = Math.max(200, Math.min(FLOW_MAX_WIDTH, avail - 2 * DEFAULT_COL_WIDTH));
      return buildFlowSheet(post, measure, width);
    }
    return buildTableSheet(post, now, contentWidthFor(avail));
  }, [boss, post, state.status, state.error, settings.mode, gridWidth, zoom, measure, now]);

  const [sel, setSel] = useState<Selection>(model.initial);
  const gridApi = useRef<GridApi | null>(null);
  /** 모드를 바꾸거나 보스키에서 돌아올 때 같은 곳을 보여주기 위한 기준 */
  const anchor = useRef({ block: -1, selBlock: -1, selCol: -1, selRow: 0 });
  const restoredFor = useRef<string | null>(null);
  const bossReturn = useRef<{ scrollTop: number } | null>(null);
  const prevKind = useRef(model.kind);

  // 모델이 바뀌면 선택과 스크롤 위치를 다시 잡는다
  useLayoutEffect(() => {
    const api = gridApi.current;
    const wasBoss = prevKind.current === 'boss';
    prevKind.current = model.kind;
    if (model.kind === 'boss') {
      setSel(model.initial);
      api?.scrollTop(0);
      return;
    }
    if (!post) {
      setSel(model.initial);
      return;
    }
    if (restoredFor.current !== post.id) {
      restoredFor.current = post.id;
      const saved = loadPosition(post.id);
      if (saved && saved.block > 0) {
        const row = rowForBlock(model, saved.block);
        anchor.current = { block: saved.block, selBlock: saved.block, selCol: model.textCol, selRow: row };
        setSel({ row, col: model.textCol });
        api?.scrollToRow(row, 'top');
      } else {
        anchor.current = { block: -1, selBlock: -1, selCol: model.initial.col, selRow: model.initial.row };
        setSel(model.initial);
        api?.scrollTop(0);
      }
      return;
    }
    const a = anchor.current;
    const selRow = a.selBlock >= 0 ? rowForBlock(model, a.selBlock) : Math.min(a.selRow, model.rows.length - 1);
    setSel({ row: selRow, col: a.selCol >= 0 && a.selCol < model.columns.length ? a.selCol : model.textCol });
    if (wasBoss && bossReturn.current) {
      api?.scrollTop(bossReturn.current.scrollTop);
      bossReturn.current = null;
    } else if (a.block >= 0) api?.scrollToRow(rowForBlock(model, a.block), 'top');
    else api?.scrollTop(0);
  }, [model]);

  const select = (next: Selection) => {
    setSel(next);
    if (model.kind !== 'boss') {
      anchor.current.selBlock = model.rows[next.row]?.blockIndex ?? -1;
      anchor.current.selCol = next.col;
      anchor.current.selRow = next.row;
    }
  };

  const onScrollIdle = (topRow: number) => {
    if (model.kind === 'boss' || !post) return;
    const block = blockAtOrAfter(model, topRow);
    anchor.current.block = block;
    savePosition(post.id, Math.max(0, block));
  };

  // 다른 글로 넘어가기 직전에 위치를 저장한다
  const navigate = (ref: PostRef | undefined) => {
    if (!ref || boss) return;
    if (post && gridApi.current) savePosition(post.id, Math.max(0, blockAtOrAfter(model, gridApi.current.topRow())));
    actions.navigate(ref);
  };

  const setMode = (mode: ViewMode) => {
    if (boss) actions.toggleBoss();
    if (mode !== settings.mode) actions.updateSettings({ mode });
  };
  const zoomBy = (dir: 1 | -1 | 0) => actions.updateSettings({ zoom: dir === 0 ? 100 : stepZoom(settings.zoom, dir) });
  const toggleBoss = () => {
    if (!boss) bossReturn.current = { scrollTop: gridApi.current?.getScrollTop() ?? 0 };
    actions.toggleBoss();
  };

  const move = (dr: number, dc: number) => {
    const api = gridApi.current;
    if (!api) return;
    const row = Math.max(0, Math.min(api.totalRows() - 1, sel.row + dr));
    const col = Math.max(0, Math.min(api.totalCols() - 1, sel.col + dc));
    select({ row, col });
    requestAnimationFrame(() => {
      if (dr) api.scrollToRow(row, 'nearest');
      if (dc) api.revealCol(col);
    });
  };

  const page = (dir: 1 | -1) => {
    const api = gridApi.current;
    if (!api) return;
    const [top, bottom] = api.visibleRange();
    const delta = Math.max(1, bottom - top);
    const row = Math.max(model.frozenRows, Math.min(api.totalRows() - 1, sel.row + dir * delta));
    select({ row, col: sel.col });
    const newTop = Math.max(model.frozenRows, top + dir * delta);
    requestAnimationFrame(() => api.scrollToRow(newTop, 'top'));
  };

  const lastContentRow = () => Math.max(0, model.rows.length - 1);

  const handleKey: KeyHandler = (e) => {
    const alt = e.altKey && !e.ctrlKey && !e.metaKey;
    const plain = !e.altKey && !e.ctrlKey && !e.metaKey;
    if (e.code === 'Escape' && plain) {
      toggleBoss();
      return true;
    }
    if (alt) {
      switch (e.code) {
        case 'KeyM':
          setMode(settings.mode === 'table' ? 'flow' : 'table');
          return true;
        case 'KeyT':
          actions.updateSettings({ theme: theme === 'dark' ? 'light' : 'dark' });
          return true;
        case 'PageDown':
        case 'KeyN':
          navigate(post?.next);
          return true;
        case 'PageUp':
        case 'KeyP':
          navigate(post?.prev);
          return true;
        case 'Equal':
        case 'NumpadAdd':
          zoomBy(1);
          return true;
        case 'Minus':
        case 'NumpadSubtract':
          zoomBy(-1);
          return true;
        case 'Digit0':
        case 'Numpad0':
          zoomBy(0);
          return true;
      }
      return false;
    }
    if (e.altKey || e.metaKey) return false;
    const ctrl = e.ctrlKey;
    switch (e.key) {
      case 'ArrowDown':
        if (ctrl) {
          select({ row: lastContentRow(), col: sel.col });
          requestAnimationFrame(() => gridApi.current?.scrollToRow(lastContentRow(), 'nearest'));
        } else move(1, 0);
        return true;
      case 'ArrowUp':
        if (ctrl) {
          select({ row: 0, col: sel.col });
          gridApi.current?.scrollTop(0);
        } else move(-1, 0);
        return true;
      case 'ArrowRight':
        move(0, 1);
        return true;
      case 'ArrowLeft':
        move(0, -1);
        return true;
      case 'Enter':
        move(e.shiftKey ? -1 : 1, 0);
        return true;
      case 'Tab':
        move(0, e.shiftKey ? -1 : 1);
        return true;
      case 'PageDown':
        page(1);
        return true;
      case 'PageUp':
        page(-1);
        return true;
      case ' ':
        if (ctrl) return false;
        page(e.shiftKey ? -1 : 1);
        return true;
      case 'Home':
        if (ctrl) {
          select({ row: model.frozenRows, col: 0 });
          gridApi.current?.scrollTop(0);
        } else move(0, -sel.col);
        return true;
      case 'End':
        if (ctrl) {
          select({ row: lastContentRow(), col: model.columns.length - 1 });
          requestAnimationFrame(() => gridApi.current?.scrollToRow(lastContentRow(), 'nearest'));
          return true;
        }
        return false;
    }
    return false;
  };
  keyRef.current = handleKey;
  useEffect(() => () => void (keyRef.current = null), []);

  const row = model.rows[sel.row];
  const cell = row?.cells[sel.col];
  const formula = cell ? (cell.formula ?? (cell.wrap || cell.overflow ? (row?.source ?? cell.text) : cell.text)) : '';

  const tabs: SheetTab[] = boss
    ? [{ label: '요약' }, { label: '정산', active: true }, { label: '참고' }]
    : post
      ? [
          ...(post.prev ? [{ label: sheetLabel(post.prev.title), title: post.prev.title, onClick: () => navigate(post.prev) }] : []),
          { label: sheetLabel(post.title), title: post.title, active: true },
          ...(post.next ? [{ label: sheetLabel(post.next.title), title: post.next.title, onClick: () => navigate(post.next) }] : []),
        ]
      : [{ label: 'Sheet1', active: true }];

  return (
    <div class="app" data-theme={theme} data-mode={boss ? 'boss' : settings.mode}>
      <TitleBar fileName={state.fileName} />
      <Ribbon
        tab={tab}
        onTab={setTab}
        settings={settings}
        boss={boss}
        onMode={setMode}
        onTheme={(t) => actions.updateSettings({ theme: t })}
        onZoom={zoomBy}
        onExit={actions.exit}
        onBoss={toggleBoss}
      />
      <FormulaBar address={cellAddress(sel.row, sel.col)} value={formula} />
      <Grid
        model={model}
        sel={sel}
        zoom={zoom}
        apiRef={gridApi}
        onSelect={select}
        onSize={(w) => setGridWidth((prev) => (Math.abs(prev - w) < 1 ? prev : w))}
        onScrollIdle={onScrollIdle}
      />
      <SheetTabs
        tabs={tabs}
        onPrev={!boss && post?.prev ? () => navigate(post.prev) : undefined}
        onNext={!boss && post?.next ? () => navigate(post.next) : undefined}
      />
      <StatusBar status={state.status === 'loading' ? '계산 중...' : '준비'} zoom={settings.zoom} onZoom={zoomBy} />
    </div>
  );
}
