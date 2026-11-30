import { Chevron } from './icons';

export interface SheetTab {
  label: string;
  title?: string;
  active?: boolean;
  onClick?: () => void;
}

export function SheetTabs({ tabs, onPrev, onNext }: { tabs: SheetTab[]; onPrev?: () => void; onNext?: () => void }) {
  return (
    <div class="sheets">
      <div class="nav">
        <button type="button" disabled={!onPrev} onClick={onPrev} title="이전 시트 (Alt+PageUp)" aria-label="이전 시트">
          <Chevron dir="left" />
        </button>
        <button type="button" disabled={!onNext} onClick={onNext} title="다음 시트 (Alt+PageDown)" aria-label="다음 시트">
          <Chevron dir="right" />
        </button>
      </div>
      {tabs.map((t) =>
        t.onClick && !t.active ? (
          <button type="button" key={t.label + (t.title ?? '')} class="tab" title={t.title} onClick={t.onClick}>
            {t.label}
          </button>
        ) : (
          <div key={t.label + (t.title ?? '')} class={`tab${t.active ? ' on' : ''}`} title={t.title}>
            {t.label}
          </div>
        ),
      )}
      <div class="add">+</div>
      <div class="hscroll">
        <i />
      </div>
    </div>
  );
}
