import { SheetIcon } from './icons';

export function TitleBar({ fileName }: { fileName: string }) {
  return (
    <div class="titlebar">
      <SheetIcon />
      <div class="autosave">
        자동 저장 <span class="switch" />
      </div>
      <div class="name">{fileName}</div>
      <div class="right">
        <span class="share">공유</span>
        <span class="avatar" />
      </div>
    </div>
  );
}
