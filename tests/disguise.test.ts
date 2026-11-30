import { afterEach, describe, expect, it } from 'vitest';
import { applyDisguise } from '../src/reader/disguise';

const flush = () => new Promise((r) => setTimeout(r, 0));

describe('탭 위장', () => {
  afterEach(() => {
    document.head.innerHTML = '';
  });

  it('맨 앞에 엑셀 제목을 두고, 되돌리면 페이지 제목이 그대로 남는다', async () => {
    document.head.innerHTML = '<title>14화: 데모 채널</title><link rel="icon" href="/favicon.ico"><link rel="apple-touch-icon" href="/a.png">';
    const undo = applyDisguise('주간업무.xlsx');
    expect(document.title).toBe('주간업무.xlsx');
    expect(document.querySelectorAll('link[rel~="icon"]').length).toBe(1);
    expect(document.querySelector('link[rel~="icon"]')!.getAttribute('data-pxl')).toBe('');
    undo();
    expect(document.title).toBe('14화: 데모 채널');
    expect(document.querySelector('link[href="/favicon.ico"]')!.getAttribute('rel')).toBe('icon');
    expect(document.querySelector('link[href="/a.png"]')!.getAttribute('rel')).toBe('apple-touch-icon');
    expect(document.querySelector('[data-pxl]')).toBeNull();
  });

  it('페이지가 새 제목을 앞에 끼워 넣어도 엑셀 제목을 지킨다', async () => {
    document.head.innerHTML = '<title>옛 제목</title>';
    const undo = applyDisguise('주간업무.xlsx');
    const next = document.createElement('title');
    next.textContent = '새 글 제목';
    document.head.insertBefore(next, document.head.firstChild);
    await flush();
    expect(document.title).toBe('주간업무.xlsx');
    undo();
    expect(document.title).toBe('새 글 제목');
  });

  it('페이지 코드가 document.title로 바꾸면 되돌릴 때 그 값을 쓴다', async () => {
    document.head.innerHTML = '<title>옛 제목</title>';
    const undo = applyDisguise('주간업무.xlsx');
    document.title = '코드가 정한 제목';
    await flush();
    expect(document.title).toBe('주간업무.xlsx');
    undo();
    expect(document.title).toBe('코드가 정한 제목');
  });
});
