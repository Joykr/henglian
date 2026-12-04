import type { SessionFocus } from "@/lib/programs";

/** 同一页面两次主动气泡的最小间隔（30 分钟）。 */
export const TIP_INTERVAL_MS = 30 * 60 * 1000;
/** 进入页面后气泡延迟弹出的时间。 */
export const TIP_DELAY_MS = 1500;
/** 气泡停留时长。 */
export const TIP_VISIBLE_MS = 4500;
/** 气泡收缩动画时长。 */
export const TIP_COLLAPSE_MS = 220;

export type TipAccent = "sage" | "amber";

export interface SceneTip {
  id: string;
  text: string;
  /** 需要在气泡里着色的重点词，必须是 text 的子串。 */
  highlight?: string;
  accent?: TipAccent;
  /** 点击气泡后自动发送给衡练助手的提问。 */
  prompt: string;
}

const TIME_TIPS: SceneTip[] = [
  {
    id: "morning",
    text: "早安！拉伸 5 分钟唤醒身体吧",
    highlight: "拉伸 5 分钟",
    accent: "sage",
    prompt: "早上做哪 3 个拉伸能唤醒身体？帮我按居家条件安排。",
  },
  {
    id: "noon",
    text: "午休别久坐，起来活动下肩颈",
    highlight: "活动下肩颈",
    accent: "amber",
    prompt: "久坐一上午了，怎么快速放松肩颈？给我几个不需要器械的动作。",
  },
  {
    id: "evening",
    text: "晚间训练黄金期，今天练哪块？",
    highlight: "今天练哪块",
    accent: "sage",
    prompt: "今晚训练时间有限，帮我按当前计划推荐今天练哪块、怎么安排强度。",
  },
  {
    id: "night",
    text: "夜深啦，早睡也是训练的一部分🌙",
    highlight: "早睡",
    accent: "amber",
    prompt: "睡前有哪些放松动作能帮助入睡？告诉我怎么做、做多久。",
  },
];

const BODY_TIPS: Record<SessionFocus, SceneTip> = {
  chest: {
    id: "focus-upper",
    text: "沉肩不耸肩，发力更精准",
    highlight: "沉肩不耸肩",
    accent: "sage",
    prompt: "做胸背肩动作时总是耸肩，怎么沉肩、发力才更精准？",
  },
  back: {
    id: "focus-upper",
    text: "沉肩不耸肩，发力更精准",
    highlight: "沉肩不耸肩",
    accent: "sage",
    prompt: "做胸背肩动作时总是耸肩，怎么沉肩、发力才更精准？",
  },
  shoulders: {
    id: "focus-upper",
    text: "沉肩不耸肩，发力更精准",
    highlight: "沉肩不耸肩",
    accent: "sage",
    prompt: "做胸背肩动作时总是耸肩，怎么沉肩、发力才更精准？",
  },
  arms: {
    id: "focus-upper",
    text: "沉肩不耸肩，发力更精准",
    highlight: "沉肩不耸肩",
    accent: "sage",
    prompt: "做上肢动作时总是耸肩，怎么沉肩、发力才更精准？",
  },
  glutes: {
    id: "focus-lower",
    text: "膝盖顺着脚尖方向，护好关节",
    highlight: "膝盖顺着脚尖方向",
    accent: "amber",
    prompt: "练臀腿时膝盖怎么对齐脚尖、保护关节？帮我讲讲常见错误。",
  },
  legs: {
    id: "focus-lower",
    text: "膝盖顺着脚尖方向，护好关节",
    highlight: "膝盖顺着脚尖方向",
    accent: "amber",
    prompt: "练臀腿时膝盖怎么对齐脚尖、保护关节？帮我讲讲常见错误。",
  },
  core: {
    id: "focus-core",
    text: "别憋气，发力时轻轻呼气",
    highlight: "轻轻呼气",
    accent: "sage",
    prompt: "核心训练时发力该怎么呼吸？总是憋气要怎么纠正？",
  },
  conditioning: {
    id: "focus-core",
    text: "别憋气，发力时轻轻呼气",
    highlight: "轻轻呼气",
    accent: "sage",
    prompt: "燃脂训练时发力该怎么呼吸？总是憋气要怎么纠正？",
  },
};

const PAGE_TIPS: Record<string, SceneTip> = {
  "/": {
    id: "page-today",
    text: "今天练哪块？先看看计划",
    highlight: "今天练哪块",
    accent: "amber",
    prompt: "帮我按当前计划推荐今天练哪块、怎么安排强度。",
  },
  "/library": {
    id: "page-library",
    text: "挑动作前，先想好练哪块",
    highlight: "先想好练哪块",
    accent: "sage",
    prompt: "我想练某个部位，怎么在动作库里挑到合适的动作？",
  },
  "/calendar": {
    id: "page-calendar",
    text: "练完记得回来打个卡",
    highlight: "打个卡",
    accent: "amber",
    prompt: "怎么坚持训练打卡才不容易中断？给我一个简单的方法。",
  },
  "/data": {
    id: "page-data",
    text: "坚持的痕迹，都在这里",
    highlight: "坚持的痕迹",
    accent: "sage",
    prompt: "帮我看看最近的训练数据，给一点继续坚持的建议。",
  },
};

const DEFAULT_TIP: SceneTip = {
  id: "page-default",
  text: "今天想练点什么？问我吧",
  highlight: "问我吧",
  accent: "amber",
  prompt: "今天适合练什么？帮我按当前状态推荐。",
};

/** 24 小时制的小数小时，例如 21:30 -> 21.5。 */
function hourOfDay(now: Date): number {
  return now.getHours() + now.getMinutes() / 60;
}

/** 四个问候时段：06-10、12-14、18-21:30、22:30 以后（含凌晨）。 */
export function timeTip(now: Date = new Date()): SceneTip | null {
  const hour = hourOfDay(now);
  if (hour >= 6 && hour < 10) return TIME_TIPS[0];
  if (hour >= 12 && hour < 14) return TIME_TIPS[1];
  if (hour >= 18 && hour < 21.5) return TIME_TIPS[2];
  if (hour >= 22.5 || hour < 6) return TIME_TIPS[3];
  return null;
}

/**
 * 按页面与当下场景挑一句提示：
 * 今日页已选部位优先，其次时间段问候，最后按页面补一句陪伴提示。
 */
export function pickTip(pathname: string, focus: SessionFocus | null, now: Date = new Date()): SceneTip {
  if (pathname === "/" && focus && BODY_TIPS[focus]) return BODY_TIPS[focus];
  const greeting = timeTip(now);
  if (greeting) return greeting;
  return PAGE_TIPS[pathname] ?? DEFAULT_TIP;
}

/** 距离上次弹出是否已满 30 分钟；异常时间戳（如未来时间）视为不可弹出。 */
export function canShowTip(lastShownAt: number | null | undefined, now: number = Date.now()): boolean {
  if (lastShownAt === null || lastShownAt === undefined) return true;
  if (!Number.isFinite(lastShownAt)) return false;
  return now - lastShownAt >= TIP_INTERVAL_MS;
}
