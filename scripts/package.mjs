// vite가 만든 IIFE 번들 하나를 세 가지 설치 형태로 포장한다.
//   dist/postype-excel.user.js   Tampermonkey 같은 유저스크립트 관리자용
//   dist/extension/              크롬 "압축해제된 확장 프로그램 로드"용
//   dist/bookmarklet.txt         북마크 주소에 붙여 넣을 javascript: 주소
//   dist/install.html            북마클릿을 끌어다 놓는 설치 페이지
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const core = readFileSync(join(dist, 'core', 'postype-excel.js'), 'utf8').trim();

if (!core.includes('PostypeExcel')) throw new Error('번들에 PostypeExcel 전역 이름이 없습니다. vite.config.ts의 build.lib.name을 확인하세요.');

const wrap = (entry) => `(function(){\n${core}\nPostypeExcel.start({entry:${JSON.stringify(entry)}});\n})();\n`;
const kb = (s) => `${(Buffer.byteLength(s) / 1024).toFixed(1)} KB`;

// 1. 유저스크립트
const header = `// ==UserScript==
// @name         Postype Excel
// @namespace    postype-excel
// @version      ${pkg.version}
// @description  포스타입 글을 엑셀 화면처럼 보여줍니다
// @match        https://www.postype.com/*
// @run-at       document-start
// @grant        none
// @noframes
// ==/UserScript==
`;
const userscript = header + '\n' + wrap('userscript');
writeFileSync(join(dist, 'postype-excel.user.js'), userscript);

// 2. 크롬 확장 (Manifest V3)
const extDir = join(dist, 'extension');
mkdirSync(extDir, { recursive: true });
const manifest = {
  manifest_version: 3,
  name: 'Postype Excel',
  version: pkg.version,
  description: '포스타입 글을 엑셀 화면처럼 보여줍니다',
  content_scripts: [
    {
      matches: ['https://www.postype.com/*'],
      js: ['content.js'],
      run_at: 'document_start',
      all_frames: false,
    },
  ],
};
writeFileSync(join(extDir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
writeFileSync(join(extDir, 'content.js'), wrap('extension'));

// 3. 북마클릿
// 주소로 해석될 때 깨지는 문자만 인코딩한다. 나머지까지 인코딩하면 크기가 1.5배가 된다
const bookmarklet =
  'javascript:' +
  wrap('bookmarklet')
    .trim()
    .replace(/%/g, '%25')
    .replace(/#/g, '%23')
    .replace(/\r/g, '%0D')
    .replace(/\n/g, '%0A')
    .replace(/\t/g, '%09');
writeFileSync(join(dist, 'bookmarklet.txt'), bookmarklet + '\n');

const escapeAttr = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
const install = `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Postype Excel 설치</title>
<style>
  body { font: 15px/1.6 system-ui, "Malgun Gothic", "Apple SD Gothic Neo", sans-serif; max-width: 640px; margin: 48px auto; padding: 0 16px; color: #222; }
  a.bm { display: inline-block; padding: 8px 16px; border-radius: 6px; background: #217346; color: #fff; text-decoration: none; font-weight: 600; }
  code { background: #f2f2f2; padding: 1px 5px; border-radius: 4px; }
  li { margin: 6px 0; }
</style>
</head>
<body>
<h1>Postype Excel 북마클릿</h1>
<p>확장 프로그램을 설치할 수 없는 PC에서 쓰는 방법입니다. 아래 단추를 북마크바로 끌어다 놓으세요.</p>
<p><a class="bm" href="${escapeAttr(bookmarklet)}">시트 보기</a></p>
<ol>
  <li>포스타입 글 페이지를 엽니다.</li>
  <li>북마크바의 <b>시트 보기</b>를 누르면 엑셀 화면으로 바뀝니다.</li>
  <li>다시 누르거나 <code>Alt</code>+<code>X</code>를 누르면 원래 화면으로 돌아갑니다.</li>
</ol>
<p>북마클릿은 글을 열 때마다 직접 눌러야 하고, 누르기 전 잠깐은 원래 화면이 보입니다. 자동으로 바뀌게 하려면 유저스크립트나 확장 프로그램을 쓰세요.</p>
<p>버전 ${pkg.version}</p>
</body>
</html>
`;
writeFileSync(join(dist, 'install.html'), install);

console.log('포장 완료');
console.log(`  dist/postype-excel.user.js  ${kb(userscript)}`);
console.log(`  dist/extension/content.js   ${kb(wrap('extension'))}`);
console.log(`  dist/bookmarklet.txt        ${kb(bookmarklet)}`);
