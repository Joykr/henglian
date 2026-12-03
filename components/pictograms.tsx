import type { ReactNode } from "react";

/** 全站按钮小图标：24 视窗、纯描边、圆头简笔，跟着文字颜色走。 */
function Glyph({ className = "size-4", children }: { className?: string; children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none">
      {children}
    </svg>
  );
}

const ink = { fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
const dot = { fill: "currentColor", stroke: "none" };

export function MoveUpIcon({ className }: { className?: string }) {
  return (
    <Glyph className={className}>
      <path d="M5 19h14" {...ink} />
      <path d="M12 16V6" {...ink} />
      <path d="M7.8 10.2 12 5.8l4.2 4.4" {...ink} />
    </Glyph>
  );
}

export function MoveDownIcon({ className }: { className?: string }) {
  return (
    <Glyph className={className}>
      <path d="M5 5h14" {...ink} />
      <path d="M12 8v10" {...ink} />
      <path d="M7.8 13.8 12 18.2l4.2-4.4" {...ink} />
    </Glyph>
  );
}

export function TrashIcon({ className }: { className?: string }) {
  return (
    <Glyph className={className}>
      <path d="M5 7.5h14l-1 12.2a1.5 1.5 0 0 1-1.5 1.3h-9A1.5 1.5 0 0 1 6 19.7Z" {...ink} />
      <path d="M9 7.2V5.4A1.4 1.4 0 0 1 10.4 4h3.2A1.4 1.4 0 0 1 15 5.4v1.8" {...ink} />
      <path d="M4 7.5h16M10 11.2v5.2M14 11.2v5.2" {...ink} />
    </Glyph>
  );
}

export function RemoveIcon({ className }: { className?: string }) {
  return (
    <Glyph className={className}>
      <circle cx="12" cy="12" r="8" {...ink} />
      <path d="M8.8 8.8 15.2 15.2M15.2 8.8 8.8 15.2" {...ink} />
    </Glyph>
  );
}

export function EditIcon({ className }: { className?: string }) {
  return (
    <Glyph className={className}>
      <path d="M5 19.2V15l9.2-9.2 4.2 4.2L9.2 19.2Z" {...ink} />
      <path d="M12.6 7.4 16.8 11.6" {...ink} />
    </Glyph>
  );
}

export function PlayIcon({ className }: { className?: string }) {
  return (
    <Glyph className={className}>
      <path d="M8.4 5.8v12.4L18.2 12Z" {...ink} />
    </Glyph>
  );
}

export function PauseIcon({ className }: { className?: string }) {
  return (
    <Glyph className={className}>
      <rect x="6" y="5" width="4.2" height="14" rx="1.2" {...ink} />
      <rect x="13.8" y="5" width="4.2" height="14" rx="1.2" {...ink} />
    </Glyph>
  );
}

export function SearchIcon({ className }: { className?: string }) {
  return (
    <Glyph className={className}>
      <circle cx="10.5" cy="10.5" r="5.2" {...ink} />
      <path d="M14.4 14.4 19 19" {...ink} />
    </Glyph>
  );
}

export function ChevronLeftIcon({ className }: { className?: string }) {
  return (
    <Glyph className={className}>
      <path d="M14.5 5.5 8 12l6.5 6.5" {...ink} />
    </Glyph>
  );
}

export function ChevronRightIcon({ className }: { className?: string }) {
  return (
    <Glyph className={className}>
      <path d="M9.5 5.5 16 12l-6.5 6.5" {...ink} />
    </Glyph>
  );
}

export function SaveIcon({ className }: { className?: string }) {
  return (
    <Glyph className={className}>
      <path d="M5 5.5h11l3 3V19a1 1 0 0 1-1 1H5.8A.8.8 0 0 1 5 19.2Z" {...ink} />
      <path d="M8 5.5V10h6.5M8 19v-4.5h8V19" {...ink} />
    </Glyph>
  );
}

export function BackupIcon({ className }: { className?: string }) {
  return (
    <Glyph className={className}>
      <path d="M5 9.5h14v9.2a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1Z" {...ink} />
      <path d="M12 15V4M8.8 7.2 12 4l3.2 3.2" {...ink} />
    </Glyph>
  );
}

export function FilterIcon({ className }: { className?: string }) {
  return (
    <Glyph className={className}>
      <path d="M4.5 6h15l-5.2 6.2V18l-4.2-2.2v-3.6Z" {...ink} />
    </Glyph>
  );
}

export function SwapIcon({ className }: { className?: string }) {
  return (
    <Glyph className={className}>
      <path d="M7 7h10l-2.2-2.4M17 17H7l2.2 2.4" {...ink} />
      <path d="M17 7v4.2M7 17v-4.2" {...ink} />
    </Glyph>
  );
}

export function NavTodayIcon({ className }: { className?: string }) {
  return (
    <Glyph className={className}>
      <circle cx="12" cy="7" r="2.2" {...ink} />
      <path d="M8 20.5v-5.2L6.2 13.2A3 3 0 0 1 8.8 9.2h6.4a3 3 0 0 1 2.6 4l-1.8 2.1v5.2" {...ink} />
    </Glyph>
  );
}

export function NavPlansIcon({ className }: { className?: string }) {
  return (
    <Glyph className={className}>
      <rect x="6" y="4.5" width="12" height="15" rx="2" {...ink} />
      <path d="M9 9h6M9 12.5h6M9 16h3.5" {...ink} />
    </Glyph>
  );
}

/** 「动作」：哑铃示意，一眼能看出是训练动作库 */
export function NavLibraryIcon({ className }: { className?: string }) {
  return (
    <Glyph className={className}>
      <path d="M9 12h6" {...ink} />
      <path d="M7.2 8.2v7.6M16.8 8.2v7.6" {...ink} />
      <path d="M4.8 9.4v5.2M19.2 9.4v5.2" {...ink} />
      <path d="M4.8 9.4h2.4M4.8 14.6h2.4M16.8 9.4h2.4M16.8 14.6h2.4" {...ink} />
    </Glyph>
  );
}

export function NavCalendarIcon({ className }: { className?: string }) {
  return (
    <Glyph className={className}>
      <rect x="4.5" y="5.5" width="15" height="13.5" rx="2" {...ink} />
      <path d="M4.5 9.5h15M8 4v3M16 4v3" {...ink} />
      <path d="M8 13h.01M12 13h.01M16 13h.01M8 16h.01M12 16h.01" {...ink} />
    </Glyph>
  );
}

export function AddIcon({ className }: { className?: string }) {
  return (
    <Glyph className={className}>
      <rect x="4.5" y="4.5" width="15" height="15" rx="3.5" {...ink} />
      <path d="M12 8.2v7.6M8.2 12h7.6" {...ink} />
    </Glyph>
  );
}

/** 从动作库加入：简洁加号。 */
export function AddExerciseIcon({ className }: { className?: string }) {
  return (
    <Glyph className={className}>
      <path d="M12 6.5v11M6.5 12h11" {...ink} />
    </Glyph>
  );
}

export function AddRecordIcon({ className }: { className?: string }) {
  return (
    <Glyph className={className}>
      <path d="M6 3.5h8l4 4V19a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 19Z" {...ink} />
      <path d="M14 3.5V8h4M12 11v6M9 14h6" {...ink} />
    </Glyph>
  );
}

/** 「我的」：个人头像轮廓 */
export function NavDataIcon({ className }: { className?: string }) {
  return (
    <Glyph className={className}>
      <circle cx="12" cy="8.2" r="3.1" {...ink} />
      <path d="M5.8 19.2c.7-3.4 3-5.2 6.2-5.2s5.5 1.8 6.2 5.2" {...ink} />
    </Glyph>
  );
}

/** 黄月亮带星星，全局早睡打卡统一图标（固定琥珀色，小尺寸也可辨）。 */
export function MoonIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className ?? "size-4"} aria-hidden="true" fill="none">
      <path
        d="M14.2 3.8A8.2 8.2 0 1 0 20.1 16.6 6.7 6.7 0 0 1 14.2 3.8Z"
        fill="#f5b942"
        stroke="none"
      />
      <path
        d="M17.1 4.2 17.75 5.9l1.8.2-1.35 1.25.45 1.75-1.55-.95-1.55.95.45-1.75-1.35-1.25 1.8-.2Z"
        fill="#ffe08a"
        stroke="none"
      />
      <path
        d="M20.6 9.1 20.95 10.05 22 10.2l-.8.7.25 1.05-.95-.55-.95.55.25-1.05-.8-.7 1.05-.15Z"
        fill="#ffe08a"
        stroke="none"
      />
      <circle cx="15.9" cy="2.85" r="0.85" fill="#ffe08a" />
    </svg>
  );
}

/** 对勾，用于达标标记。 */
export function CheckIcon({ className }: { className?: string }) {
  return (
    <Glyph className={className}>
      <path d="M5 12.5 9.8 17 19 7" {...ink} />
    </Glyph>
  );
}

/** 太阳，用于浅色模式切换。 */
export function SunIcon({ className }: { className?: string }) {
  return (
    <Glyph className={className}>
      <circle cx="12" cy="12" r="3.8" {...ink} />
      <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4" {...ink} />
    </Glyph>
  );
}

/** 信息，用于把长说明收进 tooltip。 */
export function InfoIcon({ className }: { className?: string }) {
  return (
    <Glyph className={className}>
      <circle cx="12" cy="12" r="8.4" {...ink} />
      <path d="M12 11v5.2" {...ink} />
      <circle cx="12" cy="7.8" r="0.9" {...dot} />
    </Glyph>
  );
}

/** 设置，用于目标与经验入口。 */
export function SettingsIcon({ className }: { className?: string }) {
  return (
    <Glyph className={className}>
      <circle cx="12" cy="12" r="2.8" {...ink} />
      <path d="M12 3.5v2.2M12 18.3v2.2M4.5 12H6.7M17.3 12h2.2M6.7 6.7 8.3 8.3M15.7 15.7l1.6 1.6M17.3 6.7 15.7 8.3M8.3 15.7 6.7 17.3" {...ink} />
    </Glyph>
  );
}

/** 火苗，用于连续天数。 */
export function FlameIcon({ className }: { className?: string }) {
  return (
    <Glyph className={className}>
      <path d="M12 3.5c2.2 3 1 4.8 3.2 6.5 1.5 1.2 2.3 2.7 2.3 4.6a5.5 5.5 0 0 1-11 0c0-2.2 1.1-3.7 2.6-5 .2 1.6.9 2.3 1.8 2.6-.4-3.2.6-6 1.1-8.7Z" {...ink} />
    </Glyph>
  );
}

/** 问号，用于帮助入口。 */
export function ImageIcon({ className }: { className?: string }) {
  return (
    <Glyph className={className}>
      <rect x="4" y="5.5" width="16" height="13" rx="2" {...ink} />
      <circle cx="9" cy="10" r="1.4" {...dot} />
      <path d="M5.8 16.2 9.4 12.8l2.4 2.2 2.6-3.1L18.2 16" {...ink} />
    </Glyph>
  );
}

export function HelpIcon({ className }: { className?: string }) {
  return (
    <Glyph className={className}>
      <circle cx="12" cy="12" r="8.4" {...ink} />
      <path d="M9.6 9.4a2.5 2.5 0 1 1 3.6 2.3c-.8.5-1.2 1-1.2 2" {...ink} />
      <circle cx="12" cy="16.7" r="0.9" {...dot} />
    </Glyph>
  );
}

/** 趋势曲线，用于体态指标增长。 */
export function ChartIcon({ className }: { className?: string }) {
  return (
    <Glyph className={className}>
      <path d="M4 18.5V5.5" {...ink} />
      <path d="M4 18.5h16" {...ink} />
      <path d="M6.5 14.2 10 10.4l3.2 2.6L17.8 7.5" {...ink} />
      <circle cx="10" cy="10.4" r="1.1" {...dot} />
      <circle cx="13.2" cy="13" r="1.1" {...dot} />
      <circle cx="17.8" cy="7.5" r="1.1" {...dot} />
    </Glyph>
  );
}

/** 「衡练助手」：圆润对话气泡带星芒，对应全局 AI 助手入口与浮框。 */
export function NavAssistantIcon({ className }: { className?: string }) {
  return (
    <Glyph className={className}>
      <path
        d="M5.5 6.5h13a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H10l-4.2 3v-3H5.5a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2Z"
        {...ink}
      />
      <path
        d="M12 8.9 12.8 11.2 15.1 12 12.8 12.8 12 15.1 11.2 12.8 8.9 12 11.2 11.2Z"
        fill="currentColor"
        stroke="none"
      />
    </Glyph>
  );
}

export function SendIcon({ className }: { className?: string }) {
  return (
    <Glyph className={className}>
      <path d="M4.5 12h14.5" {...ink} />
      <path d="M13.2 6.5 19 12l-5.8 5.5" {...ink} />
    </Glyph>
  );
}

export function StopIcon({ className }: { className?: string }) {
  return (
    <Glyph className={className}>
      <rect x="6.5" y="6.5" width="11" height="11" rx="2.2" fill="currentColor" stroke="none" />
    </Glyph>
  );
}

export function ExpandIcon({ className }: { className?: string }) {
  return (
    <Glyph className={className}>
      <path d="M14.5 5H19v4.5M9.5 19H5v-4.5M19 5l-5.5 5.5M5 19l5.5-5.5" {...ink} />
    </Glyph>
  );
}

export function CloseIcon({ className }: { className?: string }) {
  return (
    <Glyph className={className}>
      <path d="M6.5 6.5 17.5 17.5M17.5 6.5 6.5 17.5" {...ink} />
    </Glyph>
  );
}

export function NewChatIcon({ className }: { className?: string }) {
  return (
    <Glyph className={className}>
      <path d="M12 5.5v13M5.5 12h13" {...ink} />
    </Glyph>
  );
}

export function KeyIcon({ className }: { className?: string }) {
  return (
    <Glyph className={className}>
      <circle cx="8.5" cy="14.5" r="3.2" {...ink} />
      <path d="M11 12.2 18.5 4.8M15.8 7.5l2.2 2.2M17.6 5.7l1.8 1.8" {...ink} />
    </Glyph>
  );
}

export function ExternalLinkIcon({ className }: { className?: string }) {
  return (
    <Glyph className={className}>
      <path d="M14 5h5v5M19 5l-7.5 7.5" {...ink} />
      <path d="M18 13.5v4a1.5 1.5 0 0 1-1.5 1.5h-10A1.5 1.5 0 0 1 5 17.5v-10A1.5 1.5 0 0 1 6.5 6h4" {...ink} />
    </Glyph>
  );
}

export function CopyIcon({ className }: { className?: string }) {
  return (
    <Glyph className={className}>
      <rect x="9" y="9" width="10" height="10" rx="2" {...ink} />
      <path d="M15 9V6.8A1.8 1.8 0 0 0 13.2 5H6.8A1.8 1.8 0 0 0 5 6.8v6.4A1.8 1.8 0 0 0 6.8 15H9" {...ink} />
    </Glyph>
  );
}
