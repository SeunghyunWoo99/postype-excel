import type { Block } from './types';

/** 본문 안에서 읽지 않을 요소 */
const SKIP = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'BUTTON', 'INPUT', 'SELECT', 'TEXTAREA', 'SVG', 'CANVAS']);
/** 글자 사이에 줄바꿈을 만드는 요소 */
const BREAKING = new Set(['P', 'DIV', 'LI', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'BLOCKQUOTE', 'PRE', 'TR', 'FIGCAPTION', 'SECTION']);
/** 이 요소를 만나면 안으로 들어가서 블록을 찾는다 */
const CONTAINER = new Set(['DIV', 'SECTION', 'ARTICLE', 'MAIN', 'ASIDE', 'HEADER', 'FOOTER', 'CENTER']);

/** `.post-content` 요소에서 블록 목록을 뽑는다 */
export function extractBlocks(root: Element): Block[] {
  const out: Block[] = [];
  walk(root, out);
  return trimSpacers(out);
}

function walk(el: Element, out: Block[]): void {
  for (const node of Array.from(el.childNodes)) {
    if (node.nodeType === 3) {
      const text = clean(node.nodeValue ?? '');
      if (text) out.push({ kind: 'paragraph', text });
      continue;
    }
    if (node.nodeType !== 1) continue;
    const child = node as Element;
    const tag = child.tagName.toUpperCase();
    if (SKIP.has(tag) || isHidden(child)) continue;
    if (child.classList.contains('post-login-wall')) continue;

    switch (tag) {
      case 'P':
      case 'PRE':
        paragraph(child, out);
        break;
      case 'H1':
      case 'H2':
      case 'H3':
      case 'H4':
      case 'H5':
      case 'H6': {
        const text = textOf(child);
        if (text) out.push({ kind: 'heading', text, level: Number(tag[1]) });
        break;
      }
      case 'BLOCKQUOTE': {
        const text = textOf(child);
        if (text) out.push({ kind: 'quote', text });
        break;
      }
      case 'UL':
      case 'OL':
        list(child, tag === 'OL', out);
        break;
      case 'FIGURE':
        figure(child, out);
        break;
      case 'HR':
        out.push({ kind: 'divider' });
        break;
      case 'IMG':
        out.push(imageOf(child));
        break;
      case 'IFRAME':
      case 'VIDEO':
        out.push({ kind: 'embed', url: child.getAttribute('src') ?? undefined });
        break;
      case 'TABLE':
        table(child, out);
        break;
      default:
        if (CONTAINER.has(tag) && hasBlockChild(child)) {
          walk(child, out);
        } else {
          const text = textOf(child);
          if (text) out.push({ kind: 'paragraph', text });
        }
    }
  }
}

function paragraph(el: Element, out: Block[]): void {
  for (const img of Array.from(el.querySelectorAll('img'))) out.push(imageOf(img));
  const text = textOf(el);
  if (!text) {
    if (!el.querySelector('img')) out.push({ kind: 'spacer' });
    return;
  }
  out.push(isAllBold(el, text) ? { kind: 'paragraph', text, bold: true } : { kind: 'paragraph', text });
}

function list(el: Element, ordered: boolean, out: Block[]): void {
  let n = Number(el.getAttribute('start') ?? '1') || 1;
  for (const li of Array.from(el.children)) {
    if (li.tagName.toUpperCase() !== 'LI') continue;
    const text = textOf(li);
    if (text) out.push({ kind: 'listItem', text, marker: ordered ? `${n}.` : '•' });
    n++;
  }
}

function figure(el: Element, out: Block[]): void {
  const caption = clean(el.querySelector('figcaption')?.textContent ?? '') || undefined;
  const photos = Array.from(el.querySelectorAll('a.photo, img'));
  if (el.classList.contains('photoset') || photos.length > 0) {
    // photoset 안에는 a.photo와 그 안의 img가 같이 있을 수 있다. a.photo를 우선한다.
    const anchors = Array.from(el.querySelectorAll('a.photo'));
    const items = anchors.length > 0 ? anchors : Array.from(el.querySelectorAll('img'));
    for (const item of items) {
      const img = imageOf(item);
      if (!img.caption && caption) img.caption = caption;
      out.push(img);
    }
    if (items.length === 0) out.push({ kind: 'image', caption });
    return;
  }
  if (el.classList.contains('embed') || el.querySelector('iframe, video')) {
    out.push({ kind: 'embed', url: el.getAttribute('data-url') ?? el.querySelector('iframe')?.getAttribute('src') ?? undefined });
    return;
  }
  const url = el.getAttribute('data-url') ?? el.querySelector('a')?.getAttribute('href') ?? undefined;
  const text = clean(el.getAttribute('data-title') ?? '') || textOf(el);
  if (url && text) {
    out.push({ kind: 'link', text, url });
    return;
  }
  if (el.querySelector('hr')) {
    out.push({ kind: 'divider' });
    return;
  }
  if (text) out.push({ kind: 'paragraph', text });
}

function table(el: Element, out: Block[]): void {
  for (const tr of Array.from(el.querySelectorAll('tr'))) {
    const cells = Array.from(tr.children).map((c) => textOf(c)).filter(Boolean);
    if (cells.length) out.push({ kind: 'paragraph', text: cells.join(' | ') });
  }
}

function imageOf(el: Element): Block & { kind: 'image' } {
  const img = el.tagName.toUpperCase() === 'IMG' ? el : el.querySelector('img');
  const src =
    el.getAttribute('data-full-path') ??
    img?.getAttribute('data-src') ??
    img?.getAttribute('src') ??
    el.getAttribute('href') ??
    undefined;
  const caption = clean(el.getAttribute('data-caption') ?? img?.getAttribute('alt') ?? '') || undefined;
  return caption ? { kind: 'image', src, caption } : { kind: 'image', src };
}

/** 글자. `<br>`과 블록 경계는 줄바꿈으로 바꾼다 */
export function textOf(node: Node): string {
  return clean(rawText(node));
}

function rawText(node: Node): string {
  let s = '';
  for (const c of Array.from(node.childNodes)) {
    if (c.nodeType === 3) {
      s += c.nodeValue ?? '';
    } else if (c.nodeType === 1) {
      const el = c as Element;
      const tag = el.tagName.toUpperCase();
      if (tag === 'BR') s += '\n';
      else if (SKIP.has(tag) || isHidden(el)) continue;
      else if (BREAKING.has(tag)) {
        const inner = rawText(el);
        if (s && !s.endsWith('\n')) s += '\n';
        s += inner;
        if (inner && !s.endsWith('\n')) s += '\n';
      } else s += rawText(el);
    }
  }
  return s;
}

/** 공백 정리. 줄바꿈은 살린다 */
function clean(s: string): string {
  return s
    .replace(/ /g, ' ')
    .replace(/[​﻿]/g, '')
    .replace(/[ \t\f\v\r]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function hasBlockChild(el: Element): boolean {
  for (const c of Array.from(el.children)) {
    const tag = c.tagName.toUpperCase();
    if (tag === 'P' || tag === 'FIGURE' || tag === 'BLOCKQUOTE' || tag === 'UL' || tag === 'OL' || tag === 'HR' || tag === 'TABLE' || tag === 'PRE' || /^H[1-6]$/.test(tag) || CONTAINER.has(tag)) {
      return true;
    }
  }
  return false;
}

function isAllBold(el: Element, text: string): boolean {
  if (text.length > 80) return false;
  let bold = '';
  for (const b of Array.from(el.querySelectorAll('b, strong'))) {
    if (b.parentElement?.closest('b, strong') && el.contains(b.parentElement.closest('b, strong'))) continue;
    bold += b.textContent ?? '';
  }
  return clean(bold).length >= text.length * 0.9;
}

function isHidden(el: Element): boolean {
  if (el.hasAttribute('hidden') || el.getAttribute('aria-hidden') === 'true') return true;
  const style = el.getAttribute('style') ?? '';
  return /display\s*:\s*none/i.test(style);
}

function trimSpacers(blocks: Block[]): Block[] {
  let start = 0;
  let end = blocks.length;
  while (start < end && blocks[start]!.kind === 'spacer') start++;
  while (end > start && blocks[end - 1]!.kind === 'spacer') end--;
  return blocks.slice(start, end);
}
