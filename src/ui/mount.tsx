import { render } from 'preact';
import css from './styles.css?inline';
import { App, type KeyHandler, type ViewerActions, type ViewerState } from './App';
import type { Store } from '../reader/store';

export const HOST_TAG = 'pxl-viewer';

export interface Mounted {
  host: HTMLElement;
  unmount(): void;
}

/**
 * 페이지 위에 엑셀 화면을 덮는다.
 * - Shadow DOM이라 포스타입 스타일과 섞이지 않는다.
 * - body가 아니라 html 바로 아래에 붙여 React가 관리하는 영역을 건드리지 않는다.
 * - 페이지가 다시 그려지며 떼어내면 다시 붙인다.
 */
export function mountViewer(store: Store<ViewerState>, actions: ViewerActions, keyRef: { current: KeyHandler | null }): Mounted {
  const host = document.createElement(HOST_TAG);
  host.setAttribute('style', 'all:initial;position:fixed;inset:0;z-index:2147483647;display:block;');
  const root = host.attachShadow({ mode: 'open' });
  const style = document.createElement('style');
  style.textContent = css;
  const container = document.createElement('div');
  root.append(style, container);

  const pageStyle = document.createElement('style');
  pageStyle.setAttribute('data-pxl', '');
  pageStyle.textContent = 'html,body{overflow:hidden!important}';

  const attach = () => {
    const html = document.documentElement;
    if (!host.isConnected) html.appendChild(host);
    if (!pageStyle.isConnected) html.appendChild(pageStyle);
  };
  attach();
  render(<App store={store} actions={actions} keyRef={keyRef} />, container);

  const healer = new MutationObserver(attach);
  healer.observe(document, { childList: true, subtree: false });
  healer.observe(document.documentElement, { childList: true });

  return {
    host,
    unmount() {
      healer.disconnect();
      render(null, container);
      host.remove();
      pageStyle.remove();
    },
  };
}
