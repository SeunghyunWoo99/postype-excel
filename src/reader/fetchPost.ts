import { parsePost } from '../parser/parsePost';
import type { Post } from '../parser/types';

/**
 * 같은 출처 fetch로 글 페이지 HTML을 받아 읽는다.
 * 로그인 쿠키가 그대로 붙으므로 원래 화면에서 보이는 만큼 보인다.
 */
export async function fetchPost(url: string, signal?: AbortSignal): Promise<Post> {
  const res = await fetch(url, { credentials: 'include', headers: { Accept: 'text/html' }, signal });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const html = await res.text();
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const post = parsePost(doc, res.url || url);
  if (!post) throw new Error('본문을 찾지 못했습니다');
  return post;
}
