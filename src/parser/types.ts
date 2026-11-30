/** 본문을 이루는 블록 하나. 화면 배치는 layout/이 정한다. */
export type Block =
  | { kind: 'paragraph'; text: string; bold?: boolean }
  | { kind: 'heading'; text: string; level: number }
  | { kind: 'quote'; text: string }
  | { kind: 'listItem'; text: string; marker: string }
  | { kind: 'image'; src?: string; caption?: string }
  | { kind: 'embed'; url?: string }
  | { kind: 'link'; text: string; url?: string }
  | { kind: 'divider' }
  /** 작가가 넣은 빈 줄. `<p><br></p>` */
  | { kind: 'spacer' };

export type BlockKind = Block['kind'];

/** 이전 글, 다음 글 */
export interface PostRef {
  id: string;
  title: string;
  url: string;
  /** 유료 글이면 true. 구매 여부는 모른다 */
  paid: boolean;
}

/** 본문이 잘린 이유. 로그인 벽 또는 미구매 */
export type LockReason = 'login' | 'purchase';

export interface Post {
  id: string;
  url: string;
  title: string;
  subTitle?: string;
  channel: { title: string; handle?: string };
  author?: string;
  /** 초 단위 유닉스 시간 */
  publishedAt?: number;
  series?: { id: string; title: string; postCount?: number };
  prev?: PostRef;
  next?: PostRef;
  blocks: Block[];
  lock?: LockReason;
}
