/** AI 真人底图样张：只配置少数动作，其余动作继续用 lib/pose-drawing 的矢量图。 */
export interface PosePhotoCallout {
  n: number;
  text: string;
  /** 气泡左上角 */
  x: number;
  y: number;
  /** 引线落点 */
  anchor: { x: number; y: number };
  side: "left" | "right";
}

export interface PosePhotoMuscle {
  kind: "ellipse" | "line";
  color: string;
  opacity: number;
  cx?: number;
  cy?: number;
  rx?: number;
  ry?: number;
  rotate?: number;
  x1?: number;
  y1?: number;
  x2?: number;
  y2?: number;
  width?: number;
}

export interface PosePhotoConfig {
  image: string;
  title: string;
  phase: string;
  /** 理想姿势参考线，按 SVG 画布 640×512 坐标 */
  posture: Array<{ x: number; y: number }>;
  /** 从当前位置指向理想位置的修正箭头 */
  correction?: { from: { x: number; y: number }; to: { x: number; y: number } };
  muscles: PosePhotoMuscle[];
  points: Array<{ x: number; y: number; label: string }>;
  callouts: PosePhotoCallout[];
}

const CALLOUT_WIDTH = 156;

export const POSE_PHOTO_CALLOUT_WIDTH = CALLOUT_WIDTH;

const POSE_PHOTOS: Record<string, PosePhotoConfig> = {
  "bw-pushup-knee": {
    image: "/exercises/ai/knee-pushup-base.png",
    title: "先把身体摆成一条线",
    phase: "发力",
    posture: [
      { x: 501, y: 355 },
      { x: 434, y: 326 },
      { x: 95, y: 442 },
    ],
    correction: { from: { x: 210, y: 232 }, to: { x: 230, y: 380 } },
    muscles: [
      { kind: "ellipse", cx: 376, cy: 320, rx: 52, ry: 27, rotate: -12, color: "#2f8f74", opacity: 0.34 },
      { kind: "line", x1: 434, y1: 340, x2: 312, y2: 442, width: 14, color: "#2f8f74", opacity: 0.32 },
      { kind: "line", x1: 312, y1: 442, x2: 543, y2: 470, width: 10, color: "#2f8f74", opacity: 0.28 },
      { kind: "ellipse", cx: 300, cy: 330, rx: 58, ry: 22, rotate: -8, color: "#d99a4e", opacity: 0.26 },
    ],
    points: [
      { x: 376, y: 320, label: "胸大肌" },
      { x: 543, y: 470, label: "手掌压地" },
    ],
    callouts: [
      { n: 1, text: "双手略宽于肩", x: 462, y: 388, anchor: { x: 543, y: 470 }, side: "right" },
      { n: 2, text: "胸大肌发力", x: 462, y: 286, anchor: { x: 376, y: 320 }, side: "right" },
      { n: 3, text: "髋部再低一点", x: 18, y: 178, anchor: { x: 203, y: 211 }, side: "left" },
      { n: 4, text: "耳肩髋膝一线", x: 18, y: 300, anchor: { x: 330, y: 365 }, side: "left" },
    ],
  },
};

export function getPosePhoto(exerciseId: string): PosePhotoConfig | null {
  return POSE_PHOTOS[exerciseId] ?? null;
}

export function hasPosePhoto(exerciseId: string): boolean {
  return Boolean(POSE_PHOTOS[exerciseId]);
}
