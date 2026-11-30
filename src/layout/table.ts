import type { Block, Post } from '../parser/types';
import { addBusinessDays, formatDate, intBetween, mulberry32, pick, seedFor, weighted } from './fake';
import type { Cell, SheetModel, SheetRow, Tone } from './sheet';

/**
 * 표 모드. 문단 하나가 행 하나다.
 * 본문은 넓은 "내용" 열에 줄바꿈되어 들어가고, 나머지 열은 업무 기록표처럼 보이게 하는 가짜 값이다.
 */

export const TABLE_HEADERS = ['No.', '일자', '구분', '내용', '담당', '상태', '비고'] as const;
export const TABLE_TEXT_COL = 3;
/** 내용 열을 뺀 나머지 열 폭 */
export const TABLE_FIXED_WIDTHS = [48, 96, 72, 0, 84, 72, 120];
export const TABLE_CONTENT_MIN = 280;
export const TABLE_CONTENT_MAX = 760;

const CATEGORIES = ['검토', '회의', '작업', '공유', '확인', '요청', '보고'] as const;
const OWNERS = ['기획1팀', '개발2팀', '운영팀', 'QA', '디자인팀', '영업지원'] as const;
const STATUSES = [
  ['완료', 60],
  ['진행', 25],
  ['대기', 10],
  ['보류', 5],
] as const;
const NOTES = [
  ['', 70],
  ['-', 10],
  ['확인 필요', 8],
  ['회신 대기', 6],
  ['재검토', 6],
] as const;

export interface BodyLine {
  text: string;
  tone: Tone;
}

/** 블록을 셀에 넣을 글자로 바꾼다. 빈 줄은 null */
export function blockLine(block: Block): BodyLine | null {
  switch (block.kind) {
    case 'paragraph':
      return { text: block.text, tone: block.bold ? 'bold' : 'normal' };
    case 'heading':
      return { text: block.text, tone: 'bold' };
    case 'quote':
      return { text: block.text, tone: 'quote' };
    case 'listItem':
      return { text: `${block.marker} ${block.text}`, tone: 'normal' };
    case 'image':
      return { text: block.caption ? `[그림] ${block.caption}` : '[그림]', tone: 'muted' };
    case 'embed':
      return { text: '[첨부 영상]', tone: 'muted' };
    case 'link':
      return { text: block.text, tone: 'link' };
    case 'divider':
      return { text: '* * *', tone: 'muted' };
    case 'spacer':
      return null;
  }
}

export function lockMessage(post: Post): string | null {
  if (post.lock === 'login') return '※ 이하 내용은 로그인 후 확인할 수 있습니다. Alt+X로 원래 화면에서 로그인하세요.';
  if (post.lock === 'purchase') return '※ 이하 내용은 구매 후 확인할 수 있습니다. Alt+X로 원래 화면에서 구매하세요.';
  return null;
}

export function contentWidthFor(available: number): number {
  const fixed = TABLE_FIXED_WIDTHS.reduce((a, b) => a + b, 0);
  // 오른쪽에 빈 열이 두어 개 보여야 엑셀 같다
  const width = available - fixed - 2 * 72;
  return Math.max(TABLE_CONTENT_MIN, Math.min(TABLE_CONTENT_MAX, Math.floor(width)));
}

export function buildTableSheet(post: Post, now: Date, contentWidth: number): SheetModel {
  const rnd = mulberry32(seedFor(post.id, now));
  const columns = TABLE_FIXED_WIDTHS.map((w, i) => ({ width: i === TABLE_TEXT_COL ? contentWidth : w }));

  const header: SheetRow = {
    key: 'h',
    blockIndex: -1,
    cells: TABLE_HEADERS.map((text) => ({ text, tone: 'header', align: 'center', filter: true }) satisfies Cell),
  };

  const lines: Array<{ blockIndex: number; line: BodyLine }> = [];
  post.blocks.forEach((block, blockIndex) => {
    const line = blockLine(block);
    if (line) lines.push({ blockIndex, line });
  });

  const today = new Date(now);
  let date = addBusinessDays(today, -Math.ceil(lines.length / 3));
  let untilNextDay = intBetween(rnd, 1, 4);

  const titleRow: SheetRow = {
    key: 't',
    blockIndex: -1,
    source: post.title,
    cells: [
      { text: '-', align: 'center' },
      { text: formatDate(date), align: 'center' },
      { text: '제목', align: 'center' },
      { text: post.title, tone: 'bold', wrap: true },
    ],
  };

  const body: SheetRow[] = lines.map(({ blockIndex, line }, i) => {
    if (untilNextDay-- <= 0) {
      const next = addBusinessDays(date, 1);
      if (next <= today) date = next;
      untilNextDay = intBetween(rnd, 1, 4);
    }
    return {
      key: `b${blockIndex}`,
      blockIndex,
      source: line.text,
      cells: [
        { text: String(i + 1), align: 'center' },
        { text: formatDate(date), align: 'center' },
        { text: pick(rnd, CATEGORIES), align: 'center' },
        { text: line.text, tone: line.tone, wrap: true },
        { text: pick(rnd, OWNERS), align: 'center' },
        { text: weighted(rnd, STATUSES), align: 'center' },
        { text: weighted(rnd, NOTES) },
      ],
    };
  });

  const rows = [header, titleRow, ...body];
  const notice = lockMessage(post);
  if (notice) {
    rows.push({
      key: 'lock',
      blockIndex: -1,
      source: notice,
      cells: [{ text: '-', align: 'center' }, undefined, { text: '안내', align: 'center' }, { text: notice, tone: 'notice', wrap: true }],
    });
  }

  return {
    kind: 'table',
    columns,
    rows,
    frozenRows: 1,
    textCol: TABLE_TEXT_COL,
    initial: { row: 1, col: TABLE_TEXT_COL },
  };
}
