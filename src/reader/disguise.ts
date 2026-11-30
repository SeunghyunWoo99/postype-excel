/**
 * 브라우저 탭 제목과 아이콘을 엑셀 파일처럼 바꾼다.
 *
 * 제목: 페이지의 <title>은 건드리지 않고 <head> 맨 앞에 우리 <title>을 하나 더 둔다.
 * 브라우저 탭과 document.title은 문서의 첫 번째 <title>을 쓴다. 되돌릴 때는 우리 것만 지우면 된다.
 * 페이지(React)가 자기 <title>을 앞에 끼워 넣으면 우리 것을 다시 맨 앞으로 옮긴다.
 *
 * 아이콘: 페이지의 아이콘 <link>는 rel을 바꿔 꺼 두고, 우리 아이콘을 붙인다.
 */

export const SHEET_ICON =
  'data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="6" fill="#217346"/><path d="M8 8.5h16v15H8zM8 16h16M16 8.5v15" fill="none" stroke="#fff" stroke-width="2.2"/></svg>',
  );

const ICON_REL = /(^|\s)icon(\s|$)|apple-touch-icon/i;
const DISABLED_REL = 'pxl-disabled-icon';

export function applyDisguise(title: string, iconHref = SHEET_ICON): () => void {
  const ourTitle = document.createElement('title');
  ourTitle.setAttribute('data-pxl', '');
  ourTitle.textContent = title;
  /** 우리 제목이 맨 앞에 있는 동안 페이지 코드가 document.title로 정하려던 값 */
  let pageAssigned: string | null = null;

  const ourIcon = document.createElement('link');
  ourIcon.rel = 'icon';
  ourIcon.type = 'image/svg+xml';
  ourIcon.href = iconHref;
  ourIcon.setAttribute('data-pxl', '');
  const disabled = new Map<HTMLLinkElement, string>();

  const apply = () => {
    const head = document.head;
    if (!head) return;
    if (ourTitle.textContent !== title) {
      pageAssigned = ourTitle.textContent;
      ourTitle.textContent = title;
    }
    if (document.querySelector('title') !== ourTitle) head.insertBefore(ourTitle, head.firstChild);
    for (const link of Array.from(document.querySelectorAll<HTMLLinkElement>('link[rel]'))) {
      if (link !== ourIcon && ICON_REL.test(link.rel)) {
        disabled.set(link, link.rel);
        link.rel = DISABLED_REL;
      }
    }
    if (!ourIcon.isConnected) head.appendChild(ourIcon);
  };

  apply();
  const observer = new MutationObserver(apply);
  observer.observe(document, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['rel'] });

  return () => {
    observer.disconnect();
    ourTitle.remove();
    ourIcon.remove();
    for (const [link, rel] of disabled) if (link.rel === DISABLED_REL) link.rel = rel;
    if (pageAssigned !== null) document.title = pageAssigned;
  };
}
