import { describe, expect, it } from 'vitest';
import { renderDemoPost } from '../fixtures/demo.mjs';
import { extractBlocks, findPostDetail, matchBrace, parsePost, parsePostPath, readFlightPayload } from '../src/parser';

const ORIGIN = 'https://www.postype.com';
const parse = (html: string) => new DOMParser().parseFromString(html, 'text/html');
const demo = (id: number) => parse(renderDemoPost(id)!);

describe('parsePostPath', () => {
  it('채널 글 주소를 읽는다', () => {
    expect(parsePostPath('/@blog/post/23690598')).toEqual({ handle: 'blog', id: '23690598' });
    expect(parsePostPath('/@blog/post/23690598/')).toEqual({ handle: 'blog', id: '23690598' });
  });
  it('언어 접두사와 짧은 주소를 읽는다', () => {
    expect(parsePostPath('/en/@blog/post/1')).toEqual({ handle: 'blog', id: '1' });
    expect(parsePostPath('/zh-hans/@a-b.c/post/2')).toEqual({ handle: 'a-b.c', id: '2' });
    expect(parsePostPath('/post/3')).toEqual({ id: '3' });
  });
  it('글이 아닌 주소는 null', () => {
    expect(parsePostPath('/')).toBeNull();
    expect(parsePostPath('/@blog')).toBeNull();
    expect(parsePostPath('/@blog/series/372')).toBeNull();
    expect(parsePostPath('/@blog/post/12/comments')).toBeNull();
  });
});

describe('matchBrace', () => {
  it('문자열 안의 괄호와 이스케이프를 무시한다', () => {
    const s = 'x{"a":"}{\\"}","b":{"c":1}}y';
    expect(s.slice(1, matchBrace(s, 1))).toBe('{"a":"}{\\"}","b":{"c":1}}');
  });
  it('짝이 없으면 -1', () => {
    expect(matchBrace('{"a":1', 0)).toBe(-1);
    expect(matchBrace('a', 0)).toBe(-1);
  });
});

describe('Next.js 데이터 조각', () => {
  it('나뉜 조각을 이어 붙이고 진짜 글 정보 객체를 고른다', () => {
    const payload = readFlightPayload(demo(1002));
    expect(payload).toContain('"queryKey":["CHANNEL"');
    const d = findPostDetail(payload, '1002');
    expect(d?.title).toBe('14화. 새벽 네 시');
    expect(d?.channel?.name).toBe('demo');
    expect(d?.prevPost?.postId).toBe(1001);
    expect(d?.nextPost?.postId).toBe(1003);
  });
  it('없는 글 번호는 null', () => {
    expect(findPostDetail(readFlightPayload(demo(1002)), '999')).toBeNull();
  });
});

describe('parsePost', () => {
  it('제목, 채널, 시리즈, 이전·다음 글을 채운다', () => {
    const post = parsePost(demo(1002), `${ORIGIN}/@demo/post/1002`)!;
    expect(post.id).toBe('1002');
    expect(post.title).toBe('14화. 새벽 네 시');
    expect(post.channel).toEqual({ title: '데모 채널', handle: 'demo' });
    expect(post.author).toBe('데모 작가');
    expect(post.series).toEqual({ id: '77', title: '새벽 시리즈', postCount: 4 });
    expect(post.prev).toEqual({ id: '1001', title: '13화. 젖은 도시', url: `${ORIGIN}/@demo/post/1001`, paid: false });
    expect(post.next).toEqual({ id: '1003', title: '15화. 원고', url: `${ORIGIN}/@demo/post/1003`, paid: true });
    expect(post.lock).toBeUndefined();
  });

  it('본문 블록을 순서대로 뽑는다', () => {
    const post = parsePost(demo(1001), `${ORIGIN}/@demo/post/1001`)!;
    const kinds = post.blocks.map((b) => b.kind);
    expect(post.blocks[0]).toEqual({ kind: 'paragraph', text: '비가 그친 건 새벽 네 시쯤이었다. 창틀에 고인 물이 가로등 불빛을 받아 얇게 떨렸다.' });
    expect(post.blocks[4]).toEqual({ kind: 'image', src: 'https://example.invalid/window.png', caption: '창밖' });
    expect(kinds).toContain('spacer');
    expect(post.blocks.find((b) => b.kind === 'quote')).toEqual({ kind: 'quote', text: '남는다는 건,\n아직 끝나지 않았다는 뜻이야.' });
    expect(kinds.slice(-2)).toEqual(['divider', 'listItem']);
    expect(post.blocks.at(-1)).toEqual({ kind: 'listItem', text: '작가 후기는 다음 화에 이어집니다.', marker: '•' });
  });

  it('통째로 굵은 짧은 문단을 표시한다', () => {
    const post = parsePost(demo(1002), `${ORIGIN}/@demo/post/1002`)!;
    expect(post.blocks.find((b) => b.kind === 'paragraph' && b.bold)).toEqual({ kind: 'paragraph', text: '그날 아침', bold: true });
  });

  it('구매 영역이 있으면 purchase, 로그인 벽이 있으면 login', () => {
    expect(parsePost(demo(1003), `${ORIGIN}/@demo/post/1003`)!.lock).toBe('purchase');
    const login = parsePost(demo(1004), `${ORIGIN}/@demo/post/1004`)!;
    expect(login.lock).toBe('login');
    expect(login.blocks.map((b) => b.kind)).toEqual(['paragraph', 'paragraph', 'paragraph']);
  });

  it('후원 영역은 잠금이 아니다', () => {
    expect(parsePost(demo(1001), `${ORIGIN}/@demo/post/1001`)!.lock).toBeUndefined();
  });

  it('데이터 조각이 없으면 메타 태그에서 제목을 가져온다', () => {
    const html = renderDemoPost(1002)!.replace(/<script>[\s\S]*?<\/script>/g, '');
    const post = parsePost(parse(html), `${ORIGIN}/@demo/post/1002`)!;
    expect(post.title).toBe('14화. 새벽 네 시');
    expect(post.channel).toEqual({ title: '데모 채널', handle: 'demo' });
    expect(post.prev).toBeUndefined();
  });

  it('글 주소가 아니거나 본문이 없으면 null', () => {
    expect(parsePost(demo(1002), `${ORIGIN}/@demo/series/1`)).toBeNull();
    expect(parsePost(parse('<html><body><p>x</p></body></html>'), `${ORIGIN}/@demo/post/1`)).toBeNull();
  });
});

describe('extractBlocks', () => {
  const blocks = (html: string) => extractBlocks(parse(`<div class="post-content">${html}</div>`).querySelector('.post-content')!);

  it('앞뒤 빈 줄을 없애고 br은 줄바꿈으로 바꾼다', () => {
    expect(blocks('<p><br></p><p>가<br>나</p><p>&nbsp;</p>')).toEqual([{ kind: 'paragraph', text: '가\n나' }]);
  });
  it('번호 목록, 제목, 링크 카드, 영상', () => {
    expect(
      blocks(
        '<h4><span>공지</span></h4><ol start="3"><li>하나</li><li>둘</li></ol>' +
          '<figure data-title="이벤트 확인하기" data-url="https://x.invalid/a"><a href="https://x.invalid/a">이벤트 확인하기</a></figure>' +
          '<figure class="embed" data-url="https://youtu.be/x"><div class="iframe-video-container"></div></figure>',
      ),
    ).toEqual([
      { kind: 'heading', text: '공지', level: 4 },
      { kind: 'listItem', text: '하나', marker: '3.' },
      { kind: 'listItem', text: '둘', marker: '4.' },
      { kind: 'link', text: '이벤트 확인하기', url: 'https://x.invalid/a' },
      { kind: 'embed', url: 'https://youtu.be/x' },
    ]);
  });
  it('감싼 div 안으로 들어가고 스크립트와 버튼은 건너뛴다', () => {
    expect(blocks('<div><section><p>안쪽</p><script>x()</script><button>좋아요</button></section></div>')).toEqual([{ kind: 'paragraph', text: '안쪽' }]);
  });
  it('사진 묶음은 사진마다 블록 하나', () => {
    expect(
      blocks('<figure class="photoset"><div class="photoset-inner"><a class="photo" data-full-path="a.png"><img src="a-s.png"></a><a class="photo" data-full-path="b.png"></a></div></figure>'),
    ).toEqual([
      { kind: 'image', src: 'a.png' },
      { kind: 'image', src: 'b.png' },
    ]);
  });
});
