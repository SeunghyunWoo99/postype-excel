import { Component } from 'preact';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { COL_HEADER_HEIGHT, DEFAULT_COL_WIDTH, ROW_HEADER_WIDTH, columnName, type Column, type SheetModel, type SheetRow } from '../layout/sheet';

export interface Selection {
  row: number;
  col: number;
}

export interface GridApi {
  totalRows(): number;
  totalCols(): number;
  /** 머리글 바로 아래에 보이는 첫 행 */
  topRow(): number;
  /** 온전히 보이는 행 범위 */
  visibleRange(): [number, number];
  scrollToRow(row: number, align: 'top' | 'nearest'): void;
  revealCol(col: number): void;
  scrollTop(y: number): void;
  getScrollTop(): number;
}

interface Props {
  model: SheetModel;
  sel: Selection;
  zoom: number;
  apiRef: { current: GridApi | null };
  onSelect: (sel: Selection) => void;
  onSize: (width: number, height: number) => void;
  onScrollIdle: (topRow: number) => void;
}

/** 내용이 끝난 뒤에도 엑셀처럼 빈 행을 더 보여준다 */
const EXTRA_ROWS = 40;
const MIN_FILL_COLS = 3;

export function Grid({ model, sel, zoom, apiRef, onSelect, onSize, onScrollIdle }: Props) {
  const scroller = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const idle = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const columns = model.columns;
  const modelWidth = columns.reduce((s, c) => s + c.width, 0);
  const fillCount = Math.max(MIN_FILL_COLS, Math.ceil((size.w / zoom - ROW_HEADER_WIDTH - modelWidth) / DEFAULT_COL_WIDTH) + 1);
  const fillWidth = fillCount * DEFAULT_COL_WIDTH;
  const visibleRows = Math.ceil(size.h / zoom / 22) + 2;
  const totalRows = Math.max(model.rows.length + EXTRA_ROWS, visibleRows);
  const totalCols = columns.length + fillCount;

  useLayoutEffect(() => {
    const el = scroller.current!;
    const measure = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      setSize((s) => (s.w === w && s.h === h ? s : { w, h }));
      onSize(w, h);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // 화면 좌표 계산. zoom이 걸린 요소도 getBoundingClientRect는 실제 픽셀을 준다
  const rowEl = (r: number) => scroller.current?.querySelector<HTMLElement>(`[data-r="${r}"]`) ?? null;
  const headerBottom = () => {
    const el = scroller.current!;
    let bottom = el.getBoundingClientRect().top + el.clientTop + COL_HEADER_HEIGHT * zoom;
    for (let r = 0; r < model.frozenRows; r++) bottom += rowEl(r)?.getBoundingClientRect().height ?? 0;
    return bottom;
  };
  const viewBottom = () => {
    const el = scroller.current!;
    return el.getBoundingClientRect().top + el.clientTop + el.clientHeight;
  };
  const rowsInOrder = () => Array.from(scroller.current?.querySelectorAll<HTMLElement>('[data-r]') ?? []);

  apiRef.current = {
    totalRows: () => totalRows,
    totalCols: () => totalCols,
    topRow() {
      const top = headerBottom();
      const rows = rowsInOrder();
      let lo = model.frozenRows;
      let hi = rows.length - 1;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (rows[mid]!.getBoundingClientRect().bottom > top + 1) hi = mid;
        else lo = mid + 1;
      }
      return lo;
    },
    visibleRange() {
      const first = this.topRow();
      const bottom = viewBottom();
      const rows = rowsInOrder();
      let last = first;
      while (last + 1 < rows.length && rows[last + 1]!.getBoundingClientRect().bottom <= bottom + 1) last++;
      return [first, last];
    },
    scrollToRow(r, align) {
      const el = scroller.current;
      const target = rowEl(r);
      if (!el || !target) return;
      if (r < model.frozenRows) return;
      const rect = target.getBoundingClientRect();
      const top = headerBottom();
      if (align === 'top' || rect.top < top) el.scrollTop += rect.top - top;
      else if (rect.bottom > viewBottom()) el.scrollTop += Math.min(rect.bottom - viewBottom(), rect.top - top);
    },
    revealCol(c) {
      const el = scroller.current;
      if (!el) return;
      let x = ROW_HEADER_WIDTH;
      for (let i = 0; i < c; i++) x += columns[i]?.width ?? DEFAULT_COL_WIDTH;
      const w = columns[c]?.width ?? DEFAULT_COL_WIDTH;
      const left = (x - ROW_HEADER_WIDTH) * zoom;
      const right = (x + w) * zoom;
      const viewLeft = el.scrollLeft;
      const viewRight = el.scrollLeft + el.clientWidth;
      if (left < viewLeft) el.scrollLeft = left;
      else if (right > viewRight) el.scrollLeft = Math.min(left, right - el.clientWidth);
    },
    scrollTop(y) {
      if (scroller.current) scroller.current.scrollTop = y;
    },
    getScrollTop: () => scroller.current?.scrollTop ?? 0,
  };

  const onScroll = () => {
    clearTimeout(idle.current);
    idle.current = setTimeout(() => apiRef.current && onScrollIdle(apiRef.current.topRow()), 200);
  };

  const onMouseDown = (e: MouseEvent) => {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement;
    const rowNode = target.closest<HTMLElement>('[data-r]');
    if (!rowNode) return;
    const row = Number(rowNode.dataset.r);
    const cellNode = target.closest<HTMLElement>('[data-c]');
    if (cellNode) return onSelect({ row, col: Number(cellNode.dataset.c) });
    const fill = target.closest<HTMLElement>('.fill');
    if (fill) {
      const rect = fill.getBoundingClientRect();
      const k = Math.floor(((e.clientX - rect.left) / rect.width) * fillCount);
      return onSelect({ row, col: columns.length + Math.max(0, Math.min(fillCount - 1, k)) });
    }
    if (target.closest('.rh')) onSelect({ row, col: model.textCol >= 0 ? model.textCol : 0 });
  };

  const widthsKey = columns.map((c) => c.width).join(',');
  const rows: preact.JSX.Element[] = [];
  for (let r = 0; r < totalRows; r++) {
    rows.push(
      <RowView
        key={model.rows[r]?.key ?? `x${r}`}
        r={r}
        row={model.rows[r] ?? null}
        columns={columns}
        widthsKey={widthsKey}
        fillWidth={fillWidth}
        selCol={sel.row === r ? sel.col : -1}
        frozen={r < model.frozenRows}
      />,
    );
  }

  return (
    <div class="grid" ref={scroller} onScroll={onScroll}>
      <div class="sheet" style={{ zoom: String(zoom) }} onMouseDown={onMouseDown}>
        <div class="r colhdr">
          <div class="rh" />
          {columns.map((col, c) => (
            <div key={c} class={`ch${sel.col === c ? ' on' : ''}`} style={{ width: `${col.width}px` }}>
              {columnName(c)}
            </div>
          ))}
          <div class="ch fillhdr" style={{ width: `${fillWidth}px` }}>
            {Array.from({ length: fillCount }, (_, k) => (
              <span key={k} class={sel.col === columns.length + k ? 'on' : undefined}>
                {columnName(columns.length + k)}
              </span>
            ))}
          </div>
        </div>
        {rows}
      </div>
    </div>
  );
}

interface RowProps {
  r: number;
  row: SheetRow | null;
  columns: Column[];
  widthsKey: string;
  fillWidth: number;
  selCol: number;
  frozen: boolean;
}

/** 행 하나. 선택이 바뀌어도 해당 행만 다시 그린다 */
class RowView extends Component<RowProps> {
  override shouldComponentUpdate(next: RowProps): boolean {
    const p = this.props;
    return (
      next.row !== p.row ||
      next.selCol !== p.selCol ||
      next.widthsKey !== p.widthsKey ||
      next.fillWidth !== p.fillWidth ||
      next.frozen !== p.frozen ||
      next.r !== p.r
    );
  }

  override render({ r, row, columns, fillWidth, selCol, frozen }: RowProps) {
    const ncols = columns.length;
    return (
      <div class={`r${frozen ? ' frozen' : ''}`} data-r={r}>
        <div class={`rh${selCol >= 0 ? ' on' : ''}`}>{r + 1}</div>
        {columns.map((col, c) => {
          const cell = row?.cells[c];
          let cls = 'c';
          if (cell) {
            if (cell.wrap) cls += ' wrap';
            if (cell.overflow) cls += ' ovf';
            if (cell.align && cell.align !== 'left') cls += ` a-${cell.align}`;
            if (cell.tone && cell.tone !== 'normal') cls += ` t-${cell.tone}`;
            if (cell.filter) cls += ' has-flt';
          }
          if (c === selCol) cls += ' sel';
          return (
            <div key={c} class={cls} data-c={c} style={{ width: `${col.width}px` }}>
              {cell ? cell.overflow ? <span class="ov">{cell.text}</span> : cell.text : null}
              {cell?.filter ? <i class="flt" /> : null}
            </div>
          );
        })}
        <div class="fill" style={{ width: `${fillWidth}px` }}>
          {selCol >= ncols ? <div class="selbox" style={{ left: `${(selCol - ncols) * DEFAULT_COL_WIDTH}px` }} /> : null}
        </div>
      </div>
    );
  }
}
