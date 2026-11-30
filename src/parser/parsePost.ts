import { extractBlocks } from './body';
import { findPostDetail, readFlightPayload, type RawPostDetail, type RawPostRef } from './flight';
import type { LockReason, Post, PostRef } from './types';
import { buildPostUrl, parsePostPath } from './url';

/**
 * 포스타입 글 페이지 문서를 Post로 바꾼다.
 * 지금 열린 페이지(document)와 fetch로 받은 문서(DOMParser) 모두 같은 방법으로 읽는다.
 * 글 페이지가 아니거나 본문이 없으면 null.
 */
export function parsePost(doc: Document, href: string): Post | null {
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return null;
  }
  const path = parsePostPath(url.pathname);
  if (!path) return null;
  const content = doc.querySelector('.post-content');
  if (!content) return null;

  const detail = findPostDetail(readFlightPayload(doc), path.id);
  const handle = detail?.channel?.name ?? path.handle;
  const channelTitle = detail?.channel?.title ?? meta(doc, 'og:site_name') ?? handle ?? '';
  const title = detail?.title ?? titleFromMeta(doc, channelTitle) ?? '제목 없음';

  const post: Post = {
    id: path.id,
    url: handle ? buildPostUrl(url.origin, path.id, handle) : url.href,
    title,
    channel: handle ? { title: channelTitle, handle } : { title: channelTitle },
    blocks: extractBlocks(content),
  };
  if (detail?.subTitle) post.subTitle = detail.subTitle;
  const author = detail?.author?.profile?.nickname;
  if (author) post.author = author;
  const published = detail?.publishedAt ?? detail?.firstPublishedAt;
  if (published) post.publishedAt = published;
  if (detail?.series) {
    post.series = { id: String(detail.series.seriesId), title: detail.series.title ?? '' };
    if (detail.series.postCount != null) post.series.postCount = detail.series.postCount;
  }
  const prev = toRef(detail?.prevPost, url.origin, handle);
  if (prev) post.prev = prev;
  const next = toRef(detail?.nextPost, url.origin, handle);
  if (next) post.next = next;
  const lock = lockReason(doc, content, detail);
  if (lock) post.lock = lock;
  return post;
}

function toRef(raw: RawPostRef | null | undefined, origin: string, handle?: string): PostRef | undefined {
  if (!raw || raw.postId == null) return undefined;
  const id = String(raw.postId);
  return {
    id,
    title: raw.title ?? '',
    url: buildPostUrl(origin, id, handle),
    paid: (raw.price ?? 0) > 0,
  };
}

/**
 * 로그인하지 않으면 무료 글도 중간에 `.post-login-wall`로 잘린다.
 * 유료 글을 사지 않았으면 본문 뒤에 `.pay-purchase` 구매 영역이 붙는다.
 * 후원 영역(`.pay-support`)은 잠금이 아니다.
 */
function lockReason(doc: Document, content: Element, detail: RawPostDetail | null): LockReason | undefined {
  if (content.querySelector('.post-login-wall')) return 'login';
  if (detail?.purchased !== true && doc.querySelector('.pay-purchase, .btn-purchase')) return 'purchase';
  return undefined;
}

function meta(doc: Document, property: string): string | undefined {
  const v = doc.querySelector(`meta[property="${property}"]`)?.getAttribute('content')?.trim();
  return v || undefined;
}

/** og:title은 "글 제목: 채널 이름" 형태다 */
function titleFromMeta(doc: Document, channelTitle: string): string | undefined {
  const raw = meta(doc, 'og:title') ?? doc.title?.trim();
  if (!raw) return undefined;
  const suffix = `: ${channelTitle}`;
  return channelTitle && raw.endsWith(suffix) ? raw.slice(0, -suffix.length) : raw;
}
