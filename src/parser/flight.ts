/**
 * Next.js App Router는 서버에서 만든 데이터를
 * `self.__next_f.push([1, "…"])` 스크립트 조각으로 페이지에 싣는다.
 * 포스타입은 이 안에 글 상세 정보(React Query 캐시)를 통째로 넣는다.
 */

export interface RawPostRef {
  postId: number;
  title?: string;
  price?: number;
  isAdult?: boolean;
  isMembership?: boolean;
}

export interface RawPostDetail {
  postId: number;
  title?: string;
  subTitle?: string;
  price?: number;
  purchased?: boolean;
  adult?: boolean;
  publishedAt?: number;
  firstPublishedAt?: number;
  visibilityOption?: string;
  channel?: { title?: string; name?: string };
  author?: { profile?: { nickname?: string } };
  prevPost?: RawPostRef | null;
  nextPost?: RawPostRef | null;
  series?: { seriesId: number; title?: string; postCount?: number } | null;
}

const PUSH = /self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g;

/** 페이지의 모든 조각을 이어 붙인 문자열 */
export function readFlightPayload(doc: Document): string {
  let out = '';
  for (const script of Array.from(doc.querySelectorAll('script'))) {
    const text = script.textContent;
    if (!text || !text.includes('__next_f')) continue;
    for (const m of text.matchAll(PUSH)) {
      try {
        out += JSON.parse(m[1]!) as string;
      } catch {
        // 깨진 조각은 건너뛴다
      }
    }
  }
  return out;
}

/**
 * start 위치의 `{`와 짝이 맞는 `}` 바로 뒤 위치. 문자열 안의 괄호는 무시한다.
 * 짝이 없으면 -1.
 */
export function matchBrace(s: string, start: number): number {
  if (s[start] !== '{') return -1;
  let depth = 0;
  let inString = false;
  for (let i = start; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (inString) {
      if (c === 92 /* \ */) i++;
      else if (c === 34 /* " */) inString = false;
      continue;
    }
    if (c === 34) inString = true;
    else if (c === 123 /* { */) depth++;
    else if (c === 125 /* } */) {
      depth--;
      if (depth === 0) return i + 1;
    }
  }
  return -1;
}

/**
 * 글 상세 객체를 찾는다. `{"postId":ID,`로 시작하는 객체 중
 * 제목과 채널 또는 이전·다음 글 정보를 가진 것을 고른다.
 */
export function findPostDetail(payload: string, postId: string): RawPostDetail | null {
  const needle = `{"postId":${postId},`;
  for (let i = payload.indexOf(needle); i >= 0; i = payload.indexOf(needle, i + 1)) {
    const end = matchBrace(payload, i);
    if (end < 0) continue;
    try {
      const obj = JSON.parse(payload.slice(i, end)) as Record<string, unknown>;
      if (typeof obj.title === 'string' && ('channel' in obj || 'prevPost' in obj || 'nextPost' in obj)) {
        return obj as unknown as RawPostDetail;
      }
    } catch {
      // 다음 후보
    }
  }
  return null;
}
