import { hashString, intBetween, mulberry32 } from './fake';
import type { Cell, SheetModel, SheetRow } from './sheet';
import { columnName } from './sheet';

/**
 * 보스키(Esc)를 누르면 나오는 가짜 정산 시트. 본문은 한 글자도 없다.
 * 합계 셀은 수식 입력줄에 =SUM(…)이 보인다.
 */

const GROUPS: Array<[string, string[]]> = [
  ['인건비', ['정규직 급여', '계약직 급여', '4대 보험', '복리후생비']],
  ['운영비', ['사무실 임차료', '관리비', '통신비', '소모품비', '클라우드 이용료']],
  ['사업비', ['외주 용역비', '광고선전비', '행사비', '출장비']],
  ['기타', ['교육훈련비', '도서인쇄비', '지급수수료']],
];

const MONTH_COLS = [2, 3, 4];
const won = (n: number) => n.toLocaleString('ko-KR');

export function buildBossSheet(now: Date): SheetModel {
  const rnd = mulberry32(hashString(`boss:${now.getFullYear()}-${now.getMonth()}`));
  const m = now.getMonth(); // 0-based
  const months = [m - 2, m - 1, m].map((x) => `${((x + 12) % 12) + 1}월`);
  const headers = ['구분', '항목', ...months, '합계', '비고'];
  const rows: SheetRow[] = [
    { key: 'title', blockIndex: -1, cells: [{ text: `${now.getFullYear()}년 ${Math.floor(m / 3) + 1}분기 부서 운영비 정산`, tone: 'bold', overflow: true }] },
    { key: 'unit', blockIndex: -1, cells: [undefined, undefined, undefined, undefined, undefined, undefined, { text: '(단위: 원)', align: 'right', tone: 'muted' }] },
    { key: 'h', blockIndex: -1, cells: headers.map((text) => ({ text, tone: 'header', align: 'center' }) satisfies Cell) },
  ];

  const subtotalRows: number[] = [];
  for (const [group, items] of GROUPS) {
    const first = rows.length;
    items.forEach((item, i) => {
      const r = rows.length + 1; // 엑셀 행 번호는 1부터
      const values = MONTH_COLS.map(() => intBetween(rnd, 12, 900) * 10000 + intBetween(rnd, 0, 9) * 1000);
      rows.push({
        key: `i${r}`,
        blockIndex: -1,
        cells: [
          i === 0 ? { text: group, align: 'center' } : undefined,
          { text: item },
          ...values.map((v) => ({ text: won(v), align: 'right' as const, tone: 'number' as const })),
          { text: won(values.reduce((a, b) => a + b, 0)), align: 'right', tone: 'number', formula: `=SUM(C${r}:E${r})` },
          i === 1 ? { text: '전월 대비 증가', tone: 'muted' } : undefined,
        ],
      });
    });
    const r = rows.length + 1;
    const sums = [...MONTH_COLS, 5].map((c) => sumColumn(rows, first, rows.length, c));
    subtotalRows.push(r);
    rows.push({
      key: `s${r}`,
      blockIndex: -1,
      cells: [
        undefined,
        { text: '소계', tone: 'bold', align: 'center' },
        ...sums.map((v, k) => {
          const col = columnName([...MONTH_COLS, 5][k]!);
          return { text: won(v), align: 'right' as const, tone: 'total' as const, formula: `=SUBTOTAL(9,${col}${first + 1}:${col}${r - 1})` };
        }),
      ],
    });
  }
  const r = rows.length + 1;
  const totals = [...MONTH_COLS, 5].map((c) => subtotalRows.reduce((s, row) => s + parseWon(rows[row - 1]!.cells[c]?.text), 0));
  rows.push({
    key: 'total',
    blockIndex: -1,
    cells: [
      { text: '합계', tone: 'total', align: 'center' },
      { text: '', tone: 'total' },
      ...totals.map((v, k) => {
        const col = columnName([...MONTH_COLS, 5][k]!);
        return { text: won(v), align: 'right' as const, tone: 'total' as const, formula: `=SUBTOTAL(9,${col}4:${col}${r - 1})` };
      }),
      { text: '', tone: 'total' },
    ],
  });

  return {
    kind: 'boss',
    columns: [{ width: 80 }, { width: 150 }, { width: 110 }, { width: 110 }, { width: 110 }, { width: 120 }, { width: 120 }],
    rows,
    frozenRows: 0,
    textCol: -1,
    initial: { row: r - 1, col: 5 },
  };
}

function parseWon(text: string | undefined): number {
  return Number((text ?? '0').replace(/,/g, '')) || 0;
}

function sumColumn(rows: SheetRow[], from: number, to: number, col: number): number {
  let s = 0;
  for (let i = from; i < to; i++) s += parseWon(rows[i]!.cells[col]?.text);
  return s;
}
