// 실제 브라우저(Chromium)로 빌드 결과를 검사한다.
// 가짜 포스타입 글(fixtures/demo.mjs)을 로컬 서버로 띄우고 dist의 유저스크립트와 북마클릿을 주입한다.
//
//   npm run build && npm run test:e2e
//   npm run test:e2e -- --shots=docs/screenshots   스크린샷을 문서 폴더에 2배 해상도로 저장
//
// Playwright가 없으면: npm i -D playwright && npx playwright install chromium
import { mkdirSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { renderDemoHome, renderDemoPost } from '../fixtures/demo.mjs';

const require = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright가 필요합니다: npm i -D playwright && npx playwright install chromium');
  process.exit(1);
}

const shotsArg = process.argv.find((a) => a.startsWith('--shots='));
const shotsDir = shotsArg ? shotsArg.slice('--shots='.length) : '.e2e';
const shotScale = shotsArg ? 2 : 1;
mkdirSync(shotsDir, { recursive: true });

const userscript = readFileSync('dist/postype-excel.user.js', 'utf8');
const bookmarkletCode = decodeURIComponent(readFileSync('dist/bookmarklet.txt', 'utf8').trim().slice('javascript:'.length));

// 로컬 서버. HTML을 조금 늦게 보내 document-start 시점을 흉내 낸다
const server = createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  const m = /^\/@demo\/post\/(\d+)$/.exec(url.pathname);
  const html = m ? renderDemoPost(Number(m[1])) : url.pathname === '/' ? renderDemoHome() : null;
  if (!html) {
    res.writeHead(404).end('not found');
    return;
  }
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
  const cut = Math.floor(html.length / 3);
  res.write(html.slice(0, cut));
  setTimeout(() => res.end(html.slice(cut)), 60);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}`;

const browser = await chromium.launch();
const results = [];

async function newPage({ inject = true, colorScheme = 'light', width = 1440, height = 900, scale = 1 } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, colorScheme, deviceScaleFactor: scale, locale: 'ko-KR' });
  if (inject) {
    // 유저스크립트보다 먼저 돈다. 첫 화면이 그려지기 직전(첫 프레임)에 엑셀 화면이 이미 있는지 기록한다
    await context.addInitScript(() => {
      requestAnimationFrame(() => {
        window.__firstFrame = { viewer: !!document.querySelector('pxl-viewer'), body: !!document.body };
      });
    });
    await context.addInitScript({ content: userscript });
  }
  context.setDefaultTimeout(8000);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.errors = errors;
  return page;
}

const app = (page) => page.locator('pxl-viewer .app');
const nameBox = (page) => page.locator('pxl-viewer .namebox').textContent();
const fx = (page) => page.locator('pxl-viewer .fx .value').textContent();
const sheetText = (page) => page.locator('pxl-viewer .sheet').innerText();
const settle = (page, ms = 120) => page.waitForTimeout(ms);

function check(cond, message) {
  if (!cond) throw new Error(message);
}

async function test(name, fn) {
  const started = Date.now();
  try {
    await fn();
    results.push({ name, ok: true });
    console.log(`  ✓ ${name} (${Date.now() - started}ms)`);
  } catch (err) {
    results.push({ name, ok: false });
    console.log(`  ✗ ${name}\n      ${String(err?.message ?? err).split('\n')[0]}`);
  }
}

async function shot(page, file) {
  await settle(page, 150);
  await page.screenshot({ path: join(shotsDir, file) });
}

console.log(`E2E ${BASE}`);

await test('글을 열면 첫 화면부터 엑셀 화면이 덮여 있다', async () => {
  const page = await newPage();
  await page.goto(`${BASE}/@demo/post/1002`);
  await app(page).waitFor();
  const first = await page.evaluate(() => window.__firstFrame);
  check(first?.viewer === true, `첫 프레임에 엑셀 화면이 없다: ${JSON.stringify(first)}`);
  check(/^주간업무_정리_\d+월\d주\.xlsx$/.test(await page.title()), `탭 제목: ${await page.title()}`);
  check((await page.locator('link[data-pxl]').getAttribute('href')).startsWith('data:image/svg+xml'), '엑셀 아이콘이 없다');
  check((await page.evaluate(() => getComputedStyle(document.documentElement).overflow)) === 'hidden', '원래 페이지가 스크롤된다');
  await page.locator('pxl-viewer .c.t-bold', { hasText: '14화. 새벽 네 시' }).waitFor();
  check((await nameBox(page)) === 'D2', `선택 셀: ${await nameBox(page)}`);
  check((await fx(page)) === '14화. 새벽 네 시', `수식 입력줄: ${await fx(page)}`);
  check((await app(page).getAttribute('data-mode')) === 'table', '기본은 표 모드여야 한다');
  check(page.errors.length === 0, page.errors.join('; '));
  await page.context().close();
});

await test('방향키로 셀을 옮기면 수식 입력줄에 문단 전체가 나온다', async () => {
  const page = await newPage();
  await page.goto(`${BASE}/@demo/post/1002`);
  await page.locator('pxl-viewer .c.t-bold', { hasText: '14화' }).waitFor();
  await page.keyboard.press('ArrowDown');
  await settle(page);
  check((await nameBox(page)) === 'D3', `선택 셀: ${await nameBox(page)}`);
  check((await fx(page)).startsWith('비가 그친 건 새벽 네 시쯤이었다'), `수식 입력줄: ${await fx(page)}`);
  await page.keyboard.press('ArrowRight');
  await settle(page);
  check((await nameBox(page)) === 'E3', `선택 셀: ${await nameBox(page)}`);
  await page.locator('pxl-viewer [data-r="4"] [data-c="3"]').click();
  check((await nameBox(page)) === 'D5', `클릭한 셀: ${await nameBox(page)}`);
  await page.context().close();
});

await test('Alt+M으로 줄글 모드를 오가며 읽던 문단을 유지한다', async () => {
  const page = await newPage();
  await page.goto(`${BASE}/@demo/post/1001`);
  await page.locator('pxl-viewer .c.t-bold', { hasText: '13화' }).waitFor();
  for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowDown');
  await settle(page);
  const before = await fx(page);
  await page.keyboard.press('Alt+KeyM');
  await page.locator('pxl-viewer .app[data-mode="flow"]').waitFor();
  await settle(page);
  check((await page.locator('pxl-viewer .ov').count()) > 10, '줄글 행이 없다');
  check((await fx(page)) === before, `모드 전환 후 수식 입력줄: ${await fx(page)}`);
  check((await nameBox(page)).startsWith('B'), `줄글 모드 선택 열: ${await nameBox(page)}`);
  await page.keyboard.press('Alt+KeyM');
  await page.locator('pxl-viewer .app[data-mode="table"]').waitFor();
  check((await fx(page)) === before, '표 모드로 돌아온 뒤 문단이 바뀌었다');
  await page.context().close();
});

await test('Alt+T로 다크 모드를 켜면 다시 열어도 유지된다', async () => {
  const page = await newPage();
  await page.goto(`${BASE}/@demo/post/1002`);
  await app(page).waitFor();
  check((await app(page).getAttribute('data-theme')) === 'light', '시작은 밝은 테마');
  await page.keyboard.press('Alt+KeyT');
  check((await app(page).getAttribute('data-theme')) === 'dark', '다크로 안 바뀌었다');
  const bg = await page.locator('pxl-viewer .grid').evaluate((el) => getComputedStyle(el).backgroundColor);
  check(bg === 'rgb(30, 30, 30)', `격자 배경: ${bg}`);
  await page.reload();
  await app(page).waitFor();
  check((await app(page).getAttribute('data-theme')) === 'dark', '새로 열면 다크가 풀린다');
  await page.keyboard.press('Alt+KeyT');
  check((await app(page).getAttribute('data-theme')) === 'light', '밝게로 안 돌아온다');
  await page.context().close();
});

await test('시스템이 다크 모드면 처음부터 다크로 뜬다', async () => {
  const page = await newPage({ colorScheme: 'dark' });
  await page.goto(`${BASE}/@demo/post/1002`);
  await app(page).waitFor();
  check((await app(page).getAttribute('data-theme')) === 'dark', '시스템 다크를 따르지 않는다');
  await page.emulateMedia({ colorScheme: 'light' });
  await settle(page);
  check((await app(page).getAttribute('data-theme')) === 'light', '시스템 설정 변경을 따라가지 않는다');
  await page.context().close();
});

await test('Alt+=, Alt+-로 확대·축소하고 가려진 페이지에는 키가 전달되지 않는다', async () => {
  const page = await newPage();
  await page.goto(`${BASE}/@demo/post/1002`);
  await page.locator('pxl-viewer .c.t-bold', { hasText: '14화' }).waitFor();
  await page.evaluate(() => {
    window.__pageKeys = 0;
    window.addEventListener('keydown', () => window.__pageKeys++);
  });
  await page.keyboard.press('Alt+Equal');
  await page.keyboard.press('Alt+Equal');
  check((await page.locator('pxl-viewer .status .pct').textContent()) === '125%', `확대 비율: ${await page.locator('pxl-viewer .status .pct').textContent()}`);
  check((await page.locator('pxl-viewer .sheet').evaluate((el) => el.style.zoom)) === '1.25', '격자가 확대되지 않았다');
  await page.keyboard.press('Alt+Minus');
  check((await page.locator('pxl-viewer .status .pct').textContent()) === '110%', '축소가 안 된다');
  await page.keyboard.press('Alt+Digit0');
  check((await page.locator('pxl-viewer .status .pct').textContent()) === '100%', '100%로 안 돌아온다');
  await page.keyboard.press('KeyJ');
  await page.keyboard.press('Slash');
  check((await page.evaluate(() => window.__pageKeys)) === 0, '가려진 페이지가 키를 받았다');
  await page.context().close();
});

await test('Esc 보스키는 본문을 숨기고 다시 누르면 같은 자리로 돌아온다', async () => {
  const page = await newPage();
  await page.goto(`${BASE}/@demo/post/1001`);
  await page.locator('pxl-viewer .c.t-bold', { hasText: '13화' }).waitFor();
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowDown');
  await settle(page);
  const before = await fx(page);
  await page.keyboard.press('Escape');
  await page.locator('pxl-viewer .app[data-mode="boss"]').waitFor();
  check(!(await page.locator('pxl-viewer .app').innerText()).includes('서윤'), '보스키 화면에 본문이 남아 있다');
  check((await fx(page)).startsWith('=SUBTOTAL(9,'), `수식 입력줄: ${await fx(page)}`);
  check((await page.locator('pxl-viewer .sheets .tab.on').textContent()) === '정산', '시트 탭이 정산이 아니다');
  await page.keyboard.press('Escape');
  await page.locator('pxl-viewer .app[data-mode="table"]').waitFor();
  check((await fx(page)) === before, `돌아온 뒤 수식 입력줄: ${await fx(page)}`);
  await page.context().close();
});

await test('Alt+N, Alt+P로 다음 글과 이전 글을 연다', async () => {
  const page = await newPage();
  await page.goto(`${BASE}/@demo/post/1002`);
  await app(page).waitFor();
  check((await page.locator('pxl-viewer .sheets .tab').allTextContents()).join(',') === '13화,14화,15화', '시트 탭이 이전·현재·다음이 아니다');
  await page.keyboard.press('Alt+KeyN');
  await page.waitForURL('**/@demo/post/1003');
  await page.locator('pxl-viewer .c.t-notice').waitFor();
  check((await page.locator('pxl-viewer .c.t-notice').textContent()).includes('구매 후'), '잠긴 글 안내가 없다');
  await page.keyboard.press('Alt+PageUp');
  await page.waitForURL('**/@demo/post/1002');
  await app(page).waitFor();
  await page.locator('pxl-viewer .sheets button.tab', { hasText: '13화' }).click();
  await page.waitForURL('**/@demo/post/1001');
  await page.goBack();
  await page.waitForURL('**/@demo/post/1002');
  await page.locator('pxl-viewer .c.t-bold', { hasText: '14화' }).waitFor();
  await page.context().close();
});

await test('Alt+X로 원래 화면과 엑셀 화면을 오간다', async () => {
  const page = await newPage();
  await page.goto(`${BASE}/@demo/post/1002`);
  await app(page).waitFor();
  await page.keyboard.press('Alt+KeyX');
  check((await page.locator('pxl-viewer').count()) === 0, '엑셀 화면이 남아 있다');
  check((await page.title()) === '14화. 새벽 네 시: 데모 채널', `원래 제목으로 안 돌아왔다: ${await page.title()}`);
  check((await page.locator('link[rel="icon"]').getAttribute('href')) === 'data:,', '원래 아이콘으로 안 돌아왔다');
  check((await page.evaluate(() => getComputedStyle(document.documentElement).overflow)) !== 'hidden', '원래 화면이 스크롤되지 않는다');
  await page.keyboard.press('Alt+KeyX');
  await page.locator('pxl-viewer .c.t-bold', { hasText: '14화' }).waitFor();
  check((await page.title()).endsWith('.xlsx'), '다시 켰는데 탭 제목이 그대로다');
  await page.context().close();
});

await test('다시 열면 읽던 위치로 돌아간다', async () => {
  const page = await newPage({ height: 600 });
  await page.goto(`${BASE}/@demo/post/1001`);
  await page.locator('pxl-viewer .c.t-bold', { hasText: '13화' }).waitFor();
  await page.keyboard.press('PageDown');
  await settle(page, 500);
  const top = await page.locator('pxl-viewer .grid').evaluate((el) => el.scrollTop);
  check(top > 0, 'PageDown이 스크롤하지 않았다');
  await page.reload();
  await page.locator('pxl-viewer .c.t-bold', { hasText: '13화' }).waitFor({ state: 'attached' });
  await settle(page, 300);
  const restored = await page.locator('pxl-viewer .grid').evaluate((el) => el.scrollTop);
  check(Math.abs(restored - top) < 40, `저장한 위치 ${top}, 복원한 위치 ${restored}`);
  await page.context().close();
});

await test('사이트 안에서 글로 이동해도 엑셀 화면이 뜨고, 글을 벗어나면 내려간다', async () => {
  const page = await newPage();
  await page.goto(`${BASE}/`);
  await settle(page, 400);
  check((await page.locator('pxl-viewer').count()) === 0, '글이 아닌 페이지에 떴다');
  await page.evaluate(() => history.pushState({}, '', '/@demo/post/1001'));
  await page.locator('pxl-viewer .c.t-bold', { hasText: '13화. 젖은 도시' }).waitFor();
  await page.evaluate(() => history.back());
  await page.waitForFunction(() => !document.querySelector('pxl-viewer'));
  await page.context().close();
});

await test('로그인 벽이 있는 글은 안내 행을 보여준다', async () => {
  const page = await newPage();
  await page.goto(`${BASE}/@demo/post/1004`);
  await page.locator('pxl-viewer .c.t-notice').waitFor();
  check((await page.locator('pxl-viewer .c.t-notice').textContent()).includes('로그인 후'), '로그인 안내가 아니다');
  await page.context().close();
});

await test('북마클릿은 주소를 바꾸지 않고 다음 글을 보여주고, 끌 때 그 글로 이동한다', async () => {
  const page = await newPage({ inject: false });
  await page.goto(`${BASE}/@demo/post/1002`);
  check((await page.locator('pxl-viewer').count()) === 0, '주입 전에 떠 있다');
  await page.evaluate(bookmarkletCode);
  await page.locator('pxl-viewer .c.t-bold', { hasText: '14화' }).waitFor();
  await page.keyboard.press('Alt+KeyN');
  await page.locator('pxl-viewer .c.t-bold', { hasText: '15화. 원고' }).waitFor();
  check(page.url().endsWith('/@demo/post/1002'), `주소가 바뀌었다: ${page.url()}`);
  await page.evaluate(bookmarkletCode); // 다시 누르면 끈다
  await page.waitForURL('**/@demo/post/1003');
  check((await page.locator('pxl-viewer').count()) === 0, '이동 뒤에도 남아 있다');
  check(page.errors.length === 0, page.errors.join('; '));
  await page.context().close();
});

await test('좁은 창에서도 화면이 깨지지 않는다', async () => {
  const page = await newPage({ width: 800, height: 700 });
  await page.goto(`${BASE}/@demo/post/1002`);
  await page.locator('pxl-viewer .c.t-bold', { hasText: '14화' }).waitFor();
  const widths = await page.evaluate(() => {
    const root = document.querySelector('pxl-viewer').shadowRoot;
    return { app: root.querySelector('.app').scrollWidth, view: innerWidth };
  });
  check(widths.app <= widths.view, `가로로 넘친다: ${widths.app} > ${widths.view}`);
  await page.context().close();
});

await test('크롬 확장으로 설치해도 같은 화면이 뜬다', async () => {
  // 확장은 www.postype.com에서만 돈다. 그 주소로 가는 요청을 가로채 가짜 글을 내려준다
  const { mkdtempSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const ext = join(process.cwd(), 'dist', 'extension');
  const context = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), 'pxl-ext-')), {
    channel: 'chromium',
    headless: true,
    args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`],
    viewport: { width: 1280, height: 800 },
  });
  try {
    context.setDefaultTimeout(8000);
    await context.route('https://www.postype.com/**', (route) => {
      const m = /\/@demo\/post\/(\d+)$/.exec(new URL(route.request().url()).pathname);
      const html = m ? renderDemoPost(Number(m[1])) : null;
      return html ? route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: html }) : route.fulfill({ status: 404, body: '' });
    });
    const page = context.pages()[0] ?? (await context.newPage());
    await page.goto('https://www.postype.com/@demo/post/1002');
    await page.locator('pxl-viewer .c.t-bold', { hasText: '14화' }).waitFor();
    check((await page.evaluate(() => document.documentElement.getAttribute('data-pxl-loaded'))) === 'extension', '확장이 아닌 다른 경로로 떴다');
    await page.keyboard.press('Alt+KeyN');
    await page.waitForURL('**/@demo/post/1003');
    await page.locator('pxl-viewer .c.t-notice').waitFor();
  } finally {
    await context.close();
  }
});

// 스크린샷
await test('스크린샷', async () => {
  const shots = [
    ['table-light.png', 'light', []],
    ['table-dark.png', 'dark', []],
    ['flow-light.png', 'light', ['Alt+KeyM']],
    ['flow-dark.png', 'dark', ['Alt+KeyM']],
    ['boss-light.png', 'light', ['Escape']],
  ];
  for (const [file, scheme, keys] of shots) {
    const page = await newPage({ colorScheme: scheme, scale: shotScale });
    await page.goto(`${BASE}/@demo/post/1002`);
    await page.locator('pxl-viewer .c.t-bold', { hasText: '14화' }).waitFor({ state: 'attached' });
    for (let i = 0; i < 9; i++) await page.keyboard.press('ArrowDown');
    for (const k of keys) await page.keyboard.press(k);
    await shot(page, file);
    await page.context().close();
  }
});

await browser.close();
server.close();
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} 통과${failed ? `, ${failed} 실패` : ''}. 스크린샷: ${shotsDir}/`);
process.exit(failed ? 1 : 0);
