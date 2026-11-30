/**
 * 포스타입 글 주소를 해석한다.
 *  /@blog/post/23690598
 *  /en/@blog/post/23690598   언어 접두사
 *  /post/23690598            채널 없는 짧은 형태
 * 옛 주소(blog.postype.com/post/…)는 서버가 위 형태로 돌려보낸다.
 */
const CHANNEL_POST = /^(?:\/[a-z]{2}(?:-[a-z0-9]+)?)?\/@([^/]+)\/post\/(\d+)\/?$/i;
const BARE_POST = /^(?:\/[a-z]{2}(?:-[a-z0-9]+)?)?\/post\/(\d+)\/?$/i;

export interface PostPath {
  id: string;
  handle?: string;
}

export function parsePostPath(pathname: string): PostPath | null {
  const m = CHANNEL_POST.exec(pathname);
  if (m) return { handle: safeDecode(m[1]!), id: m[2]! };
  const bare = BARE_POST.exec(pathname);
  if (bare) return { id: bare[1]! };
  return null;
}

export function isPostUrl(href: string): boolean {
  try {
    return parsePostPath(new URL(href).pathname) !== null;
  } catch {
    return false;
  }
}

export function buildPostUrl(origin: string, id: string, handle?: string): string {
  return handle ? `${origin}/@${encodeURIComponent(handle)}/post/${id}` : `${origin}/post/${id}`;
}

function safeDecode(s: string): string {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}
