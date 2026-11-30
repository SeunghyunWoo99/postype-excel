/** 리본 아이콘. 선 색은 currentColor라 밝은·어두운 테마 모두에서 보인다 */

type P = { size?: number };

export const SheetIcon = ({ size = 16 }: P) => (
  <svg class="appicon" width={size} height={size} viewBox="0 0 16 16" aria-hidden="true">
    <rect width="16" height="16" rx="3" fill="#217346" />
    <path d="M4 4.5h8v7H4zM4 8h8M8 4.5v7" fill="none" stroke="#fff" stroke-width="1.2" />
  </svg>
);

export const Paste = () => (
  <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
    <rect x="6" y="5" width="16" height="22" rx="2" fill="#f4d58a" stroke="#a37b1e" />
    <rect x="11" y="3" width="6" height="5" rx="1" fill="#8a8a8a" />
    <rect x="13" y="13" width="14" height="16" fill="#fff" stroke="#777" />
    <path d="M16 18h8M16 21h8M16 24h5" stroke="#999" />
  </svg>
);

export const CondFormat = () => (
  <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
    <rect x="4" y="5" width="24" height="22" fill="#fff" stroke="#777" />
    <rect x="4" y="5" width="12" height="7" fill="#f4b6b6" />
    <rect x="16" y="12" width="12" height="7" fill="#b9dfb0" />
    <rect x="4" y="19" width="12" height="8" fill="#f8e19a" />
    <path d="M4 12h24M4 19h24M16 5v22" stroke="#777" fill="none" />
  </svg>
);

export const TableFormat = () => (
  <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
    <rect x="4" y="5" width="24" height="22" fill="#fff" stroke="#777" />
    <rect x="4" y="5" width="24" height="6" fill="#4f9d6f" />
    <rect x="4" y="16" width="24" height="5" fill="#dcefe2" />
    <path d="M12 5v22M20 5v22" stroke="#777" />
  </svg>
);

export const CellStyle = () => (
  <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
    <rect x="4" y="7" width="24" height="18" fill="#fff" stroke="#777" />
    <rect x="8" y="11" width="16" height="10" fill="#cfe2f3" stroke="#5b8fc7" />
  </svg>
);

export const SortFilter = () => (
  <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
    <path d="M9 6v18m0 0l-4-5m4 5l4-5" stroke="#3b78c4" stroke-width="2" fill="none" />
    <path d="M18 9h10l-4 6v8l-2-1v-7z" fill="#bbb" stroke="#777" />
  </svg>
);

export const Find = () => (
  <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
    <circle cx="14" cy="14" r="7" fill="none" stroke="currentColor" stroke-width="2" />
    <path d="M19 19l8 8" stroke="currentColor" stroke-width="3" />
  </svg>
);

export const Align = ({ kind }: { kind: 'left' | 'center' | 'right' }) => {
  const d = {
    left: 'M2 3h12M2 6.5h8M2 10h12M2 13.5h8',
    center: 'M2 3h12M4 6.5h8M2 10h12M4 13.5h8',
    right: 'M2 3h12M6 6.5h8M2 10h12M6 13.5h8',
  }[kind];
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <path d={d} stroke="currentColor" stroke-width="1.3" />
    </svg>
  );
};

export const Borders = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
    <path d="M2.5 2.5h11v11h-11zM8 2.5v11M2.5 8h11" fill="none" stroke="currentColor" stroke-width="1.1" />
  </svg>
);

/** 보기 탭: 표 보기 */
export const TableView = () => (
  <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
    <rect x="4" y="6" width="24" height="20" fill="none" stroke="currentColor" stroke-width="1.4" />
    <path d="M4 11h24M4 16h24M4 21h24M10 6v20M22 6v20" stroke="currentColor" stroke-width="1" />
    <rect x="4.7" y="6.7" width="22.6" height="4.3" fill="#217346" opacity=".55" />
  </svg>
);

/** 보기 탭: 줄글 보기 */
export const FlowView = () => (
  <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
    <rect x="4" y="6" width="24" height="20" fill="none" stroke="currentColor" stroke-width="1.4" />
    <path d="M8 11h17M8 15h14M8 19h17M8 23h10" stroke="currentColor" stroke-width="1.6" />
  </svg>
);

export const Sun = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
    <circle cx="8" cy="8" r="3" fill="none" stroke="currentColor" stroke-width="1.3" />
    <path d="M8 1.5v2M8 12.5v2M1.5 8h2M12.5 8h2M3.4 3.4l1.4 1.4M11.2 11.2l1.4 1.4M3.4 12.6l1.4-1.4M11.2 4.8l1.4-1.4" stroke="currentColor" stroke-width="1.2" />
  </svg>
);

export const Moon = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
    <path d="M12.5 10.5A5.5 5.5 0 0 1 5.5 3.5a5.5 5.5 0 1 0 7 7z" fill="none" stroke="currentColor" stroke-width="1.3" />
  </svg>
);

export const Monitor = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
    <rect x="2" y="3" width="12" height="8" rx="1" fill="none" stroke="currentColor" stroke-width="1.2" />
    <path d="M6 14h4M8 11v3" stroke="currentColor" stroke-width="1.2" />
  </svg>
);

export const Chevron = ({ dir }: { dir: 'left' | 'right' }) => (
  <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true" style={dir === 'right' ? { transform: 'scaleX(-1)' } : undefined}>
    <path d="M6.5 1.5L3 5l3.5 3.5" fill="none" stroke="currentColor" stroke-width="1.5" />
  </svg>
);

export const Check = () => (
  <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
    <path d="M2 6.5l2.6 2.6L10 3.4" fill="none" stroke="currentColor" stroke-width="1.4" />
  </svg>
);

export const Cross = () => (
  <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
    <path d="M3 3l6 6M9 3l-6 6" stroke="currentColor" stroke-width="1.4" />
  </svg>
);
