/** 표 모드, 줄글 모드, 보스키 시트가 함께 쓰는 시트 모델. Grid가 이것을 그린다. */

export type Align = 'left' | 'center' | 'right';

export type Tone =
  | 'normal'
  | 'bold'
  | 'muted'
  | 'quote'
  | 'link'
  | 'notice'
  /** 필터 단추가 붙은 머리글 행 */
  | 'header'
  /** 합계 행 */
  | 'total'
  | 'number';

export interface Column {
  width: number;
}

export interface Cell {
  text: string;
  align?: Align;
  tone?: Tone;
  /** 수식 입력줄에 text 대신 보여줄 값 */
  formula?: string;
  /** 머리글에 필터 단추 */
  filter?: boolean;
  /** 셀 안에서 줄바꿈. 표 모드 본문 열 */
  wrap?: boolean;
  /** 오른쪽 빈 셀 위로 넘쳐 흐름. 줄글 모드 */
  overflow?: boolean;
}

export interface SheetRow {
  key: string;
  /** 열 순서대로. 빈 칸은 undefined */
  cells: Array<Cell | undefined>;
  /** 이 행이 보여주는 본문 블록 번호. 본문이 아니면 -1 */
  blockIndex: number;
  /** 수식 입력줄에 보여줄 문단 전체. 없으면 셀 값 */
  source?: string;
}

export interface SheetModel {
  kind: 'table' | 'flow' | 'boss';
  columns: Column[];
  rows: SheetRow[];
  /** 위에서부터 몇 행을 틀 고정할지 */
  frozenRows: number;
  /** 본문이 들어가는 열. 없으면 -1 */
  textCol: number;
  /** 처음 선택할 셀 */
  initial: { row: number; col: number };
}

export const ROW_HEADER_WIDTH = 38;
export const COL_HEADER_HEIGHT = 20;
export const ROW_HEIGHT = 22;
export const DEFAULT_COL_WIDTH = 72;

/** 0 → A, 25 → Z, 26 → AA */
export function columnName(index: number): string {
  let s = '';
  for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) {
    s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  }
  return s;
}

export function cellAddress(row: number, col: number): string {
  return `${columnName(col)}${row + 1}`;
}
