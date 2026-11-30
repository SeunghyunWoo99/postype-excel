// @ts-check
/**
 * 테스트용 가짜 포스타입 글 페이지.
 * 2026-11-30에 실제 공개 글에서 확인한 마크업 구조를 흉내 낸다.
 *  - 본문: div.post-content 안의 p.PostypeEditor__paragraph, 빈 줄은 <p><br></p>
 *  - 사진: figure.photoset > a.photo[data-full-path]
 *  - 로그인 벽: .post-login-wall, 구매 영역: section.pay.pay-purchase
 *  - 글 정보: self.__next_f.push([1,"…"]) 조각 안의 {"postId":…} 객체
 * 글은 모두 지어낸 것이다.
 */

const STORY = [
  '비가 그친 건 새벽 네 시쯤이었다. 창틀에 고인 물이 가로등 불빛을 받아 얇게 떨렸다.',
  '서윤은 식은 커피를 한 모금 마시고 노트북 화면을 다시 들여다봤다. 커서는 같은 자리에서 한 시간째 깜빡이고 있었다.',
  '"아직 안 잤어?"',
  '문틈으로 고개를 내민 건 해준이었다. 머리는 한쪽으로 눌려 있었고, 한 손에는 물컵이 들려 있었다.',
  '"마감이 내일이야. 정확히는 오늘이지만."',
  '"어제도 그 말 했잖아."',
  '서윤은 대답 대신 웃었다. 웃고 나니 어깨에 걸려 있던 무언가가 조금 내려앉는 기분이 들었다.',
  '해준은 말없이 들어와 창가 의자에 앉았다. 둘 사이에 놓인 건 젖은 도시의 소리뿐이었다. 멀리서 첫차가 지나가는 소리, 누군가 가게 셔터를 올리는 소리, 그리고 아직 다 마르지 않은 처마 끝에서 물방울이 떨어지는 소리.',
  '"한 줄만 읽어 줘."',
  '"아직 엉망인데."',
  '"엉망인 게 제일 재밌어."',
  '서윤은 화면을 조금 돌렸다. 그리고 오래 망설이던 첫 문장을, 처음으로 소리 내어 읽었다.',
  '읽는 동안 해준은 한 번도 끼어들지 않았다. 다 읽고 나서도 한참 말이 없었다. 창밖이 아주 조금 밝아져 있었다.',
];

const MORE = [
  '아침은 생각보다 빨리 왔다. 해준이 끓인 라면은 면이 조금 불어 있었지만 둘 다 아무 말도 하지 않았다.',
  '"그 문장, 계속 머리에 남아."',
  '"좋은 뜻이야, 나쁜 뜻이야?"',
  '"남는다는 게 나쁜 뜻일 수도 있어?"',
  '서윤은 젓가락을 내려놓고 창밖을 봤다. 출근하는 사람들이 우산을 접은 채 빠른 걸음으로 지나가고 있었다.',
  '그날 오후, 원고는 제시간에 넘어갔다. 담당자는 짧게 고맙다는 답장을 보냈고, 서윤은 그 답장을 세 번 읽었다.',
];

/** @typedef {{ id: number, title: string, prev?: number, next?: number, price?: number, purchased?: boolean, lock?: 'login' | 'purchase', body: string[] }} DemoSpec */

/** @type {Record<number, DemoSpec>} */
export const DEMO_POSTS = {
  1001: { id: 1001, title: '13화. 젖은 도시', next: 1002, body: [...STORY, '', ...MORE] },
  1002: { id: 1002, title: '14화. 새벽 네 시', prev: 1001, next: 1003, body: [...STORY.slice(0, 7), '', '## 그날 아침', ...MORE] },
  1003: { id: 1003, title: '15화. 원고', prev: 1002, price: 300, purchased: false, lock: 'purchase', body: STORY.slice(0, 4) },
  1004: { id: 1004, title: '외전. 첫차', lock: 'login', body: MORE.slice(0, 3) },
};

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** 본문 HTML. '' 는 빈 줄, '## ' 는 굵은 소제목 */
function bodyHtml(spec) {
  const parts = [];
  spec.body.forEach((line, i) => {
    if (line === '') parts.push('<p class="PostypeEditor__paragraph" data-pid="s' + i + '"><br></p>');
    else if (line.startsWith('## '))
      parts.push(`<p class="PostypeEditor__paragraph" data-pid="h${i}"><span><b><strong class="PostypeEditor__textBold">${esc(line.slice(3))}</strong></b></span></p>`);
    else parts.push(`<p class="PostypeEditor__paragraph" data-pid="p${i}"><span>${esc(line)}</span></p>`);
    if (spec.id === 1001 && i === 3) {
      parts.push('<figure class="photoset column-1 individual normal" data-pid="f1"><div class="photoset-inner"><a class="photo" data-width="800" data-height="600" data-caption="창밖" data-full-path="https://example.invalid/window.png"><img src="https://example.invalid/window.png?w=800" alt=""></a></div></figure>');
    }
  });
  if (spec.id === 1001) {
    parts.push('<blockquote class="PostypeEditor__blockquote"><p><span>남는다는 건,</span><br><span>아직 끝나지 않았다는 뜻이야.</span></p></blockquote>');
    parts.push('<hr>');
    parts.push('<ul><li><span>작가 후기는 다음 화에 이어집니다.</span></li></ul>');
  }
  if (spec.lock === 'login') parts.push('<div class="post-login-wall"></div>');
  return `<div class="post-content v2 editor-v6   text-left font-sans-serif">${parts.join('')}</div>`;
}

function ref(id) {
  const s = DEMO_POSTS[id];
  return s ? { postId: id, title: s.title, subTitle: '', thumbnail: null, isAdult: false, price: s.price ?? 0, isMembership: false } : null;
}

function detail(spec) {
  return {
    postId: spec.id,
    id: spec.id,
    subType: 'NORMAL',
    title: spec.title,
    tags: ['소설'],
    price: spec.price ?? 0,
    channel: { id: 9, channelId: 9, title: '데모 채널', name: 'demo', type: 'PERSONAL' },
    author: { profile: { nickname: '데모 작가' } },
    prevPost: spec.prev ? ref(spec.prev) : null,
    nextPost: spec.next ? ref(spec.next) : null,
    series: { seriesId: 77, title: '새벽 시리즈', postCount: 4 },
    purchased: spec.purchased ?? false,
    adult: false,
    publicOption: 'PUBLIC',
    firstPublishedAt: 1795489200,
    publishedAt: 1795489200,
    visibilityOption: spec.price ? 'POINT' : 'FREE',
  };
}

/** Next.js 데이터 조각. 일부러 객체 중간에서 조각을 나눈다 */
function flightScripts(spec) {
  const d = detail(spec);
  // 진짜 객체보다 앞에, 같은 postId로 시작하지만 채널이 없는 미끼 객체를 둔다
  const decoy = `["$","$L1",null,{"post":{"postId":${spec.id},"likeCount":3}}]`;
  const nav = `["$","$L2",null,{"prev":${JSON.stringify(ref(spec.prev ?? 0))},"hasNextPost":${spec.next ? 'true' : 'false'}}]`;
  const query = `{"queries":[{"state":{"data":${JSON.stringify(d)},"dataUpdateCount":1,"status":"success"},"queryKey":["CHANNEL","ID",9,"POST","DETAIL",${spec.id},"INFO","KO"]}]}`;
  const payload = `0:${decoy}\n1:${nav}\n2:${query}\n`;
  const cut = Math.floor(payload.length / 2);
  const pieces = [payload.slice(0, cut), payload.slice(cut)];
  return (
    '<script>(self.__next_f=self.__next_f||[]).push([0])</script>' +
    pieces.map((p) => `<script>self.__next_f.push([1,${JSON.stringify(p)}])</script>`).join('')
  );
}

/** @param {number} id */
export function renderDemoPost(id) {
  const spec = DEMO_POSTS[id];
  if (!spec) return null;
  const pay =
    spec.lock === 'purchase'
      ? '<section class="pay pay-purchase"><button class="btn btn-strong btn-purchase" type="button">300P로 구매하기</button></section>'
      : '<section class="pay pay-support"><button type="button">후원하기</button></section>';
  return `<!doctype html>
<html lang="ko"><head><meta charset="utf-8">
<title>${esc(spec.title)}: 데모 채널</title>
<meta property="og:title" content="${esc(spec.title)}: 데모 채널">
<meta property="og:site_name" content="데모 채널">
<link rel="icon" href="data:,">
<style>body{font-family:sans-serif;margin:0;padding:24px;background:#fafafa}article{max-width:680px;margin:auto;background:#fff;padding:32px}.post-content p{line-height:1.8}</style>
</head><body>
<header><a href="/">POSTYPE 데모</a></header>
<article><h1>${esc(spec.title)}</h1>${bodyHtml(spec)}${pay}</article>
<nav>${spec.prev ? `<a href="/@demo/post/${spec.prev}">이전 글</a>` : ''} ${spec.next ? `<a href="/@demo/post/${spec.next}">다음 글</a>` : ''}</nav>
${flightScripts(spec)}
</body></html>`;
}

export function renderDemoHome() {
  const links = Object.values(DEMO_POSTS).map((s) => `<li><a href="/@demo/post/${s.id}">${esc(s.title)}</a></li>`).join('');
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>포스타입 데모</title></head><body><h1>데모 채널</h1><ul>${links}</ul></body></html>`;
}
