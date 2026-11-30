import { Viewer, type Entry } from './reader/controller';

export type { Entry };

const MARK = 'data-pxl-loaded';

/**
 * 진입점. 유저스크립트, 확장, 북마클릿이 모두 이것을 부른다.
 * 이미 떠 있는 뷰어가 있으면(같은 탭에 북마클릿을 또 누른 경우, 확장과 유저스크립트를 같이 깐 경우)
 * 새로 만들지 않고 켜고 끄기만 한다. 서로 다른 JS 세계에서도 보이도록 DOM 속성과 이벤트를 쓴다.
 */
export function start(options: { entry: Entry }): void {
  whenDocumentElement((html) => {
    if (html.hasAttribute(MARK)) {
      if (options.entry === 'bookmarklet') document.dispatchEvent(new CustomEvent('pxl:toggle'));
      return;
    }
    html.setAttribute(MARK, options.entry);
    new Viewer(options.entry).start();
  });
}

/**
 * document-start 시점에는 <html> 요소가 아직 없을 수 있다.
 * 생기는 즉시 부른다. MutationObserver는 마이크로태스크라 첫 화면이 그려지기 전에 실행된다.
 */
function whenDocumentElement(fn: (html: HTMLElement) => void): void {
  if (document.documentElement) {
    fn(document.documentElement);
    return;
  }
  const observer = new MutationObserver(() => {
    if (!document.documentElement) return;
    observer.disconnect();
    fn(document.documentElement);
  });
  observer.observe(document, { childList: true });
}
