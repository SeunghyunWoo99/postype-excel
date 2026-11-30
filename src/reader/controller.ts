import { defaultFileName } from '../layout/fake';
import { parsePost } from '../parser/parsePost';
import type { Post, PostRef } from '../parser/types';
import { isPostUrl, parsePostPath } from '../parser/url';
import type { KeyHandler, ViewerActions, ViewerState } from '../ui/App';
import { mountViewer, type Mounted } from '../ui/mount';
import { applyDisguise } from './disguise';
import { fetchPost } from './fetchPost';
import { loadSettings, saveSettings, type Settings } from './storage';
import { createStore, type Store } from './store';

/**
 * 어떻게 실행됐는지.
 * - userscript, extension: 포스타입의 모든 페이지에서 자동으로 실행된다. 글 페이지면 엑셀 화면을 띄운다.
 *   다음 글로 갈 때는 실제로 페이지를 이동해 주소와 뒤로 가기가 맞게 한다.
 * - bookmarklet: 사용자가 누를 때 한 번 실행된다. 페이지 이동하면 사라지므로
 *   다음 글은 fetch로 받아 화면만 바꾼다. 엑셀 모드를 끌 때 마지막 글로 이동한다.
 */
export type Entry = 'userscript' | 'extension' | 'bookmarklet';

const URL_POLL_MS = 300;
const CONTENT_WAIT_MS = 6000;

export class Viewer {
  private readonly store: Store<ViewerState>;
  private readonly keyRef: { current: KeyHandler | null } = { current: null };
  private mounted: Mounted | null = null;
  private undoDisguise: (() => void) | null = null;
  private loadSeq = 0;
  /** 페이지를 처음 연 주소. 이 주소면 지금 문서를 바로 읽을 수 있다 */
  private readonly initialHref = location.href;
  private lastHref = location.href;
  /** 화면에 보이는 글의 주소. 북마클릿에서는 페이지 주소와 다를 수 있다 */
  private shownUrl: string | null = null;

  constructor(private readonly entry: Entry) {
    const media = window.matchMedia?.('(prefers-color-scheme: dark)');
    this.store = createStore<ViewerState>({
      status: 'loading',
      post: null,
      boss: false,
      settings: loadSettings(),
      systemDark: media?.matches ?? false,
      fileName: defaultFileName(new Date()),
    });
    media?.addEventListener?.('change', (e) => this.store.set({ systemDark: e.matches }));
  }

  get active(): boolean {
    return this.mounted !== null;
  }

  start(): void {
    window.addEventListener('keydown', this.onKey, true);
    document.addEventListener('pxl:toggle', this.toggle);
    if (isPostUrl(location.href)) this.open();
    else if (this.entry === 'bookmarklet') window.alert('포스타입 글 페이지에서 실행해 주세요.');
    if (this.entry !== 'bookmarklet') {
      setInterval(this.checkUrl, URL_POLL_MS);
      window.addEventListener('popstate', this.checkUrl);
    }
  }

  readonly toggle = (): void => {
    if (this.active) this.close();
    else if (isPostUrl(location.href)) this.open();
  };

  private open(): void {
    if (this.mounted) return;
    this.store.set({ boss: false });
    this.mounted = mountViewer(this.store, this.actions, this.keyRef);
    this.undoDisguise = applyDisguise(this.store.get().fileName);
    // 처음 연 페이지면 문서를 그대로 읽고, 페이지 안에서 이동해 온 경우는 받아서 읽는다
    if (location.href === this.initialHref) void this.loadFromDocument();
    else void this.loadFromNetwork(location.href);
  }

  private close(): void {
    if (!this.mounted) return;
    this.loadSeq++;
    this.mounted.unmount();
    this.mounted = null;
    this.undoDisguise?.();
    this.undoDisguise = null;
    if (this.entry === 'bookmarklet' && this.shownUrl && !samePost(this.shownUrl, location.href)) {
      location.assign(this.shownUrl);
    }
  }

  private readonly actions: ViewerActions = {
    navigate: (ref: PostRef) => this.navigate(ref),
    exit: () => this.close(),
    toggleBoss: () => this.store.set((s) => ({ boss: !s.boss })),
    updateSettings: (patch: Partial<Settings>) => {
      const settings = { ...this.store.get().settings, ...patch };
      saveSettings(settings);
      this.store.set({ settings });
    },
  };

  private navigate(ref: PostRef): void {
    if (this.entry === 'bookmarklet') {
      void this.loadFromNetwork(ref.url);
      return;
    }
    this.store.set({ status: 'loading' });
    location.assign(ref.url);
  }

  private async loadFromDocument(): Promise<void> {
    const seq = ++this.loadSeq;
    this.store.set({ status: 'loading' });
    await domReady();
    let post = parsePost(document, location.href);
    if (!post) post = await waitForPost(CONTENT_WAIT_MS);
    if (seq !== this.loadSeq) return;
    if (post) return this.show(post);
    // 본문이 나중에 그려지는 페이지일 수 있다. 서버 HTML을 직접 받아 본다
    await this.loadFromNetwork(location.href);
  }

  private async loadFromNetwork(url: string): Promise<void> {
    const seq = ++this.loadSeq;
    this.store.set({ status: 'loading' });
    try {
      const post = await fetchPost(url);
      if (seq === this.loadSeq) this.show(post);
    } catch (err) {
      if (seq !== this.loadSeq) return;
      this.store.set({ status: 'error', post: null, error: err instanceof Error ? err.message : String(err) });
    }
  }

  private show(post: Post): void {
    this.shownUrl = post.url;
    this.store.set({ status: 'ready', post, error: undefined, boss: false });
  }

  /** 페이지 안 이동(뒤로 가기, 링크)을 감지한다. 자동 실행일 때만 */
  private readonly checkUrl = (): void => {
    const href = location.href;
    if (href === this.lastHref) return;
    const before = this.lastHref;
    this.lastHref = href;
    if (!isPostUrl(href)) {
      if (this.active) this.close();
      return;
    }
    if (samePost(before, href) && this.active) return;
    if (this.active) void this.loadFromNetwork(href);
    else this.open();
  };

  private readonly onKey = (e: KeyboardEvent): void => {
    if (e.isComposing) return;
    if (e.altKey && !e.ctrlKey && !e.metaKey && e.code === 'KeyX') {
      if (this.active || isPostUrl(location.href)) {
        this.toggle();
        stop(e);
      }
      return;
    }
    if (!this.active) return;
    if (this.keyRef.current?.(e)) stop(e);
    // 처리하지 않은 키도 가려진 포스타입 페이지에는 넘기지 않는다. 브라우저 단축키(Ctrl, Cmd, F키)는 그대로 둔다
    else if (!e.ctrlKey && !e.metaKey && !/^F\d+$/.test(e.key)) e.stopImmediatePropagation();
  };
}

function stop(e: KeyboardEvent): void {
  e.preventDefault();
  e.stopImmediatePropagation();
}

function samePost(a: string, b: string): boolean {
  try {
    const pa = parsePostPath(new URL(a).pathname);
    const pb = parsePostPath(new URL(b).pathname);
    return !!pa && !!pb && pa.id === pb.id;
  } catch {
    return false;
  }
}

function domReady(): Promise<void> {
  if (document.readyState !== 'loading') return Promise.resolve();
  return new Promise((resolve) => document.addEventListener('DOMContentLoaded', () => resolve(), { once: true }));
}

/** 본문이 나중에 그려지는 경우를 위해 잠시 기다린다 */
function waitForPost(timeoutMs: number): Promise<Post | null> {
  return new Promise((resolve) => {
    const tryParse = () => parsePost(document, location.href);
    const observer = new MutationObserver(() => {
      if (!document.querySelector('.post-content')) return;
      const post = tryParse();
      if (post) {
        observer.disconnect();
        clearTimeout(timer);
        resolve(post);
      }
    });
    observer.observe(document.documentElement, { childList: true, subtree: true });
    const timer = setTimeout(() => {
      observer.disconnect();
      resolve(tryParse());
    }, timeoutMs);
  });
}
