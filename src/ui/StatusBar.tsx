import { ZOOM_STEPS } from '../reader/storage';

export function StatusBar({ status, zoom, onZoom }: { status: string; zoom: number; onZoom: (dir: 1 | -1 | 0) => void }) {
  const pos = (ZOOM_STEPS.indexOf(zoom) / (ZOOM_STEPS.length - 1)) * 100;
  return (
    <div class="status">
      <span>{status}</span>
      <span class="a11y">접근성: 계속 진행 가능</span>
      <div class="right">
        <div class="views" aria-hidden="true">
          <span class="on" />
          <span />
          <span />
        </div>
        <div class="zoom">
          <button type="button" onClick={() => onZoom(-1)} aria-label="축소">
            −
          </button>
          <div class="track">
            <i style={{ left: `${pos}%` }} />
          </div>
          <button type="button" onClick={() => onZoom(1)} aria-label="확대">
            +
          </button>
          <button type="button" class="pct" onClick={() => onZoom(0)} title="100%로">
            {zoom}%
          </button>
        </div>
      </div>
    </div>
  );
}
