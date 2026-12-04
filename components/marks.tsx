"use client";

import type { ReactNode } from "react";
import { useStore } from "@/components/store";
import type { BodyPart } from "@/lib/body-part";
import type { Mode } from "@/lib/types";
import { iconPath, unloggedIcon } from "@/lib/skins";
import { ExerciseGlyph } from "@/components/exercise-glyphs";

const DESIGN_ICON_NAMES = [
  "chest", "back", "shoulders", "glutes", "legs", "arms", "core", "conditioning",
  "sport", "rest", "future", "home", "travel",
] as const;
type DesignIconName = (typeof DESIGN_ICON_NAMES)[number];
const DESIGN_ICON_SET = new Set<string>(DESIGN_ICON_NAMES);

/** 设计稿小人图标统一出口：未选中保留原色，选中保留配色并加轻投影，弱化态降饱和。 */
function PngIcon({
  name,
  className = "size-8",
  selected = false,
  muted = false,
}: {
  name: string;
  className?: string;
  selected?: boolean;
  muted?: boolean;
}) {
  const { state } = useStore();
  const iconName = DESIGN_ICON_SET.has(name) ? name : "sport";
  const src = iconPath(iconName, state.settings.skin);
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt=""
      aria-hidden="true"
      data-selected={selected}
      className={`design-icon shrink-0 object-contain ${muted ? "opacity-55 grayscale" : ""} ${selected ? "drop-shadow-[0_2px_3px_rgba(0,0,0,0.28)]" : ""} ${className}`}
    />
  );
}

/** 用户设计的小人图标。选中态不再反白，深色模式下按主题调整可读性。 */
export function DesignIcon({ name, selected = false, className = "size-8" }: { name: string; selected?: boolean; className?: string }) {
  return <PngIcon name={name} selected={selected} className={className} />;
}

/** 月历「未记」占位：按主题切对应的虚线问号形象。 */
export function UnloggedIcon({ className = "size-6" }: { className?: string }) {
  const { state } = useStore();
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={unloggedIcon(state.settings.skin)} alt="" aria-hidden="true" className={`shrink-0 object-contain ${className}`} />
  );
}

/** 部位入口。空心轮廓线，线宽和圆端统一，不铺肤色，也不是医学图谱。 */
function LineArt({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.35" strokeLinecap="round" strokeLinejoin="round">
      {children}
    </svg>
  );
}

/** 人体轮廓底图：交代“这是身体哪个位置”，淡线不抢高亮部位。 */
function BodyBase() {
  return (
    <g fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" opacity="0.3">
      <circle cx="24" cy="7" r="3" />
      <path d="M24 10v3.5" />
      <path d="M17 15h14" />
      <path d="M17 15c-1.2 5.5-1 11 .5 16h13c1.5-5 1.7-10.5.5-16" />
      <path d="M17 16.5 13 18l-2 10" />
      <path d="M31 16.5 35 18l2 10" />
      <path d="M20.5 31l-1 11" />
      <path d="M27.5 31l1 11" />
    </g>
  );
}

/**
 * 部位入口：淡人体轮廓 + 用线条勾出的目标肌群。
 * 肌肉用描边和少量肌纤维线示意，不再是一整块实心色块。
 */
export function PartIcon({ part, className = "size-7" }: { part: BodyPart | "conditioning"; className?: string }) {
  const muscle = {
    fill: "currentColor",
    fillOpacity: 0.16,
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };
  const fiber = {
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    opacity: 0.72,
  };
  const bold = { fill: "none", stroke: "currentColor", strokeWidth: 3, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <LineArt className={className}>
      {part === "conditioning" ? (
        <>
          <circle cx="31" cy="9" r="3.2" {...muscle} />
          <path d="M29 14 22 21l6 4-3 10" {...bold} />
          <path d="M27 16 36 19M26 18 19 22M22 21 14 19" {...bold} strokeWidth={2.4} />
          <path d="M6 14h7M4 21h8M7 28h6" {...bold} strokeWidth={2} opacity={0.7} />
        </>
      ) : (
        <>
          <BodyBase />
          {part === "chest" ? (
            <>
              <path d="M23 15.5c-2.2-1.5-5.5-1.3-6.7.8-1.3 2.4-.8 6 1.4 7.7 1.8 1.3 4.1.5 5.1-1.5.7-1.7.9-5.1.2-7Z" {...muscle} />
              <path d="M25 15.5c2.2-1.5 5.5-1.3 6.7.8 1.3 2.4.8 6-1.4 7.7-1.8 1.3-4.1.5-5.1-1.5-.7-1.7-.9-5.1-.2-7Z" {...muscle} />
              <path d="M24 15v10" {...fiber} opacity={0.5} />
              <path d="M17.2 19c1.6.7 3.2 1.8 4.2 3.2M30.8 19c-1.6.7-3.2 1.8-4.2 3.2" {...fiber} />
            </>
          ) : null}
          {part === "back" ? (
            <>
              <path d="M17.5 16c.5 4 2.8 7.5 6.5 10.5V16Z" {...muscle} />
              <path d="M30.5 16c-.5 4-2.8 7.5-6.5 10.5V16Z" {...muscle} />
              <path d="M24 14 18 16M24 14l6 2M24 15.5v12" {...fiber} />
              <path d="M18.5 21c1.3 1.2 2.7 2.5 3.8 4M29.5 21c-1.3 1.2-2.7 2.5-3.8 4" {...fiber} />
            </>
          ) : null}
          {part === "shoulders" ? (
            <>
              <path d="M17 15.5c-2.5.2-4 2.3-3.6 4.7.3 2 1.8 3.2 3.6 2.8 1.4-.3 2.2-2 1.8-4-.3-1.6-.8-3.2-1.8-3.5Z" {...muscle} />
              <path d="M31 15.5c2.5.2 4 2.3 3.6 4.7-.3 2-1.8 3.2-3.6 2.8-1.4-.3-2.2-2-1.8-4 .3-1.6.8-3.2 1.8-3.5Z" {...muscle} />
              <path d="M19.5 16h9" {...fiber} opacity={0.5} />
              <path d="M14.5 19c1.5.2 2.8 1 3.5 2.3M33.5 19c-1.5.2-2.8 1-3.5 2.3" {...fiber} />
            </>
          ) : null}
          {part === "glutes" ? (
            <>
              <ellipse cx="19" cy="28" rx="5" ry="5.5" {...muscle} />
              <ellipse cx="29" cy="28" rx="5" ry="5.5" {...muscle} />
              <path d="M24 23v10" {...fiber} opacity={0.55} />
              <path d="M16.5 27.5c1.5-.8 3.3-.8 5 0M26.5 27.5c1.7-.8 3.5-.8 5 0" {...fiber} />
            </>
          ) : null}
          {part === "legs" ? (
            <>
              <path d="M19 31c-.7 3.5-1 7.5-.6 11h5c.3-3.5.4-7.5.1-11Z" {...muscle} />
              <path d="M29 31c.7 3.5 1 7.5.6 11h-5c-.3-3.5-.4-7.5-.1-11Z" {...muscle} />
              <path d="M24 31v11" {...fiber} opacity={0.5} />
              <path d="M21 33c-.2 3-.2 6 0 8M27 33c.2 3 .2 6 0 8" {...fiber} />
            </>
          ) : null}
          {part === "arms" ? (
            <>
              <path d="M17 16.5 13 18l-2 9 3.8.6 3.2-9Z" {...muscle} />
              <path d="M31 16.5 35 18l2 9-3.8.6-3.2-9Z" {...muscle} />
              <path d="M13.5 21l2.5-2.5M34.5 21l-2.5-2.5" {...fiber} />
            </>
          ) : null}
          {part === "core" ? (
            <>
              <rect x="19.5" y="19" width="4" height="3.8" rx="1.2" {...muscle} />
              <rect x="24.5" y="19" width="4" height="3.8" rx="1.2" {...muscle} />
              <rect x="19.5" y="23.8" width="4" height="3.8" rx="1.2" {...muscle} />
              <rect x="24.5" y="23.8" width="4" height="3.8" rx="1.2" {...muscle} />
              <rect x="20" y="28.6" width="3.6" height="3.6" rx="1.2" {...muscle} />
              <rect x="24.4" y="28.6" width="3.6" height="3.6" rx="1.2" {...muscle} />
              <path d="M18.5 22.8h11M18.5 27.6h11M24 19v13.2" {...fiber} opacity={0.55} />
            </>
          ) : null}
        </>
      )}
    </LineArt>
  );
}

export type DayGlyphKind = "push" | "pull" | "legs" | "core" | "recovery" | "custom";

export function dayGlyphKind(dayType: string | null, label: string): DayGlyphKind {
  if (dayType === "push" || label === "推") return "push";
  if (dayType === "pull" || label === "拉") return "pull";
  if (dayType === "legs" || label.includes("腿")) return "legs";
  if (dayType === "core" || label.includes("核心") || label.includes("髋")) return "core";
  if (dayType === "custom" || label.includes("自定义")) return "custom";
  return "recovery";
}

/**
 * 训练日类别：标志性动作，一眼分清推 / 拉 / 腿 / 核心 / 恢复 / 自定义。
 * 推=站姿推举，拉=引体向上，腿=深蹲，核心=平板支撑，恢复=躺姿休息，自定义=哑铃。
 */
export function DayGlyph({ kind, className = "size-8" }: { kind: DayGlyphKind; onPrimary?: boolean; className?: string }) {
  const line = { fill: "none", stroke: "currentColor", strokeWidth: 2.1, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true" fill="none">
      {kind === "push" ? (
        <>
          <path d="M5 6h22M8 3.5v5M24 3.5v5" {...line} />
          <circle cx="16" cy="11.5" r="2.4" {...line} />
          <path d="M16 14.5v8" {...line} />
          <path d="M16 17 11 8.5M16 17l5-8.5" {...line} />
          <path d="M16 22.5 12 29M16 22.5l4 6.5" {...line} />
        </>
      ) : null}
      {kind === "pull" ? (
        <>
          <path d="M4 5h24" {...line} />
          <path d="M11 5v3M21 5v3" {...line} />
          <circle cx="16" cy="13.5" r="2.4" {...line} />
          <path d="M16 16v7" {...line} />
          <path d="M11 8 13 16M21 8l-2 8" {...line} />
          <path d="M16 23 12 28.5M16 23l4 5.5" {...line} />
        </>
      ) : null}
      {kind === "legs" ? (
        <>
          <circle cx="16" cy="5.5" r="2.4" {...line} />
          <path d="M16 8.5v8" {...line} />
          <path d="M16 11 10 14M16 11l6 3" {...line} />
          <path d="M16 16.5 10 21l2 7" {...line} />
          <path d="M16 16.5 22 21l-2 7" {...line} />
        </>
      ) : null}
      {kind === "core" ? (
        <>
          <circle cx="6.5" cy="14" r="2.4" {...line} />
          <path d="M9.5 15.5 22 18.5" {...line} />
          <path d="M11 17 9 25.5" {...line} />
          <path d="M22 18.5 27 24.5" {...line} />
          <path d="M4 27h24" {...line} strokeWidth={1.5} opacity={0.55} />
        </>
      ) : null}
      {kind === "recovery" ? (
        <>
          <path d="M5 25h20" {...line} strokeWidth={1.5} opacity={0.55} />
          <circle cx="7.5" cy="21" r="2.2" {...line} />
          <path d="M10 22h8l3-3" {...line} />
          <path d="M18 22l2.5 3" {...line} />
          <path d="M12 22l-1.5-3" {...line} />
          <path d="M19 9h4l-4 4h4" {...line} strokeWidth={1.7} />
          <path d="M24.5 5h2.8l-2.8 2.8h2.8" {...line} strokeWidth={1.4} opacity={0.7} />
        </>
      ) : null}
      {kind === "custom" ? (
        <>
          <path d="M10 16h12" {...line} />
          <rect x="5" y="11" width="5" height="10" rx="1.4" {...line} />
          <rect x="22" y="11" width="5" height="10" rx="1.4" {...line} />
          <path d="M8 14v4M24 14v4" {...line} strokeWidth={1.4} opacity={0.55} />
        </>
      ) : null}
    </svg>
  );
}

export function SetsIcon({ className = "size-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5">
      <rect x="4" y="4.5" width="16" height="4" rx="1.2" />
      <rect x="4" y="10" width="16" height="4" rx="1.2" />
      <rect x="4" y="15.5" width="16" height="4" rx="1.2" />
    </svg>
  );
}

export function RepsIcon({ className = "size-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 5.2a6.6 6.6 0 1 1-4.8 2" />
      <path d="M6.2 4.2v4.6h4.4" />
    </svg>
  );
}

export function RestIcon({ className = "size-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="13" r="6.2" />
      <path d="M12 13V9.2M9.2 4.2h5.6M12 13.2 14.6 15" />
    </svg>
  );
}

export function ModeIcon({
  mode,
  colored = true,
  className = "h-5 w-7",
}: {
  mode: Mode;
  colored?: boolean;
  className?: string;
}) {
  return <PngIcon name={mode} muted={!colored} className={className} />;
}

export function ActivityIcon({
  kind,
  colored = true,
  className = "size-8",
}: {
  kind: "sport" | "rest";
  colored?: boolean;
  className?: string;
}) {
  return <PngIcon name={kind} muted={!colored} className={className} />;
}

export function WorkoutRestMascot({
  kind,
  colored = true,
  className = "size-8",
}: {
  kind: "sport" | "rest";
  colored?: boolean;
  className?: string;
}) {
  return <PngIcon name={kind} muted={!colored} className={className} />;
}

export function EquipmentIcon({ equipment, className = "size-4" }: { equipment: "bodyweight" | "dumbbell"; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      {equipment === "dumbbell" ? (
        <>
          <path d="M4 9.2h4.2v5.6H4ZM15.8 9.2H20v5.6h-4.2Z" />
          <path d="M8.2 11.4h7.6" />
        </>
      ) : (
        <>
          <circle cx="12" cy="5" r="2" />
          <path d="M9.2 9.2h5.6l.8 4.2h1.6v1.6h-2.4l-.8 5.2h-1.6l.8-5.2H10l-.8 5.2H7.6l.8-5.2H6v-1.6h1.8Z" />
        </>
      )}
    </svg>
  );
}

export function ExerciseThumb({ id, name, size = 56 }: { id: string; name: string; size?: number }) {
  const height = Math.round(size * 1.15);
  return (
    <span
      role="img"
      aria-label={`${name}示意图，非真人，不是医学图谱`}
      className="pose-thumb inline-flex shrink-0 items-center justify-center text-primary"
      style={{ width: size, height }}
    >
      <ExerciseGlyph id={id} className="h-[92%] w-[92%]" />
    </span>
  );
}
