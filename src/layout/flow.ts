import type { Post } from '../parser/types';
import { DEFAULT_COL_WIDTH, type SheetModel, type SheetRow, type Tone } from './sheet';
import { blockLine, lockMessage } from './table';

/**
 * 줄글 모드. 화면 한 줄이 시트 한 행이다.
 * 글자는 B열에서 시작해 오른쪽 빈 셀 위로 넘쳐 흐른다.
 * 인용은 한 칸 들여 C열에서 시작한다.
 */

export type Measure = (text: string) => number;

export const FLOW_TEXT_COL = 1;
export const FLOW_COLUMNS = 3;
/** 셀 안쪽 여백 */
const CELL_PADDING = 8;

/** 한 줄을 폭에 맞게 나눈다. 띄어쓰기에서 끊고, 너무 긴 덩어리는 글자 단위로 끊는다 */
export function wrapLine(line: string, measure: Measure, maxWidth: number): string[] {
  if (!line) return [''];
  if (measure(line) <= maxWidth) return [line];
  const out: string[] = [];
  let cur = '';
  for (const token of line.split(/(\s+)/)) {
    if (!token) continue;
    const isSpace = /^\s+$/.test(token);
    if (isSpace && !cur) continue;
    if (measure(cur + token) <= maxWidth) {
      cur += token;
      continue;
    }
    if (isSpace) {
      out.push(cur);
      cur = '';
      continue;
    }
    if (cur) out.push(cur.trimEnd());
    cur = '';
    if (measure(token) <= maxWidth) {
      cur = token;
      continue;
    }
    for (const ch of Array.from(token)) {
      if (cur && measure(cur + ch) > maxWidth) {
        out.push(cur);
        cur = ch;
      } else cur += ch;
    }
  }
  if (cur.trim()) out.push(cur.trimEnd());
  return out.length ? out : [''];
}

export function wrapText(text: string, measure: Measure, maxWidth: number): string[] {
  return text.split('\n').flatMap((line) => wrapLine(line, measure, maxWidth));
}

export function buildFlowSheet(post: Post, measure: Measure, textWidth: number): SheetModel {
  const rows: SheetRow[] = [];
  let blankRun = 0;
  const blank = () => {
    rows.push({ key: `e${rows.length}`, blockIndex: -1, cells: [] });
  };
  const push = (text: string, tone: Tone, blockIndex: number, source: string, indent = 0) => {
    const cells: SheetRow['cells'] = [];
    cells[FLOW_TEXT_COL + indent] = { text, tone, overflow: true };
    rows.push({ key: `l${rows.length}`, blockIndex, source, cells });
    blankRun = 0;
  };

  blank();
  push(post.title, 'bold', -1, post.title);
  blank();

  // 작가가 빈 줄을 직접 넣었으면 그대로 따르고, 아니면 문단마다 빈 행을 하나 넣는다
  const explicitSpacing = post.blocks.some((b) => b.kind === 'spacer');
  post.blocks.forEach((block, blockIndex) => {
    if (block.kind === 'spacer') {
      if (blankRun < 2) {
        blank();
        blankRun++;
      }
      return;
    }
    const line = blockLine(block);
    if (!line) return;
    const indent = block.kind === 'quote' ? 1 : block.kind === 'divider' ? 2 : 0;
    const width = textWidth - indent * DEFAULT_COL_WIDTH - CELL_PADDING;
    for (const piece of wrapText(line.text, measure, width)) push(piece, line.tone, blockIndex, line.text, indent);
    if (!explicitSpacing) {
      blank();
      blankRun = 1;
    }
  });

  const notice = lockMessage(post);
  if (notice) {
    if (blankRun === 0) blank();
    for (const piece of wrapText(notice, measure, textWidth - CELL_PADDING)) push(piece, 'notice', -1, notice);
  }

  return {
    kind: 'flow',
    columns: Array.from({ length: FLOW_COLUMNS }, () => ({ width: DEFAULT_COL_WIDTH })),
    rows,
    frozenRows: 0,
    textCol: FLOW_TEXT_COL,
    initial: { row: 1, col: FLOW_TEXT_COL },
  };
}
