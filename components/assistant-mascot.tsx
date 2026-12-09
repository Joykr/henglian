"use client";

import { useId } from "react";
import { useStore } from "@/components/store";

export type MascotMood =
  | "idle"
  | "listening"
  | "thinking"
  | "talking"
  | "cheer"
  | "comfort";

export const MASCOT_MOOD_LABEL: Record<MascotMood, string> = {
  idle: "随时陪你",
  listening: "认真听你说",
  thinking: "正在想办法",
  talking: "正在回答",
  cheer: "一起加油",
  comfort: "慢慢来，别急",
};

const INK = "#2d3a33";
const LEAF_LIGHT = "#7ec195";
const LEAF_DARK = "#59966f";
const BAND_CREAM = "#faf8f2";
const BAND_STRIPE = "#4e8663";
const BELLY = "#e3f2e8";
const CHEEK = "#f2a696";
const FOOT = "#6b9e7e";

export function AssistantMascot({
  mood = "idle",
  size = 48,
  className = "",
  animated = true,
}: {
  mood?: MascotMood;
  size?: number;
  className?: string;
  animated?: boolean;
}) {
  const { state } = useStore();
  const uid = useId().replace(/:/g, "");
  const bodyGradId = `mascot-body-${uid}`;
  const clipBodyId = `mascot-clip-${uid}`;

  // 曜石黑主题：黑金 AI 健身伙伴形象，保留尺寸与动画容器约定。
  if (state.settings.skin === "obsidian") {
    const src = mood === "cheer" || mood === "talking"
      ? "/design-icons/obsidian/mascot-cheer.png"
      : "/design-icons/obsidian/mascot-idle.png";
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt=""
        aria-hidden="true"
        width={size}
        height={size}
        className={`shrink-0 select-none object-contain ${animated ? "mascot-float" : ""} ${className}`}
        style={{ width: size, height: size }}
      />
    );
  }

  // 粉小猪主题下用场景插画替换豆芽 SVG，保留尺寸与动画容器约定。
  if (state.settings.skin === "piggy") {
    const src = mood === "cheer" || mood === "talking"
      ? "/design-icons/piggy/mascot-cheer.png"
      : "/design-icons/piggy/mascot-idle.png";
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt=""
        aria-hidden="true"
        width={size}
        height={size}
        className={`shrink-0 select-none object-contain ${animated ? "mascot-float" : ""} ${className}`}
        style={{ width: size, height: size }}
      />
    );
  }

  const bodyAnimClass = animated
    ? mood === "talking"
      ? "mascot-talk"
      : mood === "cheer"
        ? "mascot-cheer"
        : "mascot-float"
    : "";

  const bodyTransform = mood === "listening" ? "rotate(-4 60 72)" : undefined;

  return (
    <svg
      viewBox="0 0 120 120"
      width={size}
      height={size}
      aria-hidden="true"
      className={`shrink-0 select-none overflow-visible ${className}`}
    >
      <defs>
        <linearGradient id={bodyGradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#9ad0ad" />
          <stop offset="100%" stopColor="#72a785" />
        </linearGradient>
        <clipPath id={clipBodyId}>
          <path d="M60 27 C80 27 93 41 93 64 C93 88 81 103 60 103 C39 103 27 88 27 64 C27 41 40 27 60 27 Z" />
        </clipPath>
      </defs>

      {/* 地面柔和阴影 */}
      <ellipse cx="60" cy="110" rx="25" ry="4" fill={INK} fillOpacity="0.11" />

      <g className={bodyAnimClass} transform={bodyTransform}>
        {/* 脚丫 */}
        <ellipse
          cx="45"
          cy="103"
          rx="8.5"
          ry="5.2"
          fill={FOOT}
          stroke={INK}
          strokeWidth="3.2"
        />
        <ellipse
          cx="75"
          cy="103"
          rx="8.5"
          ry="5.2"
          fill={FOOT}
          stroke={INK}
          strokeWidth="3.2"
        />

        {/* 头顶双叶嫩芽 */}
        <g className={animated ? "mascot-sway" : ""}>
          <path
            d="M60 28 C60 22 60 18 60 15"
            fill="none"
            stroke={INK}
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <path
            d="M60 18 C51 11 42 13 41 19 C40 24 49 26 60 20 Z"
            fill={LEAF_LIGHT}
            stroke={INK}
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <path
            d="M60 17 C67 7 79 8 81 15 C82 21 71 24 60 19 Z"
            fill={LEAF_DARK}
            stroke={INK}
            strokeWidth="3"
            strokeLinejoin="round"
          />
        </g>

        {/* 左臂（随情绪变化） */}
        {mood === "idle" || mood === "listening" || mood === "thinking" ? (
          <path
            d="M28 66 C20 71 19 80 25 83 C29 85 33 81 33 76"
            fill="#88bd9b"
            stroke={INK}
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ) : null}
        {mood === "talking" ? (
          <path
            d="M28 65 C18 60 15 51 20 47 C24 44 29 48 31 55"
            fill="#88bd9b"
            stroke={INK}
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ) : null}
        {mood === "cheer" ? (
          <g>
            <path
              d="M29 58 C18 49 17 37 22 30"
              fill="none"
              stroke={INK}
              strokeWidth="7.4"
              strokeLinecap="round"
            />
            <path
              d="M29 58 C18 49 17 37 22 30"
              fill="none"
              stroke="#88bd9b"
              strokeWidth="3.2"
              strokeLinecap="round"
            />
            {/* 左手小哑铃 */}
            <g transform="translate(21 26) rotate(-25)">
              <line x1="-10" y1="0" x2="10" y2="0" stroke={INK} strokeWidth="3.2" strokeLinecap="round" />
              <rect x="-13" y="-5.5" width="5.5" height="11" rx="2.75" fill="#f0b654" stroke={INK} strokeWidth="2.5" />
              <rect x="7.5" y="-5.5" width="5.5" height="11" rx="2.75" fill="#f0b654" stroke={INK} strokeWidth="2.5" />
            </g>
          </g>
        ) : null}

        {/* 圆润身体轮廓 */}
        <path
          d="M60 27 C80 27 93 41 93 64 C93 88 81 103 60 103 C39 103 27 88 27 64 C27 41 40 27 60 27 Z"
          fill={`url(#${bodyGradId})`}
          stroke={INK}
          strokeWidth="3.4"
          strokeLinejoin="round"
        />

        {/* 运动发带（裁剪在头部轮廓内） */}
        <g clipPath={`url(#${clipBodyId})`}>
          <path
            d="M24 37 Q60 44 96 37 L96 46 Q60 53 24 46 Z"
            fill={BAND_CREAM}
            stroke={INK}
            strokeWidth="2.8"
          />
          <rect
            x="53"
            y="40"
            width="14"
            height="6"
            rx="3"
            fill={BAND_STRIPE}
          />
        </g>
        {/* 补描头顶外框，保持发带边缘利落 */}
        <path
          d="M60 27 C80 27 93 41 93 64 C93 88 81 103 60 103 C39 103 27 88 27 64 C27 41 40 27 60 27 Z"
          fill="none"
          stroke={INK}
          strokeWidth="3.4"
          strokeLinejoin="round"
        />

        {/* 浅薄荷色肚皮 */}
        <ellipse cx="60" cy="83" rx="20" ry="13.5" fill={BELLY} />

        {/* 腮红 */}
        <ellipse cx="39" cy="67" rx="5.2" ry="3.2" fill={CHEEK} fillOpacity="0.82" />
        <ellipse cx="81" cy="67" rx="5.2" ry="3.2" fill={CHEEK} fillOpacity="0.82" />

        {/* 五官表情 */}
        {mood === "idle" ? (
          <g>
            <circle cx="46" cy="58" r="4" fill={INK} />
            <circle cx="47.3" cy="56.5" r="1.4" fill="#ffffff" />
            <circle cx="74" cy="58" r="4" fill={INK} />
            <circle cx="75.3" cy="56.5" r="1.4" fill="#ffffff" />
            <path
              d="M53 66 Q60 72 67 66"
              fill="none"
              stroke={INK}
              strokeWidth="3"
              strokeLinecap="round"
            />
          </g>
        ) : null}

        {mood === "listening" ? (
          <g>
            <path
              d="M42 51 Q46 49 50 51"
              fill="none"
              stroke={INK}
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <path
              d="M70 51 Q74 49 78 51"
              fill="none"
              stroke={INK}
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <circle cx="47" cy="58.5" r="4.3" fill={INK} />
            <circle cx="48.5" cy="57.2" r="1.5" fill="#ffffff" />
            <circle cx="75" cy="58.5" r="4.3" fill={INK} />
            <circle cx="76.5" cy="57.2" r="1.5" fill="#ffffff" />
            <path
              d="M56 67 Q60 70 64 67"
              fill="none"
              stroke={INK}
              strokeWidth="2.8"
              strokeLinecap="round"
            />
          </g>
        ) : null}

        {mood === "thinking" ? (
          <g>
            <path
              d="M41 51 Q46 48 50 51"
              fill="none"
              stroke={INK}
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <path
              d="M70 50 Q74 47 79 50"
              fill="none"
              stroke={INK}
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <circle cx="47.5" cy="57" r="3.9" fill={INK} />
            <circle cx="48.8" cy="55.3" r="1.4" fill="#ffffff" />
            <circle cx="75.5" cy="57" r="3.9" fill={INK} />
            <circle cx="76.8" cy="55.3" r="1.4" fill="#ffffff" />
            <path
              d="M55 67 Q60 65.2 65 67"
              fill="none"
              stroke={INK}
              strokeWidth="2.8"
              strokeLinecap="round"
            />
          </g>
        ) : null}

        {mood === "talking" ? (
          <g>
            <path
              d="M41 58 Q46 53 51 58"
              fill="none"
              stroke={INK}
              strokeWidth="3.2"
              strokeLinecap="round"
            />
            <path
              d="M69 58 Q74 53 79 58"
              fill="none"
              stroke={INK}
              strokeWidth="3.2"
              strokeLinecap="round"
            />
            <path
              d="M53 64 Q60 64 67 64 Q67 74 60 74 Q53 74 53 64 Z"
              fill="#d8685f"
              stroke={INK}
              strokeWidth="2.8"
              strokeLinejoin="round"
            />
            <path d="M56 70.5 Q60 68 64 70.5 Q62 73 60 73 Q58 73 56 70.5 Z" fill="#f5a298" />
          </g>
        ) : null}

        {mood === "cheer" ? (
          <g>
            <path
              d="M41 58 Q46 52 51 58"
              fill="none"
              stroke={INK}
              strokeWidth="3.2"
              strokeLinecap="round"
            />
            <path
              d="M69 58 Q74 52 79 58"
              fill="none"
              stroke={INK}
              strokeWidth="3.2"
              strokeLinecap="round"
            />
            <path
              d="M51 64 Q60 75 69 64 Z"
              fill="#d8685f"
              stroke={INK}
              strokeWidth="2.8"
              strokeLinejoin="round"
            />
          </g>
        ) : null}

        {mood === "comfort" ? (
          <g>
            <path
              d="M41 52 Q46 50 51 53"
              fill="none"
              stroke={INK}
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <path
              d="M69 53 Q74 50 79 52"
              fill="none"
              stroke={INK}
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <circle cx="46" cy="59" r="3.8" fill={INK} />
            <circle cx="47.2" cy="57.7" r="1.4" fill="#ffffff" />
            <circle cx="74" cy="59" r="3.8" fill={INK} />
            <circle cx="75.2" cy="57.7" r="1.4" fill="#ffffff" />
            <path
              d="M54 67.5 Q60 71.5 66 67.5"
              fill="none"
              stroke={INK}
              strokeWidth="2.9"
              strokeLinecap="round"
            />
            {/* 额角小汗滴 */}
            <path
              d="M84 48 C84 48 88 53 88 55.5 A4 4 0 1 1 80 55.5 C80 53 84 48 84 48 Z"
              fill="#9bd0f0"
              stroke={INK}
              strokeWidth="2.2"
            />
          </g>
        ) : null}

        {/* 右臂 / 前手动作 */}
        {mood === "idle" ? (
          <path
            d="M91 63 C102 55 106 46 100 42 C96 39 91 44 89 51"
            fill="#88bd9b"
            stroke={INK}
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className={animated ? "mascot-arm-wave" : ""}
          />
        ) : null}

        {mood === "listening" ? (
          <path
            d="M91 66 C101 63 103 53 97 49 C93 47 89 52 89 58"
            fill="#88bd9b"
            stroke={INK}
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ) : null}

        {mood === "thinking" ? (
          <g>
            <path
              d="M90 66 C98 76 80 82 68 74"
              fill="none"
              stroke={INK}
              strokeWidth="7.2"
              strokeLinecap="round"
            />
            <path
              d="M90 66 C98 76 80 82 68 74"
              fill="none"
              stroke="#88bd9b"
              strokeWidth="3.2"
              strokeLinecap="round"
            />
          </g>
        ) : null}

        {mood === "talking" ? (
          <path
            d="M92 65 C102 60 105 51 100 47 C96 44 91 48 89 55"
            fill="#88bd9b"
            stroke={INK}
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ) : null}

        {mood === "cheer" ? (
          <g>
            <path
              d="M91 58 C102 49 103 37 98 30"
              fill="none"
              stroke={INK}
              strokeWidth="7.4"
              strokeLinecap="round"
            />
            <path
              d="M91 58 C102 49 103 37 98 30"
              fill="none"
              stroke="#88bd9b"
              strokeWidth="3.2"
              strokeLinecap="round"
            />
            {/* 右手小哑铃 */}
            <g transform="translate(99 26) rotate(25)">
              <line x1="-10" y1="0" x2="10" y2="0" stroke={INK} strokeWidth="3.2" strokeLinecap="round" />
              <rect x="-13" y="-5.5" width="5.5" height="11" rx="2.75" fill="#f0b654" stroke={INK} strokeWidth="2.5" />
              <rect x="7.5" y="-5.5" width="5.5" height="11" rx="2.75" fill="#f0b654" stroke={INK} strokeWidth="2.5" />
            </g>
          </g>
        ) : null}

        {mood === "comfort" ? (
          <g>
            <path
              d="M29 66 C34 76 46 82 55 78"
              fill="none"
              stroke={INK}
              strokeWidth="7"
              strokeLinecap="round"
            />
            <path
              d="M29 66 C34 76 46 82 55 78"
              fill="none"
              stroke="#88bd9b"
              strokeWidth="3"
              strokeLinecap="round"
            />
            <path
              d="M91 66 C86 76 74 82 65 78"
              fill="none"
              stroke={INK}
              strokeWidth="7"
              strokeLinecap="round"
            />
            <path
              d="M91 66 C86 76 74 82 65 78"
              fill="none"
              stroke="#88bd9b"
              strokeWidth="3"
              strokeLinecap="round"
            />
          </g>
        ) : null}

        {/* 状态氛围小点缀 */}
        {mood === "listening" ? (
          <g fill="none" stroke={LEAF_DARK} strokeWidth="2.4" strokeLinecap="round">
            <path d="M104 46 Q109 53 104 60" />
            <path d="M109 42 Q116 53 109 64" opacity="0.7" />
          </g>
        ) : null}

        {mood === "thinking" ? (
          <g className={animated ? "mascot-bubble" : ""}>
            <circle cx="95" cy="37" r="2.7" fill="#dceee2" stroke={INK} strokeWidth="2" />
            <circle cx="102" cy="27" r="3.9" fill="#dceee2" stroke={INK} strokeWidth="2" />
            <circle cx="108" cy="14" r="5.3" fill="#faf8f2" stroke={INK} strokeWidth="2.2" />
          </g>
        ) : null}

        {mood === "talking" ? (
          <g className={animated ? "mascot-sparkle" : ""}>
            <path
              d="M104 28 L106 33 L111 35 L106 37 L104 42 L102 37 L97 35 L102 33 Z"
              fill="#f0b654"
              stroke={INK}
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
          </g>
        ) : null}

        {mood === "cheer" ? (
          <g className={animated ? "mascot-sparkle" : ""}>
            <path
              d="M9 48 L11 52 L15 54 L11 56 L9 60 L7 56 L3 54 L7 52 Z"
              fill="#f0b654"
              stroke={INK}
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <path
              d="M111 48 L113 52 L117 54 L113 56 L111 60 L109 56 L105 54 L109 52 Z"
              fill="#f0b654"
              stroke={INK}
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
          </g>
        ) : null}

        {mood === "comfort" ? (
          <path
            d="M103 44 C103 40 108 38 110 42 C112 38 117 40 117 44 C117 48 110 53 110 53 C110 53 103 48 103 44 Z"
            fill="#f08275"
            stroke={INK}
            strokeWidth="2"
            strokeLinejoin="round"
          />
        ) : null}
      </g>
    </svg>
  );
}

const AVATAR_BODY_PATH =
  "M48 25 C69 25 83 40 83 66 C83 92 70 107 48 107 C26 107 13 92 13 66 C13 40 27 25 48 25 Z";

/**
 * 小衡默认头像半身特写插画，适配圆角方形头像框，支持训练进行中的表情切换。
 */
export function MascotAvatar({
  active = false,
  animated = true,
  className = "",
}: {
  active?: boolean;
  animated?: boolean;
  className?: string;
}) {
  const { state } = useStore();
  const uid = useId().replace(/:/g, "");
  const bodyGradId = `avatar-body-${uid}`;
  const clipBodyId = `avatar-clip-${uid}`;

  if (state.settings.skin === "obsidian") {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={active ? "/design-icons/obsidian/avatar-2.png" : "/design-icons/obsidian/avatar-1.png"}
        alt=""
        aria-hidden="true"
        className={`block size-full select-none object-contain ${className}`}
      />
    );
  }

  if (state.settings.skin === "piggy") {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={active ? "/design-icons/piggy/avatar-2.png" : "/design-icons/piggy/avatar-1.png"}
        alt=""
        aria-hidden="true"
        className={`block size-full select-none object-contain ${className}`}
      />
    );
  }

  return (
    <svg
      viewBox="0 0 96 96"
      aria-hidden="true"
      className={`block size-full select-none ${className}`}
    >
      <defs>
        <linearGradient id={bodyGradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#9ad0ad" />
          <stop offset="100%" stopColor="#72a785" />
        </linearGradient>
        <clipPath id={clipBodyId}>
          <path d={AVATAR_BODY_PATH} />
        </clipPath>
      </defs>

      {/* 背景柔光与小点缀 */}
      <circle cx="48" cy="56" r="34" fill="#ffffff" fillOpacity="0.45" />
      <circle cx="16" cy="21" r="2.8" fill="#9ad0ad" fillOpacity="0.55" />

      {/* 头顶双叶嫩芽 */}
      <g className={animated ? "mascot-sway" : ""}>
        <path
          d="M48 27 C48 21 48 17 48 14"
          fill="none"
          stroke={INK}
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        <path
          d="M48 17 C39 10 30 12 29 18 C28 23 37 25 48 19 Z"
          fill={LEAF_LIGHT}
          stroke={INK}
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <path
          d="M48 16 C55 6 67 7 69 14 C70 20 59 23 48 18 Z"
          fill={LEAF_DARK}
          stroke={INK}
          strokeWidth="3"
          strokeLinejoin="round"
        />
      </g>

      {/* 近景半身轮廓 */}
      <path
        d={AVATAR_BODY_PATH}
        fill={`url(#${bodyGradId})`}
        stroke={INK}
        strokeWidth="3.4"
        strokeLinejoin="round"
      />

      {/* 运动发带（裁剪在头部轮廓内） */}
      <g clipPath={`url(#${clipBodyId})`}>
        <path
          d="M10 36 Q48 44 86 36 L86 46 Q48 54 10 46 Z"
          fill={BAND_CREAM}
          stroke={INK}
          strokeWidth="2.8"
        />
        <rect
          x="40.5"
          y="39.5"
          width="15"
          height="6.5"
          rx="3.25"
          fill={BAND_STRIPE}
        />
      </g>
      <path
        d={AVATAR_BODY_PATH}
        fill="none"
        stroke={INK}
        strokeWidth="3.4"
        strokeLinejoin="round"
      />

      {/* 浅薄荷色肚皮 */}
      <ellipse cx="48" cy="87" rx="22" ry="15" fill={BELLY} />

      {/* 腮红 */}
      <ellipse cx="26.5" cy="68" rx="5.6" ry="3.4" fill={CHEEK} fillOpacity="0.82" />
      <ellipse cx="69.5" cy="68" rx="5.6" ry="3.4" fill={CHEEK} fillOpacity="0.82" />

      {/* 招手小爪（位于右下角标上方） */}
      <path
        d="M81 68 C88 63 91 56 87 53 C84 51 80 55 79 61"
        fill="#88bd9b"
        stroke={INK}
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={animated ? "mascot-arm-wave" : ""}
      />

      {/* 表情 */}
      {!active ? (
        <g>
          <circle cx="34" cy="58.5" r="4.3" fill={INK} />
          <circle cx="35.4" cy="57" r="1.5" fill="#ffffff" />
          <circle cx="62" cy="58.5" r="4.3" fill={INK} />
          <circle cx="63.4" cy="57" r="1.5" fill="#ffffff" />
          <path
            d="M40.5 67 Q48 73.5 55.5 67"
            fill="none"
            stroke={INK}
            strokeWidth="3.1"
            strokeLinecap="round"
          />
        </g>
      ) : (
        <g>
          <path
            d="M29 59 Q34 52.5 39 59"
            fill="none"
            stroke={INK}
            strokeWidth="3.3"
            strokeLinecap="round"
          />
          <path
            d="M57 59 Q62 52.5 67 59"
            fill="none"
            stroke={INK}
            strokeWidth="3.3"
            strokeLinecap="round"
          />
          <path
            d="M39.5 65.5 Q48 76.5 56.5 65.5 Z"
            fill="#d8685f"
            stroke={INK}
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
          <g className={animated ? "mascot-sparkle" : ""}>
            <path
              d="M80 13 L81.8 18.2 L87 20 L81.8 21.8 L80 27 L78.2 21.8 L73 20 L78.2 18.2 Z"
              fill="#f0b654"
              stroke={INK}
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
          </g>
        </g>
      )}
    </svg>
  );
}
