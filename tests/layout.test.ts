import { describe, expect, it } from 'vitest';
import { renderDemoPost } from '../fixtures/demo.mjs';
import { parsePost, type Post } from '../src/parser';
import {
  addBusinessDays,
  buildBossSheet,
  buildFlowSheet,
  buildTableSheet,
  columnName,
  contentWidthFor,
  defaultFileName,
  formatDate,
  sheetLabel,
  weekOfMonth,
  wrapLine,
  type Measure,
} from '../src/layout';

const NOW = new Date(2026, 10, 30, 10, 0); // 2026-11-30 월요일
const post = (id: number): Post =>
  parsePost(new DOMParser().parseFromString(renderDemoPost(id)!, 'text/html'), `https://www.postype.com/@demo/post/${id}`)!;
/** 글자 하나를 10px로 재는 가짜 측정기 */
const tenPx: Measure = (s) => Array.from(s).length * 10;

describe('가짜 값 도우미', () => {
  it('열 이름', () => {
    expect([0, 25, 26, 27, 701, 702].map(columnName)).toEqual(['A', 'Z', 'AA', 'AB', 'ZZ', 'AAA']);
  });
  it('영업일 계산은 주말을 건너뛴다', () => {
    expect(formatDate(addBusinessDays(NOW, -1))).toBe('2026-11-27');
    expect(formatDate(addBusinessDays(NOW, 5))).toBe('2026-12-07');
    expect(formatDate(addBusinessDays(new Date(2026, 10, 29), 0))).toBe('2026-11-27');
  });
  it('파일 이름은 월과 주차', () => {
    expect(weekOfMonth(NOW)).toBe(5);
    expect(weekOfMonth(new Date(2026, 10, 1))).toBe(1);
    expect(defaultFileName(new Date(2026, 11, 3))).toBe('주간업무_정리_12월1주.xlsx');
  });
  it('시트 탭 이름', () => {
    expect(sheetLabel('14화. 새벽 네 시')).toBe('14화');
    expect(sheetLabel('[작품] EP.3 시작')).toBe('EP3');
    expect(sheetLabel('외전 #2')).toBe('#2');
    expect(sheetLabel('아주 긴 제목이 들어가는 외전 이야기')).toBe('아주 긴 제목이 들…');
    expect(sheetLabel('a/b:c')).toBe('a b c');
    expect(sheetLabel('')).toBe('Sheet1');
  });
});

describe('표 모드', () => {
  it('머리글, 제목, 본문 순서이고 빈 줄은 행이 되지 않는다', () => {
    const p = post(1001);
    const sheet = buildTableSheet(p, NOW, 640);
    expect(sheet.rows[0]!.cells.map((c) => c?.text)).toEqual(['No.', '일자', '구분', '내용', '담당', '상태', '비고']);
    expect(sheet.rows[1]!.cells[3]).toMatchObject({ text: '13화. 젖은 도시', tone: 'bold' });
    const body = sheet.rows.slice(2);
    expect(body.length).toBe(p.blocks.filter((b) => b.kind !== 'spacer').length);
    expect(body[0]!.cells[0]!.text).toBe('1');
    expect(body.find((r) => r.cells[3]?.text.startsWith('[그림]'))?.cells[3]).toMatchObject({ text: '[그림] 창밖', tone: 'muted' });
    expect(sheet.columns[3]!.width).toBe(640);
    expect(sheet.frozenRows).toBe(1);
  });

  it('같은 글, 같은 날이면 가짜 값이 같다', () => {
    const a = buildTableSheet(post(1001), NOW, 640);
    const b = buildTableSheet(post(1001), new Date(2026, 10, 30, 18, 0), 640);
    expect(a.rows.map((r) => r.cells.map((c) => c?.text))).toEqual(b.rows.map((r) => r.cells.map((c) => c?.text)));
  });

  it('날짜는 오늘을 넘지 않고 순서대로 늘어난다', () => {
    const dates = buildTableSheet(post(1001), NOW, 640).rows.slice(2).map((r) => r.cells[1]!.text);
    expect([...dates].sort()).toEqual(dates);
    expect(dates.every((d) => d <= '2026-11-30')).toBe(true);
  });

  it('잠긴 글은 안내 행으로 끝난다', () => {
    const last = buildTableSheet(post(1003), NOW, 640).rows.at(-1)!;
    expect(last.cells[3]).toMatchObject({ tone: 'notice' });
    expect(last.cells[3]!.text).toContain('구매 후');
  });

  it('내용 열 폭은 화면에 맞추되 범위를 넘지 않는다', () => {
    expect(contentWidthFor(400)).toBe(280);
    expect(contentWidthFor(1200)).toBe(1200 - 492 - 144);
    expect(contentWidthFor(3000)).toBe(760);
  });
});

describe('줄글 모드', () => {
  it('띄어쓰기에서 끊고 폭을 넘지 않는다', () => {
    const lines = wrapLine('가나다 라마바 사아자 차카타', tenPx, 75);
    expect(lines).toEqual(['가나다 라마바', '사아자 차카타']);
    expect(lines.every((l) => tenPx(l) <= 75)).toBe(true);
  });
  it('긴 덩어리는 글자 단위로 끊는다', () => {
    expect(wrapLine('https://example.invalid/abc', tenPx, 100)).toEqual(['https://ex', 'ample.inva', 'lid/abc']);
  });
  it('빈 줄은 빈 문자열 한 줄', () => {
    expect(wrapLine('', tenPx, 100)).toEqual(['']);
  });

  it('작가의 빈 줄을 따르고 글자는 B열에 넘쳐 흐른다', () => {
    const p = post(1001);
    const sheet = buildFlowSheet(p, tenPx, 300);
    const textRows = sheet.rows.filter((r) => r.cells[1]);
    expect(textRows[0]!.cells[1]).toMatchObject({ text: '13화. 젖은 도시', tone: 'bold', overflow: true });
    expect(textRows.every((r) => tenPx(r.cells[1]!.text) <= 300)).toBe(true);
    // 첫 문단이 여러 줄로 나뉘어도 수식 입력줄에는 문단 전체
    const first = sheet.rows.filter((r) => r.blockIndex === 0);
    expect(first.length).toBeGreaterThan(1);
    const firstText = (p.blocks[0] as { text: string }).text;
    expect(first.every((r) => r.source === firstText)).toBe(true);
  });

  it('인용은 한 칸 들여 C열에서 시작한다', () => {
    const sheet = buildFlowSheet(post(1001), tenPx, 600);
    const quote = sheet.rows.find((r) => r.cells[2]?.tone === 'quote');
    expect(quote?.cells[1]).toBeUndefined();
  });

  it('빈 줄이 없는 글은 문단마다 빈 행을 넣는다', () => {
    const p = { ...post(1001), blocks: post(1001).blocks.filter((b) => b.kind !== 'spacer') };
    const sheet = buildFlowSheet(p, tenPx, 2000);
    const afterFirst = sheet.rows.findIndex((r) => r.blockIndex === 0) + 1;
    expect(sheet.rows[afterFirst]!.cells).toEqual([]);
  });
});

describe('보스키 시트', () => {
  it('본문이 없고 합계는 수식을 가진다', () => {
    const sheet = buildBossSheet(NOW);
    expect(sheet.textCol).toBe(-1);
    const total = sheet.rows.at(-1)!;
    expect(total.cells[0]!.text).toBe('합계');
    expect(total.cells[5]!.formula).toMatch(/^=SUBTOTAL\(9,F4:F\d+\)$/);
    const sum = sheet.rows
      .filter((r) => r.cells[1]?.text === '소계')
      .reduce((s, r) => s + Number(r.cells[5]!.text.replace(/,/g, '')), 0);
    expect(Number(total.cells[5]!.text.replace(/,/g, ''))).toBe(sum);
    expect(sheet.rows[sheet.initial.row]).toBe(total);
  });
});
