import type { Settings, ThemePref, ViewMode } from '../reader/storage';
import * as I from './icons';

export type RibbonTab = 'home' | 'view';

const TABS: Array<[string, RibbonTab | null]> = [
  ['파일', null],
  ['홈', 'home'],
  ['삽입', null],
  ['페이지 레이아웃', null],
  ['수식', null],
  ['데이터', null],
  ['검토', null],
  ['보기', 'view'],
  ['도움말', null],
];

interface Props {
  tab: RibbonTab;
  onTab: (tab: RibbonTab) => void;
  settings: Settings;
  boss: boolean;
  onMode: (mode: ViewMode) => void;
  onTheme: (theme: ThemePref) => void;
  onZoom: (dir: 1 | -1 | 0) => void;
  onExit: () => void;
  onBoss: () => void;
}

export function Ribbon(props: Props) {
  return (
    <>
      <div class="ribbon-tabs" role="tablist">
        {TABS.map(([label, id]) => (
          <button
            type="button"
            role="tab"
            key={label}
            class={id === props.tab ? 'on' : undefined}
            aria-selected={id === props.tab}
            onClick={() => id && props.onTab(id)}
          >
            {label}
          </button>
        ))}
      </div>
      <div class="ribbon">{props.tab === 'view' ? <ViewRibbon {...props} /> : <HomeRibbon />}</div>
    </>
  );
}

function Group({ cap, children }: { cap: string; children: preact.ComponentChildren }) {
  return (
    <div class="grp">
      <div class="body">{children}</div>
      <div class="cap">{cap}</div>
    </div>
  );
}

/** 홈 탭. 겉모습만 있다 */
function HomeRibbon() {
  return (
    <>
      <Group cap="클립보드">
        <div class="big">
          <I.Paste />
          붙여넣기
        </div>
        <div class="col">
          <div class="row">잘라내기</div>
          <div class="row">복사</div>
          <div class="row">서식 복사</div>
        </div>
      </Group>
      <Group cap="글꼴">
        <div class="col">
          <div class="row">
            <div class="combo" style={{ width: '118px' }}>
              맑은 고딕
            </div>
            <div class="combo" style={{ width: '44px' }}>
              11
            </div>
          </div>
          <div class="row">
            <span class="ib">
              <b>가</b>
            </span>
            <span class="ib">
              <i>가</i>
            </span>
            <span class="ib">
              <u>가</u>
            </span>
            <span class="sep" />
            <span class="ib">
              <I.Borders />
            </span>
            <span class="ib" style={{ flexDirection: 'column', gap: '1px' }}>
              <span style={{ width: '13px', height: '9px', border: '1px solid var(--input-border)', background: 'var(--input-bg)' }} />
              <span style={{ width: '14px', height: '3px', background: '#ffd966' }} />
            </span>
            <span class="ib" style={{ flexDirection: 'column', lineHeight: 1 }}>
              <b style={{ fontSize: '12px' }}>가</b>
              <span style={{ width: '14px', height: '3px', background: '#e03131' }} />
            </span>
          </div>
        </div>
      </Group>
      <Group cap="맞춤">
        <div class="col">
          <div class="row">
            <span class="ib">
              <I.Align kind="left" />
            </span>
            <span class="ib">
              <I.Align kind="center" />
            </span>
            <span class="ib">
              <I.Align kind="right" />
            </span>
            <span class="sep" />
            자동 줄 바꿈
          </div>
          <div class="row">
            <span class="ib">
              <I.Align kind="left" />
            </span>
            <span class="ib">
              <I.Align kind="center" />
            </span>
            <span class="ib">
              <I.Align kind="right" />
            </span>
            <span class="sep" />
            병합하고 가운데 맞춤
          </div>
        </div>
      </Group>
      <Group cap="표시 형식">
        <div class="col">
          <div class="row">
            <div class="combo" style={{ width: '112px' }}>
              일반
            </div>
          </div>
          <div class="row">
            <span class="ib">%</span>
            <span class="ib">,</span>
            <span class="sep" />
            <span class="ib" style={{ width: '28px', fontSize: '11px' }}>
              .00
            </span>
            <span class="ib" style={{ width: '24px', fontSize: '11px' }}>
              .0
            </span>
          </div>
        </div>
      </Group>
      <Group cap="스타일">
        <div class="big">
          <I.CondFormat />
          조건부 서식
        </div>
        <div class="big">
          <I.TableFormat />표 서식
        </div>
        <div class="big">
          <I.CellStyle />셀 스타일
        </div>
      </Group>
      <Group cap="셀">
        <div class="col">
          <div class="row">삽입</div>
          <div class="row">삭제</div>
          <div class="row">서식</div>
        </div>
      </Group>
      <Group cap="편집">
        <div class="col">
          <div class="row">자동 합계</div>
          <div class="row">채우기</div>
          <div class="row">지우기</div>
        </div>
        <div class="big">
          <I.SortFilter />
          정렬 및 필터
        </div>
        <div class="big">
          <I.Find />
          찾기 및 선택
        </div>
      </Group>
    </>
  );
}

/** 보기 탭. 실제로 동작하는 단추들 */
function ViewRibbon({ settings, boss, onMode, onTheme, onZoom, onExit, onBoss }: Props) {
  const mode = (m: ViewMode) => (
    <button type="button" class={`big${settings.mode === m && !boss ? ' on' : ''}`} onClick={() => onMode(m)} title={m === 'table' ? '표 보기' : '줄글 보기 (Alt+M)'}>
      {m === 'table' ? <I.TableView /> : <I.FlowView />}
      {m === 'table' ? '표 보기' : '줄글 보기'}
    </button>
  );
  const theme = (t: ThemePref, label: string, icon: preact.JSX.Element) => (
    <button type="button" class={`small${settings.theme === t ? ' on' : ''}`} onClick={() => onTheme(t)}>
      {icon}
      {label}
    </button>
  );
  return (
    <>
      <Group cap="통합 문서 보기">
        {mode('table')}
        {mode('flow')}
      </Group>
      <Group cap="테마 (Alt+T)">
        <div class="col">
          {theme('system', '시스템 설정', <I.Monitor />)}
          {theme('light', '밝게', <I.Sun />)}
          {theme('dark', '어둡게', <I.Moon />)}
        </div>
      </Group>
      <Group cap="확대/축소">
        <div class="col">
          <button type="button" class="small" onClick={() => onZoom(1)}>
            확대 (Alt+=)
          </button>
          <button type="button" class="small" onClick={() => onZoom(0)}>
            100%
          </button>
          <button type="button" class="small" onClick={() => onZoom(-1)}>
            축소 (Alt+-)
          </button>
        </div>
      </Group>
      <Group cap="창">
        <div class="col">
          <button type="button" class={`small${boss ? ' on' : ''}`} onClick={onBoss}>
            숨기기 (Esc)
          </button>
          <button type="button" class="small" onClick={onExit}>
            원래 화면 (Alt+X)
          </button>
        </div>
      </Group>
    </>
  );
}
