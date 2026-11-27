import { getMuscleTarget, type MuscleId } from "@/lib/muscle-targets";

export type V3 = [number, number, number];

export interface JointAngles {
  rootX: number;
  rootY: number;
  rootZ: number;
  rootPitch: number;
  rootYaw: number;
  rootRoll: number;
  spine: number;
  chest: number;
  neck: number;
  lFlex: number;
  lAbd: number;
  lTwist: number;
  lElbow: number;
  rFlex: number;
  rAbd: number;
  rTwist: number;
  rElbow: number;
  lHip: number;
  lHipAbd: number;
  lKnee: number;
  lAnkle: number;
  rHip: number;
  rHipAbd: number;
  rKnee: number;
  rAnkle: number;
  breath: number;
}

export type PropKind = "bells" | "bell-one" | "goblet" | "hip-bell" | "towel" | "bench" | "wall-front" | "wall-back" | "mat";
export type MotionView = "front" | "side" | "back";

export interface MotionPhase {
  id: "start" | "lower" | "effort" | "return";
  label: string;
  at: number;
  pose: JointAngles;
}

export interface MotionClip {
  id: string;
  view: MotionView;
  props: PropKind[];
  isometric: boolean;
  duration: number;
  phases: MotionPhase[];
}

export interface FigureFrame {
  torso: V3[];
  lArm: V3[];
  rArm: V3[];
  lLeg: V3[];
  rLeg: V3[];
  lHand: V3;
  rHand: V3;
  lElbow: V3;
  rElbow: V3;
  lKnee: V3;
  rKnee: V3;
  chest: V3;
  hips: V3;
  head: V3;
  forward: V3;
  right: V3;
  up: V3;
  cloud: V3[];
}

export type Region =
  | "pec"
  | "deltFront"
  | "deltMid"
  | "deltRear"
  | "biceps"
  | "triceps"
  | "forearm"
  | "abs"
  | "oblique"
  | "lat"
  | "trap"
  | "rhomboid"
  | "erector"
  | "glute"
  | "quad"
  | "hamstring"
  | "calf"
  | "hipFlexor";

export const REGIONS: Region[] = [
  "pec", "deltFront", "deltMid", "deltRear", "biceps", "triceps", "forearm",
  "abs", "oblique", "lat", "trap", "rhomboid", "erector", "glute", "quad", "hamstring", "calf", "hipFlexor",
];

const MUSCLE_REGION: Record<MuscleId, Region> = {
  "pec-major": "pec",
  "delt-front": "deltFront",
  "delt-mid": "deltMid",
  "delt-rear": "deltRear",
  biceps: "biceps",
  brachialis: "biceps",
  triceps: "triceps",
  forearm: "forearm",
  abs: "abs",
  oblique: "oblique",
  serratus: "pec",
  trap: "trap",
  lat: "lat",
  rhomboid: "rhomboid",
  erector: "erector",
  "glute-max": "glute",
  "glute-med": "glute",
  quad: "quad",
  "hip-flexor": "hipFlexor",
  hamstring: "hamstring",
  calf: "calf",
};

export function vadd(a: V3, b: V3): V3 {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}
export function vsub(a: V3, b: V3): V3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}
export function vmul(a: V3, s: number): V3 {
  return [a[0] * s, a[1] * s, a[2] * s];
}
export function vdot(a: V3, b: V3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}
export function vlen(a: V3): number {
  return Math.hypot(a[0], a[1], a[2]);
}
export function vnorm(a: V3): V3 {
  const len = vlen(a) || 1;
  return [a[0] / len, a[1] / len, a[2] / len];
}
export function vcross(a: V3, b: V3): V3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
export function vlerp(a: V3, b: V3, t: number): V3 {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

function rodrigues(v: V3, axis: V3, deg: number): V3 {
  const r = (deg * Math.PI) / 180;
  const c = Math.cos(r);
  const s = Math.sin(r);
  const k = vnorm(axis);
  const d = vdot(k, v);
  const cr = vcross(k, v);
  return [
    v[0] * c + cr[0] * s + k[0] * d * (1 - c),
    v[1] * c + cr[1] * s + k[1] * d * (1 - c),
    v[2] * c + cr[2] * s + k[2] * d * (1 - c),
  ];
}

function stand(partial: Partial<JointAngles> = {}): JointAngles {
  return {
    rootX: 0, rootY: 0.78, rootZ: 0,
    rootPitch: 0, rootYaw: 0, rootRoll: 0,
    spine: 2, chest: 0, neck: 0,
    lFlex: 6, lAbd: 14, lTwist: 0, lElbow: 8,
    rFlex: 6, rAbd: 14, rTwist: 0, rElbow: 8,
    lHip: 2, lHipAbd: 5, lKnee: 4, lAnkle: 0,
    rHip: 2, rHipAbd: 5, rKnee: 4, rAnkle: 0,
    breath: 0,
    ...partial,
  };
}

function lerpPose(a: JointAngles, b: JointAngles, t: number): JointAngles {
  const out = { ...a };
  (Object.keys(a) as (keyof JointAngles)[]).forEach((key) => {
    out[key] = a[key] + (b[key] - a[key]) * t;
  });
  return out;
}

const DEFAULT_LABELS = ["起始态", "下落", "发力", "还原"] as const;
const PHASE_IDS = ["start", "lower", "effort", "return"] as const;

function makeClip(
  id: string,
  view: MotionView,
  props: PropKind[],
  keys: Array<Partial<JointAngles>>,
  options?: { isometric?: boolean; duration?: number; labels?: string[] },
): MotionClip {
  const isometric = options?.isometric ?? false;
  const labels = options?.labels ?? (isometric ? ["起始态", "吸气", "稳住", "呼气"] : [...DEFAULT_LABELS]);
  const poses = isometric
    ? [0, 1, 2, 3].map((index) => stand({ ...keys[0], breath: [-0.85, 0.15, 0.95, -0.2][index] }))
    : keys.map((key) => stand(key));
  while (poses.length < 4) poses.push(poses[poses.length - 1]);
  return {
    id,
    view,
    props,
    isometric,
    duration: options?.duration ?? (isometric ? 4.2 : 3.2),
    phases: poses.slice(0, 4).map((pose, index) => ({
      id: PHASE_IDS[index],
      label: labels[index] ?? DEFAULT_LABELS[index],
      at: index / 4,
      pose,
    })),
  };
}

const CLIPS: MotionClip[] = [
  makeClip("bw-pushup-knee", "side", ["mat"], [
    { rootPitch: 78, rootY: 0.22, lFlex: 92, rFlex: 92, lAbd: 30, rAbd: 30, lElbow: 16, rElbow: 16, lHip: 18, rHip: 18, lKnee: 96, rKnee: 96 },
    { rootPitch: 80, rootY: 0.16, lFlex: 78, rFlex: 78, lAbd: 34, rAbd: 34, lElbow: 108, rElbow: 108, lHip: 24, rHip: 24, lKnee: 100, rKnee: 100 },
    { rootPitch: 76, rootY: 0.24, lFlex: 96, rFlex: 96, lAbd: 28, rAbd: 28, lElbow: 22, rElbow: 22, lHip: 14, rHip: 14, lKnee: 94, rKnee: 94 },
    { rootPitch: 78, rootY: 0.22, lFlex: 92, rFlex: 92, lAbd: 30, rAbd: 30, lElbow: 16, rElbow: 16, lHip: 18, rHip: 18, lKnee: 96, rKnee: 96 },
  ]),
  makeClip("bw-pushup", "side", ["mat"], [
    { rootPitch: 84, rootY: 0.2, lFlex: 96, rFlex: 96, lAbd: 34, rAbd: 34, lElbow: 14, rElbow: 14, lHip: 6, rHip: 6, spine: 4 },
    { rootPitch: 86, rootY: 0.14, lFlex: 78, rFlex: 78, lAbd: 40, rAbd: 40, lElbow: 104, rElbow: 104, lHip: 10, rHip: 10, spine: 8 },
    { rootPitch: 82, rootY: 0.22, lFlex: 98, rFlex: 98, lAbd: 32, rAbd: 32, lElbow: 20, rElbow: 20, lHip: 4, rHip: 4 },
    { rootPitch: 84, rootY: 0.2, lFlex: 96, rFlex: 96, lAbd: 34, rAbd: 34, lElbow: 14, rElbow: 14, lHip: 6, rHip: 6 },
  ]),
  makeClip("bw-pushup-wide", "side", ["mat"], [
    { rootPitch: 84, rootY: 0.2, lFlex: 94, rFlex: 94, lAbd: 58, rAbd: 58, lElbow: 16, rElbow: 16, lHip: 6, rHip: 6 },
    { rootPitch: 86, rootY: 0.14, lFlex: 76, rFlex: 76, lAbd: 66, rAbd: 66, lElbow: 96, rElbow: 96, lHip: 12, rHip: 12 },
    { rootPitch: 82, rootY: 0.22, lFlex: 98, rFlex: 98, lAbd: 54, rAbd: 54, lElbow: 18, rElbow: 18, lHip: 4, rHip: 4 },
    { rootPitch: 84, rootY: 0.2, lFlex: 94, rFlex: 94, lAbd: 58, rAbd: 58, lElbow: 16, rElbow: 16, lHip: 6, rHip: 6 },
  ]),
  makeClip("bw-pushup-diamond", "side", ["mat"], [
    { rootPitch: 84, rootY: 0.2, lFlex: 100, rFlex: 100, lAbd: 8, rAbd: 8, lElbow: 12, rElbow: 12, lHip: 8, rHip: 8 },
    { rootPitch: 86, rootY: 0.15, lFlex: 86, rFlex: 86, lAbd: 6, rAbd: 6, lElbow: 112, rElbow: 112, lHip: 12, rHip: 12 },
    { rootPitch: 82, rootY: 0.22, lFlex: 104, rFlex: 104, lAbd: 8, rAbd: 8, lElbow: 18, rElbow: 18, lHip: 6, rHip: 6 },
    { rootPitch: 84, rootY: 0.2, lFlex: 100, rFlex: 100, lAbd: 8, rAbd: 8, lElbow: 12, rElbow: 12, lHip: 8, rHip: 8 },
  ]),
  makeClip("bw-floor-skull", "side", ["mat"], [
    { rootPitch: -78, rootY: 0.12, lFlex: 88, rFlex: 88, lAbd: 8, rAbd: 8, lElbow: 28, rElbow: 28, lHip: 20, rHip: 20, lKnee: 40, rKnee: 40 },
    { rootPitch: -78, rootY: 0.12, lFlex: 86, rFlex: 86, lAbd: 8, rAbd: 8, lElbow: 118, rElbow: 118, lHip: 20, rHip: 20, lKnee: 40, rKnee: 40 },
    { rootPitch: -76, rootY: 0.12, lFlex: 92, rFlex: 92, lAbd: 6, rAbd: 6, lElbow: 18, rElbow: 18, lHip: 18, rHip: 18, lKnee: 38, rKnee: 38 },
    { rootPitch: -78, rootY: 0.12, lFlex: 88, rFlex: 88, lAbd: 8, rAbd: 8, lElbow: 28, rElbow: 28, lHip: 20, rHip: 20, lKnee: 40, rKnee: 40 },
  ], { labels: ["起始态", "屈肘下落", "伸肘", "还原"] }),
  makeClip("bw-pike", "side", ["mat"], [
    { rootPitch: 48, rootY: 0.62, spine: -8, lFlex: 158, rFlex: 158, lAbd: 18, rAbd: 18, lElbow: 12, rElbow: 12, lHip: -18, rHip: -18, lKnee: 8, rKnee: 8 },
    { rootPitch: 54, rootY: 0.58, spine: -4, lFlex: 150, rFlex: 150, lAbd: 20, rAbd: 20, lElbow: 48, rElbow: 48, lHip: -12, rHip: -12 },
    { rootPitch: 46, rootY: 0.66, spine: -12, lFlex: 164, rFlex: 164, lAbd: 16, rAbd: 16, lElbow: 10, rElbow: 10, lHip: -24, rHip: -24 },
    { rootPitch: 48, rootY: 0.62, spine: -8, lFlex: 158, rFlex: 158, lAbd: 18, rAbd: 18, lElbow: 12, rElbow: 12, lHip: -18, rHip: -18 },
  ], { labels: ["起始态", "肩部下落", "推起", "还原"] }),
  makeClip("bw-wall-slide", "front", ["wall-front", "mat"], [
    { rootZ: 0.22, lFlex: 70, rFlex: 70, lAbd: 18, rAbd: 18, lElbow: 92, rElbow: 92, spine: 2 },
    { rootZ: 0.24, lFlex: 48, rFlex: 48, lAbd: 16, rAbd: 16, lElbow: 110, rElbow: 110 },
    { rootZ: 0.2, lFlex: 150, rFlex: 150, lAbd: 28, rAbd: 28, lElbow: 16, rElbow: 16, spine: -4 },
    { rootZ: 0.22, lFlex: 70, rFlex: 70, lAbd: 18, rAbd: 18, lElbow: 92, rElbow: 92 },
  ], { labels: ["起始态", "手臂沿墙下滑", "向上滑", "还原"] }),
  makeClip("bw-superman", "back", ["mat"], [
    { rootPitch: 86, rootY: 0.12, lFlex: 18, rFlex: 18, lAbd: 16, rAbd: 16, lElbow: 8, rElbow: 8, lHip: 4, rHip: 4, lKnee: 4, rKnee: 4 },
    { rootPitch: 86, rootY: 0.12, lFlex: 22, rFlex: 22, lAbd: 18, rAbd: 18, lHip: 2, rHip: 2, breath: -0.4 },
    { rootPitch: 84, rootY: 0.16, lFlex: 36, rFlex: 36, lAbd: 22, rAbd: 22, lElbow: 6, rElbow: 6, lHip: -16, rHip: -16, lKnee: 6, rKnee: 6, spine: -12, breath: 0.3 },
    { rootPitch: 86, rootY: 0.13, lFlex: 20, rFlex: 20, lAbd: 16, rAbd: 16, lHip: 0, rHip: 0 },
  ], { labels: ["起始态", "贴地准备", "手脚轻轻抬起", "放下"] }),
  makeClip("bw-prone-y", "back", ["mat"], [
    { rootPitch: 86, rootY: 0.12, lFlex: 120, rFlex: 120, lAbd: 36, rAbd: 36, lElbow: 8, rElbow: 8, lHip: 4, rHip: 4 },
    { rootPitch: 87, rootY: 0.11, lFlex: 112, rFlex: 112, lAbd: 32, rAbd: 32, lHip: 4, rHip: 4 },
    { rootPitch: 84, rootY: 0.14, lFlex: 146, rFlex: 146, lAbd: 42, rAbd: 42, lElbow: 6, rElbow: 6, spine: -8 },
    { rootPitch: 86, rootY: 0.12, lFlex: 120, rFlex: 120, lAbd: 36, rAbd: 36, lElbow: 8, rElbow: 8 },
  ], { labels: ["起始态", "手臂放低", "斜上抬成 Y", "放下"] }),
  makeClip("bw-prone-t", "back", ["mat"], [
    { rootPitch: 86, rootY: 0.12, lFlex: 70, rFlex: 70, lAbd: 70, rAbd: 70, lElbow: 8, rElbow: 8, lHip: 4, rHip: 4 },
    { rootPitch: 87, rootY: 0.11, lFlex: 64, rFlex: 64, lAbd: 48, rAbd: 48 },
    { rootPitch: 84, rootY: 0.14, lFlex: 78, rFlex: 78, lAbd: 88, rAbd: 88, lElbow: 6, rElbow: 6, spine: -6 },
    { rootPitch: 86, rootY: 0.12, lFlex: 70, rFlex: 70, lAbd: 70, rAbd: 70, lElbow: 8, rElbow: 8 },
  ], { labels: ["起始态", "手臂靠拢", "侧平抬成 T", "放下"] }),
  makeClip("bw-prone-w", "back", ["mat"], [
    { rootPitch: 86, rootY: 0.12, lFlex: 48, rFlex: 48, lAbd: 36, rAbd: 36, lElbow: 88, rElbow: 88, lHip: 4, rHip: 4 },
    { rootPitch: 87, rootY: 0.11, lFlex: 42, rFlex: 42, lAbd: 28, rAbd: 28, lElbow: 96, rElbow: 96 },
    { rootPitch: 84, rootY: 0.14, lFlex: 58, rFlex: 58, lAbd: 46, rAbd: 46, lElbow: 78, rElbow: 78, spine: -8 },
    { rootPitch: 86, rootY: 0.12, lFlex: 48, rFlex: 48, lAbd: 36, rAbd: 36, lElbow: 88, rElbow: 88 },
  ], { labels: ["起始态", "肩胛松开", "夹肩胛成 W", "放下"] }),
  makeClip("bw-scap", "back", ["mat"], [
    { rootPitch: 86, rootY: 0.12, lFlex: 90, rFlex: 90, lAbd: 10, rAbd: 10, lElbow: 8, rElbow: 8 },
    { rootPitch: 86, rootY: 0.12, lFlex: 88, rFlex: 88, lAbd: 16, rAbd: 16, spine: 4, breath: -0.3 },
    { rootPitch: 85, rootY: 0.13, lFlex: 94, rFlex: 94, lAbd: 6, rAbd: 6, spine: -6, breath: 0.2 },
    { rootPitch: 86, rootY: 0.12, lFlex: 90, rFlex: 90, lAbd: 10, rAbd: 10, lElbow: 8, rElbow: 8 },
  ], { labels: ["起始态", "肩胛微张", "肩胛靠拢", "回正"] }),
  makeClip("bw-towel-curl", "front", ["towel", "mat"], [
    { lFlex: 12, rFlex: 12, lAbd: 8, rAbd: 8, lElbow: 16, rElbow: 16, lTwist: 10, rTwist: 10 },
    { lFlex: 14, rFlex: 14, lAbd: 8, rAbd: 8, lElbow: 24, rElbow: 24 },
    { lFlex: 22, rFlex: 22, lAbd: 10, rAbd: 10, lElbow: 128, rElbow: 128, lTwist: 8, rTwist: 8 },
    { lFlex: 14, rFlex: 14, lAbd: 8, rAbd: 8, lElbow: 40, rElbow: 40 },
  ], { labels: ["起始态", "手臂伸直", "屈肘拉毛巾", "还原"] }),
  makeClip("bw-squat", "side", ["mat"], [
    { lHip: 8, rHip: 8, lKnee: 6, rKnee: 6, spine: 4, lFlex: 18, rFlex: 18, lElbow: 16, rElbow: 16 },
    { lHip: 78, rHip: 78, lKnee: 88, rKnee: 88, spine: 28, chest: 8, lFlex: 42, rFlex: 42, lElbow: 54, rElbow: 54, rootY: 0.62 },
    { lHip: 18, rHip: 18, lKnee: 22, rKnee: 22, spine: 8, lFlex: 24, rFlex: 24, lElbow: 20, rElbow: 20, rootY: 0.74 },
    { lHip: 8, rHip: 8, lKnee: 6, rKnee: 6, spine: 4, lFlex: 18, rFlex: 18, lElbow: 16, rElbow: 16 },
  ], { labels: ["起始态", "下蹲", "站起", "还原"] }),
  makeClip("bw-reverse-lunge", "side", ["mat"], [
    { lHip: 10, rHip: 8, lKnee: 8, rKnee: 8, spine: 4 },
    { lHip: 92, lKnee: 96, rHip: 28, rKnee: 88, spine: 10, rootX: -0.04, lFlex: 16, rFlex: 16, rootY: 0.62 },
    { lHip: 24, lKnee: 20, rHip: 10, rKnee: 12, spine: 4, rootY: 0.74 },
    { lHip: 10, rHip: 8, lKnee: 8, rKnee: 8, spine: 4 },
  ], { labels: ["起始态", "后腿向后落下", "前腿推回", "还原"] }),
  makeClip("bw-glute-bridge", "side", ["mat"], [
    { rootPitch: -74, rootY: 0.16, lHip: 62, rHip: 62, lKnee: 78, rKnee: 78, lFlex: 36, rFlex: 36, lElbow: 20, rElbow: 20, spine: 6 },
    { rootPitch: -76, rootY: 0.12, lHip: 78, rHip: 78, lKnee: 84, rKnee: 84, lFlex: 34, rFlex: 34, spine: 8 },
    { rootPitch: -68, rootY: 0.28, lHip: 18, rHip: 18, lKnee: 72, rKnee: 72, lFlex: 40, rFlex: 40, spine: -6 },
    { rootPitch: -74, rootY: 0.16, lHip: 62, rHip: 62, lKnee: 78, rKnee: 78, lFlex: 36, rFlex: 36, spine: 6 },
  ], { labels: ["起始态", "髋放下", "臀部把髋推起", "放下"] }),
  makeClip("bw-single-bridge", "side", ["mat"], [
    { rootPitch: -74, rootY: 0.18, lHip: 48, rHip: 70, lKnee: 24, rKnee: 80, lFlex: 50, rFlex: 30, spine: 2 },
    { rootPitch: -76, rootY: 0.14, lHip: 58, rHip: 82, lKnee: 20, rKnee: 86, spine: 6 },
    { rootPitch: -68, rootY: 0.3, lHip: 8, rHip: 22, lKnee: 12, rKnee: 74, spine: -4, lFlex: 62, rFlex: 28 },
    { rootPitch: -74, rootY: 0.18, lHip: 48, rHip: 70, lKnee: 24, rKnee: 80, spine: 2 },
  ], { labels: ["起始态", "支撑侧髋放低", "单侧把髋推起", "放下"] }),
  makeClip("bw-wall-sit", "side", ["wall-back", "mat"], [
    { rootZ: -0.08, lHip: 88, rHip: 88, lKnee: 92, rKnee: 92, spine: 2, lFlex: 12, rFlex: 12, lElbow: 14, rElbow: 14, rootY: 0.58 },
  ], { isometric: true }),
  makeClip("bw-calf", "side", ["mat"], [
    { lAnkle: 4, rAnkle: 4, lKnee: 4, rKnee: 4, spine: 2 },
    { lAnkle: 10, rAnkle: 10, lKnee: 6, rKnee: 6 },
    { lAnkle: -28, rAnkle: -28, lKnee: 4, rKnee: 4, rootY: 0.84 },
    { lAnkle: 2, rAnkle: 2, lKnee: 4, rKnee: 4 },
  ], { labels: ["起始态", "脚跟放下", "踮起", "还原"] }),
  makeClip("bw-clamshell", "side", ["mat"], [
    { rootRoll: 86, rootPitch: 8, rootY: 0.16, lHip: 54, rHip: 52, lHipAbd: 8, rHipAbd: 6, lKnee: 88, rKnee: 90, lFlex: 28, rFlex: 20 },
    { rootRoll: 86, rootPitch: 8, rootY: 0.16, lHip: 54, rHip: 52, lHipAbd: 6, rHipAbd: 6, lKnee: 90, rKnee: 90 },
    { rootRoll: 84, rootPitch: 8, rootY: 0.18, lHip: 50, rHip: 52, lHipAbd: 42, rHipAbd: 6, lKnee: 86, rKnee: 90 },
    { rootRoll: 86, rootPitch: 8, rootY: 0.16, lHip: 54, rHip: 52, lHipAbd: 12, rHipAbd: 6, lKnee: 88, rKnee: 90 },
  ], { labels: ["起始态", "膝盖并拢", "上方膝盖打开", "合上"] }),
  makeClip("bw-dead-bug", "side", ["mat"], [
    { rootPitch: -82, rootY: 0.14, lFlex: 168, rFlex: 168, lElbow: 8, rElbow: 8, lHip: 92, rHip: 92, lKnee: 90, rKnee: 90, spine: 2 },
    { rootPitch: -82, rootY: 0.14, lFlex: 150, rFlex: 168, lHip: 70, rHip: 96, lKnee: 40, rKnee: 92, spine: 2 },
    { rootPitch: -82, rootY: 0.14, lFlex: 120, rFlex: 160, lHip: 28, rHip: 100, lKnee: 12, rKnee: 94, spine: 3, breath: -0.2 },
    { rootPitch: -82, rootY: 0.14, lFlex: 160, rFlex: 168, lHip: 80, rHip: 94, lKnee: 70, rKnee: 90 },
  ], { labels: ["起始态", "对侧手脚慢慢伸", "伸到最长", "收回"] }),
  makeClip("bw-bird-dog", "side", ["mat"], [
    { rootPitch: 80, rootY: 0.28, lFlex: 88, rFlex: 88, lElbow: 8, rElbow: 8, lHip: 78, rHip: 78, lKnee: 88, rKnee: 88, spine: 4 },
    { rootPitch: 80, rootY: 0.28, lFlex: 110, rFlex: 86, lHip: 70, rHip: 50, lKnee: 86, rKnee: 40, spine: 2 },
    { rootPitch: 78, rootY: 0.3, lFlex: 158, rFlex: 84, lElbow: 6, rElbow: 8, lHip: 64, rHip: -8, lKnee: 84, rKnee: 8, spine: -2 },
    { rootPitch: 80, rootY: 0.28, lFlex: 100, rFlex: 88, lHip: 76, rHip: 40, lKnee: 86, rKnee: 48 },
  ], { labels: ["起始态", "对侧伸出去", "伸直稳住", "收回"] }),
  makeClip("bw-plank", "side", ["mat"], [
    { rootPitch: 82, rootY: 0.2, lFlex: 78, rFlex: 78, lAbd: 16, rAbd: 16, lElbow: 88, rElbow: 88, lHip: 6, rHip: 6, lKnee: 4, rKnee: 4, spine: 4 },
  ], { isometric: true }),
  makeClip("bw-side-plank", "front", ["mat"], [
    { rootRoll: 78, rootPitch: 12, rootY: 0.22, lFlex: 92, rFlex: 24, lElbow: 10, rElbow: 16, lAbd: 8, rAbd: 20, lHip: 6, rHip: 8, lKnee: 4, rKnee: 4, spine: 2 },
  ], { isometric: true }),
  makeClip("bw-curl-up", "side", ["mat"], [
    { rootPitch: -84, rootY: 0.12, lHip: 36, rHip: 36, lKnee: 70, rKnee: 70, lFlex: 16, rFlex: 16, lElbow: 20, rElbow: 20, spine: 2, chest: 0 },
    { rootPitch: -84, rootY: 0.12, lHip: 36, rHip: 36, lKnee: 70, rKnee: 70, spine: 4, breath: -0.3 },
    { rootPitch: -80, rootY: 0.16, lHip: 38, rHip: 38, lKnee: 72, rKnee: 72, lFlex: 28, rFlex: 28, spine: 28, chest: 16 },
    { rootPitch: -84, rootY: 0.13, lHip: 36, rHip: 36, lKnee: 70, rKnee: 70, spine: 8, chest: 4 },
  ], { labels: ["起始态", "下背贴住", "肩胛抬起", "放下"] }),
  makeClip("bw-breathing", "side", ["mat"], [
    { rootPitch: -86, rootY: 0.12, lHip: 18, rHip: 18, lKnee: 28, rKnee: 28, lFlex: 16, rFlex: 16, lElbow: 18, rElbow: 18, spine: 2 },
  ], { isometric: true, duration: 5 }),
  makeClip("db-floor-press", "side", ["bells", "mat"], [
    { rootPitch: -76, rootY: 0.14, lFlex: 92, rFlex: 92, lAbd: 36, rAbd: 36, lElbow: 24, rElbow: 24, lHip: 16, rHip: 16, lKnee: 46, rKnee: 46 },
    { rootPitch: -76, rootY: 0.14, lFlex: 80, rFlex: 80, lAbd: 42, rAbd: 42, lElbow: 100, rElbow: 100, lHip: 16, rHip: 16, lKnee: 46, rKnee: 46 },
    { rootPitch: -74, rootY: 0.15, lFlex: 98, rFlex: 98, lAbd: 30, rAbd: 30, lElbow: 16, rElbow: 16, lHip: 14, rHip: 14, lKnee: 44, rKnee: 44 },
    { rootPitch: -76, rootY: 0.14, lFlex: 92, rFlex: 92, lAbd: 36, rAbd: 36, lElbow: 24, rElbow: 24, lHip: 16, rHip: 16, lKnee: 46, rKnee: 46 },
  ], { labels: ["起始态", "哑铃下落", "推起", "还原"] }),
  makeClip("db-floor-fly", "side", ["bells", "mat"], [
    { rootPitch: -76, rootY: 0.14, lFlex: 90, rFlex: 90, lAbd: 22, rAbd: 22, lElbow: 18, rElbow: 18, lHip: 16, rHip: 16, lKnee: 42, rKnee: 42 },
    { rootPitch: -76, rootY: 0.14, lFlex: 78, rFlex: 78, lAbd: 68, rAbd: 68, lElbow: 22, rElbow: 22, lHip: 16, rHip: 16, lKnee: 42, rKnee: 42 },
    { rootPitch: -74, rootY: 0.15, lFlex: 96, rFlex: 96, lAbd: 14, rAbd: 14, lElbow: 14, rElbow: 14, lHip: 14, rHip: 14, lKnee: 40, rKnee: 40 },
    { rootPitch: -76, rootY: 0.14, lFlex: 90, rFlex: 90, lAbd: 22, rAbd: 22, lElbow: 18, rElbow: 18, lHip: 16, rHip: 16, lKnee: 42, rKnee: 42 },
  ], { labels: ["起始态", "向两侧打开", "胸口靠拢", "还原"] }),
  makeClip("db-shoulder-press", "front", ["bells", "mat"], [
    { lFlex: 78, rFlex: 78, lAbd: 34, rAbd: 34, lElbow: 92, rElbow: 92, spine: 2 },
    { lFlex: 70, rFlex: 70, lAbd: 32, rAbd: 32, lElbow: 104, rElbow: 104 },
    { lFlex: 162, rFlex: 162, lAbd: 24, rAbd: 24, lElbow: 12, rElbow: 12, spine: -2 },
    { lFlex: 100, rFlex: 100, lAbd: 30, rAbd: 30, lElbow: 48, rElbow: 48 },
  ], { labels: ["起始态", "哑铃停在肩上", "向上推", "放下"] }),
  makeClip("db-lateral", "front", ["bells", "mat"], [
    { lFlex: 12, rFlex: 12, lAbd: 14, rAbd: 14, lElbow: 12, rElbow: 12 },
    { lFlex: 14, rFlex: 14, lAbd: 18, rAbd: 18, lElbow: 14, rElbow: 14 },
    { lFlex: 18, rFlex: 18, lAbd: 78, rAbd: 78, lElbow: 16, rElbow: 16 },
    { lFlex: 14, rFlex: 14, lAbd: 28, rAbd: 28, lElbow: 14, rElbow: 14 },
  ], { labels: ["起始态", "手臂垂在身侧", "向侧抬起", "放下"] }),
  makeClip("db-rear-delt", "back", ["bells", "mat"], [
    { spine: 68, chest: 10, lFlex: 62, rFlex: 62, lAbd: 16, rAbd: 16, lElbow: 14, rElbow: 14, lHip: 46, rHip: 46, lKnee: 16, rKnee: 16 },
    { spine: 70, chest: 12, lFlex: 58, rFlex: 58, lAbd: 14, rAbd: 14, lElbow: 16, rElbow: 16, lHip: 48, rHip: 48, lKnee: 16, rKnee: 16 },
    { spine: 66, chest: 8, lFlex: 74, rFlex: 74, lAbd: 74, rAbd: 74, lElbow: 12, rElbow: 12, lHip: 44, rHip: 44, lKnee: 14, rKnee: 14 },
    { spine: 68, chest: 10, lFlex: 64, rFlex: 64, lAbd: 24, rAbd: 24, lElbow: 14, rElbow: 14, lHip: 46, rHip: 46, lKnee: 16, rKnee: 16 },
  ], { labels: ["起始态", "俯身手臂下垂", "向侧抬起", "放下"] }),
  makeClip("db-overhead-ext", "side", ["bells", "mat"], [
    { lFlex: 158, rFlex: 158, lAbd: 16, rAbd: 16, lElbow: 28, rElbow: 28, spine: -2 },
    { lFlex: 156, rFlex: 156, lAbd: 16, rAbd: 16, lElbow: 118, rElbow: 118 },
    { lFlex: 164, rFlex: 164, lAbd: 14, rAbd: 14, lElbow: 16, rElbow: 16 },
    { lFlex: 158, rFlex: 158, lAbd: 16, rAbd: 16, lElbow: 40, rElbow: 40 },
  ], { labels: ["起始态", "前臂落到脑后", "伸肘", "还原"] }),
  makeClip("db-curl", "front", ["bells", "mat"], [
    { lFlex: 8, rFlex: 8, lAbd: 10, rAbd: 10, lElbow: 10, rElbow: 10, lTwist: 0, rTwist: 0 },
    { lFlex: 10, rFlex: 10, lAbd: 10, rAbd: 10, lElbow: 18, rElbow: 18 },
    { lFlex: 18, rFlex: 18, lAbd: 12, rAbd: 12, lElbow: 136, rElbow: 136 },
    { lFlex: 10, rFlex: 10, lAbd: 10, rAbd: 10, lElbow: 36, rElbow: 36 },
  ], { labels: ["起始态", "手臂伸直", "屈肘", "放下"] }),
  makeClip("db-hammer", "front", ["bells", "mat"], [
    { lFlex: 8, rFlex: 8, lAbd: 12, rAbd: 12, lElbow: 12, rElbow: 12, lTwist: 82, rTwist: 82 },
    { lFlex: 10, rFlex: 10, lAbd: 12, rAbd: 12, lElbow: 20, rElbow: 20, lTwist: 82, rTwist: 82 },
    { lFlex: 16, rFlex: 16, lAbd: 14, rAbd: 14, lElbow: 118, rElbow: 118, lTwist: 78, rTwist: 78 },
    { lFlex: 10, rFlex: 10, lAbd: 12, rAbd: 12, lElbow: 34, rElbow: 34, lTwist: 82, rTwist: 82 },
  ], { labels: ["起始态", "对握伸直", "对握屈肘", "放下"] }),
  makeClip("db-one-arm-row", "side", ["bell-one", "mat"], [
    { spine: 64, chest: 12, lFlex: 28, lElbow: 16, lAbd: 8, rFlex: 46, rElbow: 18, rAbd: 14, lHip: 52, rHip: 52, lKnee: 18, rKnee: 22 },
    { spine: 66, chest: 12, lFlex: 26, lElbow: 14, rFlex: 40, rElbow: 22, rAbd: 12, lHip: 54, rHip: 54, lKnee: 18, rKnee: 22 },
    { spine: 60, chest: 8, lFlex: 30, lElbow: 16, rFlex: 58, rElbow: 108, rAbd: 18, lHip: 50, rHip: 50, lKnee: 16, rKnee: 20 },
    { spine: 64, chest: 12, lFlex: 28, lElbow: 16, rFlex: 48, rElbow: 36, rAbd: 14, lHip: 52, rHip: 52, lKnee: 18, rKnee: 22 },
  ], { labels: ["起始态", "哑铃下垂", "肘拉向腰侧", "放下"] }),
  makeClip("db-bent-row", "back", ["bells", "mat"], [
    { spine: 72, chest: 14, lFlex: 48, rFlex: 48, lAbd: 16, rAbd: 16, lElbow: 16, rElbow: 16, lHip: 58, rHip: 58, lKnee: 18, rKnee: 18 },
    { spine: 74, chest: 16, lFlex: 42, rFlex: 42, lAbd: 14, rAbd: 14, lElbow: 20, rElbow: 20, lHip: 60, rHip: 60, lKnee: 18, rKnee: 18 },
    { spine: 68, chest: 10, lFlex: 62, rFlex: 62, lAbd: 20, rAbd: 20, lElbow: 102, rElbow: 102, lHip: 54, rHip: 54, lKnee: 16, rKnee: 16 },
    { spine: 72, chest: 14, lFlex: 50, rFlex: 50, lAbd: 16, rAbd: 16, lElbow: 32, rElbow: 32, lHip: 58, rHip: 58, lKnee: 18, rKnee: 18 },
  ], { labels: ["起始态", "双臂下垂", "两侧一起拉", "放下"] }),
  makeClip("db-pullover", "side", ["bell-one", "mat"], [
    { rootPitch: -76, rootY: 0.14, lFlex: 96, rFlex: 96, lAbd: 12, rAbd: 12, lElbow: 12, rElbow: 12, lHip: 18, rHip: 18, lKnee: 48, rKnee: 48 },
    { rootPitch: -76, rootY: 0.14, lFlex: 132, rFlex: 132, lAbd: 14, rAbd: 14, lElbow: 14, rElbow: 14, lHip: 18, rHip: 18, lKnee: 48, rKnee: 48 },
    { rootPitch: -76, rootY: 0.14, lFlex: 168, rFlex: 168, lAbd: 16, rAbd: 16, lElbow: 16, rElbow: 16, lHip: 18, rHip: 18, lKnee: 48, rKnee: 48 },
    { rootPitch: -76, rootY: 0.14, lFlex: 120, rFlex: 120, lAbd: 12, rAbd: 12, lElbow: 12, rElbow: 12, lHip: 18, rHip: 18, lKnee: 48, rKnee: 48 },
  ], { labels: ["起始态", "手臂向头后落", "拉回胸前", "还原"] }),
  makeClip("db-goblet", "side", ["goblet", "mat"], [
    { lHip: 8, rHip: 8, lKnee: 6, rKnee: 6, spine: 4, lFlex: 48, rFlex: 48, lElbow: 86, rElbow: 86, lAbd: 16, rAbd: 16 },
    { lHip: 84, rHip: 84, lKnee: 92, rKnee: 92, spine: 16, chest: 6, lFlex: 54, rFlex: 54, lElbow: 90, rElbow: 90, rootY: 0.6 },
    { lHip: 20, rHip: 20, lKnee: 24, rKnee: 24, spine: 6, lFlex: 50, rFlex: 50, lElbow: 84, rElbow: 84, rootY: 0.74 },
    { lHip: 8, rHip: 8, lKnee: 6, rKnee: 6, spine: 4, lFlex: 48, rFlex: 48, lElbow: 86, rElbow: 86 },
  ], { labels: ["起始态", "抱铃下蹲", "站起", "还原"] }),
  makeClip("db-rdl", "side", ["bells", "mat"], [
    { lHip: 8, rHip: 8, lKnee: 10, rKnee: 10, spine: 4, lFlex: 8, rFlex: 8, lElbow: 8, rElbow: 8 },
    { lHip: 72, rHip: 72, lKnee: 22, rKnee: 22, spine: 12, chest: 6, lFlex: 14, rFlex: 14, lElbow: 8, rElbow: 8, rootY: 0.7 },
    { lHip: 16, rHip: 16, lKnee: 12, rKnee: 12, spine: 4, lFlex: 10, rFlex: 10, rootY: 0.76 },
    { lHip: 8, rHip: 8, lKnee: 10, rKnee: 10, spine: 4, lFlex: 8, rFlex: 8, lElbow: 8, rElbow: 8 },
  ], { labels: ["起始态", "髋向后折", "髋向前推", "还原"] }),
  makeClip("db-lunge", "side", ["bells", "mat"], [
    { lHip: 8, rHip: 8, lKnee: 6, rKnee: 6, lFlex: 8, rFlex: 8, lElbow: 10, rElbow: 10 },
    { lHip: 96, lKnee: 98, rHip: 22, rKnee: 90, spine: 8, rootX: 0.05, lFlex: 10, rFlex: 10, lElbow: 12, rElbow: 12, rootY: 0.6 },
    { lHip: 22, lKnee: 18, rHip: 8, rKnee: 10, spine: 4, rootY: 0.74, lElbow: 10, rElbow: 10 },
    { lHip: 8, rHip: 8, lKnee: 6, rKnee: 6, lFlex: 8, rFlex: 8, lElbow: 10, rElbow: 10 },
  ], { labels: ["起始态", "前腿落下", "前腿推回", "还原"] }),
  makeClip("db-single-rdl", "side", ["bell-one", "mat"], [
    { lHip: 8, rHip: 6, lKnee: 8, rKnee: 6, lFlex: 10, rFlex: 8, lElbow: 10, rElbow: 8 },
    { lHip: 74, lKnee: 18, rHip: -16, rKnee: 8, spine: 10, rootX: 0.02, lFlex: 16, rFlex: 12, lElbow: 8, rElbow: 8, rootY: 0.72 },
    { lHip: 18, lKnee: 12, rHip: 4, rKnee: 6, spine: 4, rootY: 0.76 },
    { lHip: 8, rHip: 6, lKnee: 8, rKnee: 6, lFlex: 10, rFlex: 8, lElbow: 10, rElbow: 8 },
  ], { labels: ["起始态", "单腿髋向后折", "髋推回", "还原"] }),
  makeClip("db-hip-thrust", "side", ["hip-bell", "bench", "mat"], [
    { rootPitch: -62, rootY: 0.32, lHip: 70, rHip: 70, lKnee: 78, rKnee: 78, lFlex: 24, rFlex: 24, lElbow: 16, rElbow: 16, spine: 8 },
    { rootPitch: -66, rootY: 0.24, lHip: 86, rHip: 86, lKnee: 84, rKnee: 84, spine: 10, lFlex: 22, rFlex: 22 },
    { rootPitch: -48, rootY: 0.42, lHip: 8, rHip: 8, lKnee: 74, rKnee: 74, spine: -8, lFlex: 28, rFlex: 28 },
    { rootPitch: -62, rootY: 0.32, lHip: 70, rHip: 70, lKnee: 78, rKnee: 78, spine: 8, lFlex: 24, rFlex: 24 },
  ], { labels: ["起始态", "髋放下靠在凳上", "臀部把髋推平", "放下"] }),
  makeClip("bw-march", "front", ["mat"], [
    { lHip: 12, rHip: 8, lKnee: 10, rKnee: 8, lFlex: 16, rFlex: 12, spine: 2 },
    { lHip: 78, lKnee: 72, rHip: 6, rKnee: 6, lFlex: 28, rFlex: 8, rootX: -0.02, spine: 4 },
    { lHip: 8, lKnee: 8, rHip: 80, rKnee: 74, lFlex: 8, rFlex: 30, rootX: 0.02, spine: 4 },
    { lHip: 16, rHip: 14, lKnee: 12, rKnee: 12, lFlex: 14, rFlex: 14 },
  ], { duration: 2.6, labels: ["起始态", "左腿抬起", "右腿抬起", "换步"] }),
  makeClip("bw-inverted-row", "side", ["mat"], [
    { rootPitch: -68, rootY: 0.32, lFlex: 152, rFlex: 152, lAbd: 12, rAbd: 12, lElbow: 18, rElbow: 18, lHip: 4, rHip: 4, lKnee: 8, rKnee: 8 },
    { rootPitch: -68, rootY: 0.3, lFlex: 146, rFlex: 146, lElbow: 26, rElbow: 26, breath: -0.3 },
    { rootPitch: -66, rootY: 0.36, lFlex: 138, rFlex: 138, lElbow: 104, rElbow: 104, spine: -6 },
    { rootPitch: -68, rootY: 0.32, lFlex: 152, rFlex: 152, lElbow: 30, rElbow: 30 },
  ], { labels: ["起始态", "身体放低", "胸口拉向横杆", "伸直还原"] }),
  makeClip("db-row-one", "side", ["bell-one", "mat"], [
    { spine: 58, chest: 10, rootYaw: 6, lFlex: 32, lElbow: 20, lAbd: 10, rFlex: 44, rElbow: 20, rAbd: 16, lHip: 48, rHip: 48, lKnee: 20, rKnee: 24 },
    { spine: 60, chest: 12, rootYaw: 6, lFlex: 30, lElbow: 18, rFlex: 40, rElbow: 24, lHip: 50, rHip: 50 },
    { spine: 54, chest: 8, rootYaw: 4, lFlex: 34, lElbow: 22, rFlex: 56, rElbow: 112, rAbd: 20, lHip: 46, rHip: 46, lKnee: 18, rKnee: 22 },
    { spine: 58, chest: 10, rootYaw: 6, lFlex: 32, lElbow: 20, rFlex: 46, rElbow: 38, lHip: 48, rHip: 48, lKnee: 20, rKnee: 24 },
  ], { labels: ["起始态", "哑铃下垂", "单侧肘拉向髋", "放下"] }),
  makeClip("db-row-bent", "back", ["bell-one", "mat"], [
    { spine: 66, chest: 12, lFlex: 44, rFlex: 44, lAbd: 14, rAbd: 14, lElbow: 18, rElbow: 18, lHip: 54, rHip: 54, lKnee: 20, rKnee: 20 },
    { spine: 68, chest: 14, lFlex: 40, rFlex: 40, lElbow: 22, rElbow: 22, lHip: 56, rHip: 56 },
    { spine: 62, chest: 8, lFlex: 58, rFlex: 58, lAbd: 18, rAbd: 18, lElbow: 98, rElbow: 98, lHip: 50, rHip: 50, lKnee: 18, rKnee: 18 },
    { spine: 66, chest: 12, lFlex: 46, rFlex: 46, lElbow: 34, rElbow: 34, lHip: 54, rHip: 54, lKnee: 20, rKnee: 20 },
  ], { labels: ["起始态", "共托哑铃下垂", "沿大腿拉向腹部", "放下"] }),
  makeClip("db-fly-bent", "back", ["bells", "mat"], [
    { spine: 72, chest: 12, lFlex: 56, rFlex: 56, lAbd: 20, rAbd: 20, lElbow: 20, rElbow: 20, lHip: 48, rHip: 48, lKnee: 18, rKnee: 18 },
    { spine: 74, chest: 14, lFlex: 52, rFlex: 52, lAbd: 16, rAbd: 16, lElbow: 22, rElbow: 22, lHip: 50, rHip: 50 },
    { spine: 68, chest: 8, lFlex: 68, rFlex: 68, lAbd: 78, rAbd: 78, lElbow: 18, rElbow: 18, lHip: 44, rHip: 44, lKnee: 16, rKnee: 16 },
    { spine: 72, chest: 12, lFlex: 58, rFlex: 58, lAbd: 28, rAbd: 28, lElbow: 20, rElbow: 20, lHip: 48, rHip: 48, lKnee: 18, rKnee: 18 },
  ], { labels: ["起始态", "哑铃垂在肩下", "向两侧后方划开", "合回"] }),
  makeClip("bw-seated-back-ext", "side", ["bench", "mat"], [
    { rootY: 0.52, lHip: 78, rHip: 78, lKnee: 86, rKnee: 86, spine: 6, lFlex: 30, rFlex: 30, lElbow: 60, rElbow: 60 },
    { rootY: 0.52, lHip: 82, rHip: 82, lKnee: 86, rKnee: 86, spine: 22, chest: 6, lFlex: 26, rFlex: 26, rootPitch: 18 },
    { rootY: 0.54, lHip: 74, rHip: 74, lKnee: 84, rKnee: 84, spine: 2, chest: -2, rootPitch: 2 },
    { rootY: 0.52, lHip: 78, rHip: 78, lKnee: 86, rKnee: 86, spine: 6, lFlex: 30, rFlex: 30, lElbow: 60, rElbow: 60 },
  ], { labels: ["起始态", "从髋部前折", "后背带回坐直", "还原"] }),
  makeClip("bw-standing-arm-ext", "front", ["mat"], [
    { lFlex: 26, lElbow: 92, lAbd: 10, rFlex: 40, rElbow: 60, rAbd: 16, spine: 2 },
    { lFlex: 28, lElbow: 94, lAbd: 10, rFlex: 42, rElbow: 58, rAbd: 18, breath: -0.4 },
    { lFlex: 24, lElbow: 96, lAbd: 12, rFlex: 38, rElbow: 62, rAbd: 16, breath: 0.5 },
    { lFlex: 26, lElbow: 92, lAbd: 10, rFlex: 40, rElbow: 60, rAbd: 16, spine: 2 },
  ], { labels: ["起始态", "轻压前臂", "屈臂角度稳住", "换边"] }),
  makeClip("db-curl-stand", "front", ["bells", "mat"], [
    { lFlex: 10, rFlex: 8, lAbd: 10, rAbd: 10, lElbow: 18, rElbow: 14 },
    { lFlex: 16, rFlex: 8, lAbd: 12, rAbd: 10, lElbow: 132, rElbow: 16 },
    { lFlex: 10, rFlex: 16, lAbd: 10, rAbd: 12, lElbow: 22, rElbow: 128 },
    { lFlex: 10, rFlex: 8, lAbd: 10, rAbd: 10, lElbow: 32, rElbow: 30 },
  ], { labels: ["起始态", "左侧屈肘举起", "换右侧屈肘", "放回"] }),
];

const BY_ID = new Map(CLIPS.map((clip) => [clip.id, clip]));

export function getMotionClip(id: string): MotionClip | undefined {
  return BY_ID.get(id);
}

export function motionClipIds(): string[] {
  return CLIPS.map((clip) => clip.id);
}

export function clipSignature(clip: MotionClip): string {
  const packed = clip.phases.map((phase) => Object.values(phase.pose).map((value) => Math.round(value * 10) / 10));
  return JSON.stringify([clip.view, [...clip.props], clip.isometric, packed]);
}

export interface MotionSample {
  pose: JointAngles;
  phaseId: MotionPhase["id"];
  phaseLabel: string;
  breath: number;
}

export function sampleClip(clip: MotionClip, timeSec: number): MotionSample {
  const turns = timeSec / clip.duration;
  const u = turns - Math.floor(turns);
  const phases = clip.phases;
  let index = 0;
  for (let cursor = 0; cursor < phases.length; cursor += 1) {
    const start = phases[cursor].at;
    const end = cursor === phases.length - 1 ? 1 : phases[cursor + 1].at;
    if (u >= start && u < end) {
      index = cursor;
      break;
    }
  }
  const from = phases[index];
  const to = phases[(index + 1) % phases.length];
  const end = index === phases.length - 1 ? 1 : to.at;
  const span = Math.max(0.0001, end - from.at);
  const raw = Math.min(1, Math.max(0, (u - from.at) / span));
  const t = raw * raw * (3 - 2 * raw);
  const pose = lerpPose(from.pose, to.pose, t);
  const shown = raw < 0.62 ? from : to;
  return { pose, phaseId: shown.id, phaseLabel: shown.label, breath: pose.breath };
}

export function angleDelta(id: string): number {
  const clip = getMotionClip(id);
  if (!clip) return 0;
  const start = sampleClip(clip, 0).pose;
  let max = 0;
  for (let step = 1; step <= 8; step += 1) {
    const pose = sampleClip(clip, clip.duration * (step / 8)).pose;
    (Object.keys(start) as (keyof JointAngles)[]).forEach((key) => {
      if (key === "breath" || key === "rootX" || key === "rootY" || key === "rootZ") return;
      max = Math.max(max, Math.abs(start[key] - pose[key]));
    });
  }
  return max;
}

export type RoleMap = Record<Region, number>;

export function regionRoles(id: string): RoleMap {
  const roles = Object.fromEntries(REGIONS.map((region) => [region, 0])) as RoleMap;
  const target = getMuscleTarget(id);
  if (!target) return roles;
  for (const panel of target.panels) {
    for (const [muscle, role] of Object.entries(panel.marks)) {
      const region = MUSCLE_REGION[muscle as MuscleId];
      if (!region || !role) continue;
      const value = role === "team" ? 3 : role === "primary" ? 2 : 1;
      if (value === 3) roles[region] = 3;
      else if (roles[region] !== 3) roles[region] = Math.max(roles[region], value);
    }
  }
  return roles;
}

function rotX(v: V3, deg: number): V3 {
  const r = (deg * Math.PI) / 180;
  const c = Math.cos(r);
  const s = Math.sin(r);
  return [v[0], v[1] * c - v[2] * s, v[1] * s + v[2] * c];
}
function rotY(v: V3, deg: number): V3 {
  const r = (deg * Math.PI) / 180;
  const c = Math.cos(r);
  const s = Math.sin(r);
  return [v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c];
}
function rotZ(v: V3, deg: number): V3 {
  const r = (deg * Math.PI) / 180;
  const c = Math.cos(r);
  const s = Math.sin(r);
  return [v[0] * c - v[1] * s, v[0] * s + v[1] * c, v[2]];
}

function worldPoint(p: V3, pose: JointAngles): V3 {
  let v = rotX(p, pose.rootPitch);
  v = rotY(v, pose.rootYaw);
  v = rotZ(v, pose.rootRoll);
  return [v[0] + pose.rootX, v[1] + pose.rootY, v[2] + pose.rootZ];
}

function worldDir(v: V3, pose: JointAngles): V3 {
  let d = rotX(v, pose.rootPitch);
  d = rotY(d, pose.rootYaw);
  d = rotZ(d, pose.rootRoll);
  return vnorm(d);
}

function resample(points: V3[], count: number): V3[] {
  if (points.length === 0) return [];
  const lengths = [0];
  for (let index = 1; index < points.length; index += 1) lengths.push(lengths[index - 1] + vlen(vsub(points[index], points[index - 1])));
  const total = lengths[lengths.length - 1] || 1;
  const out: V3[] = [];
  for (let step = 0; step < count; step += 1) {
    const target = (total * step) / Math.max(1, count - 1);
    let index = 1;
    while (index < lengths.length - 1 && lengths[index] < target) index += 1;
    const span = lengths[index] - lengths[index - 1] || 1;
    const t = (target - lengths[index - 1]) / span;
    out.push(vlerp(points[index - 1], points[index], Math.min(1, Math.max(0, t))));
  }
  return out;
}

function bezier(a: V3, b: V3, c: V3, t: number): V3 {
  const u = 1 - t;
  return vadd(vadd(vmul(a, u * u), vmul(b, 2 * u * t)), vmul(c, t * t));
}

function hingeAxis(dir: V3): V3 {
  const projected = vsub([1, 0, 0], vmul(dir, vdot(dir, [1, 0, 0])));
  if (vlen(projected) < 0.2) return vnorm(vsub([0, 0, 1], vmul(dir, vdot(dir, [0, 0, 1]))));
  return vnorm(projected);
}

function shoulderDir(flex: number, abd: number, side: 1 | -1): V3 {
  const f = (flex * Math.PI) / 180;
  const a = (abd * Math.PI) / 180;
  return vnorm([side * Math.sin(a), -Math.cos(a) * Math.cos(f), Math.sin(f)]);
}

function armPoints(pose: JointAngles, side: 1 | -1): { chain: V3[]; elbow: V3; hand: V3 } {
  const flex = side === 1 ? pose.rFlex : pose.lFlex;
  const abd = side === 1 ? pose.rAbd : pose.lAbd;
  const twist = side === 1 ? pose.rTwist : pose.lTwist;
  const elbowDeg = side === 1 ? pose.rElbow : pose.lElbow;
  const upper = shoulderDir(flex, abd, side);
  let axis = hingeAxis(upper);
  axis = vnorm(rodrigues(axis, upper, side === 1 ? twist : -twist));
  const fore = vnorm(rodrigues(upper, axis, -elbowDeg));
  const shoulder: V3 = [side * 0.17, 0.46, 0.02];
  const elbow = vadd(shoulder, vmul(upper, 0.28));
  const wrist = vadd(elbow, vmul(fore, 0.25));
  const inset = vsub(shoulder, vmul(upper, 0.07));
  const chain: V3[] = [];
  for (let step = 0; step < 12; step += 1) chain.push(bezier(inset, elbow, wrist, step / 11));
  return { chain, elbow, hand: wrist };
}

function legPoints(pose: JointAngles, side: 1 | -1): { chain: V3[]; knee: V3 } {
  const flex = side === 1 ? pose.rHip : pose.lHip;
  const abd = side === 1 ? pose.rHipAbd : pose.lHipAbd;
  const kneeDeg = side === 1 ? pose.rKnee : pose.lKnee;
  const ankleDeg = side === 1 ? pose.rAnkle : pose.lAnkle;
  const f = (flex * Math.PI) / 180;
  const a = (abd * Math.PI) / 180;
  const thigh = vnorm([side * Math.sin(a) * 0.85, -Math.cos(f) * Math.cos(a), Math.sin(f)]);
  const shin = vnorm(rodrigues(thigh, hingeAxis(thigh), kneeDeg));
  const hip: V3 = [side * 0.09, -0.02, 0];
  const knee = vadd(hip, vmul(thigh, 0.4));
  const ankle = vadd(knee, vmul(shin, 0.38));
  const footDir = vnorm(rodrigues(shin, hingeAxis(shin), 78 - ankleDeg));
  const toe = vadd(ankle, vmul(footDir, 0.24));
  const inset = vsub(hip, vmul(thigh, 0.05));
  const chain: V3[] = [];
  for (let step = 0; step < 10; step += 1) chain.push(bezier(inset, knee, ankle, step / 9));
  for (let step = 1; step <= 4; step += 1) chain.push(vlerp(ankle, toe, step / 4));
  return { chain, knee };
}

function spinePoints(pose: JointAngles): V3[] {
  const pts: V3[] = [[0, 0, 0]];
  let point: V3 = [0, 0, 0];
  let dir: V3 = [0, 1, 0];
  const segs: Array<[number, number]> = [
    [0.1, pose.spine * 0.35],
    [0.1, pose.spine * 0.4],
    [0.09, pose.chest * 0.45],
    [0.09, pose.chest * 0.4],
    [0.07, pose.neck * 0.45],
    [0.06, pose.neck * 0.25],
    [0.1, 0],
    [0.14, 0],
  ];
  for (const [len, pitch] of segs) {
    dir = vnorm(rotX(dir, pitch));
    point = vadd(point, vmul(dir, len));
    pts.push(point);
  }
  return resample(pts, 16);
}

function shiftPoint(point: V3, dy: number): V3 {
  return [point[0], point[1] + dy, point[2]];
}

export function figureFrame(pose: JointAngles): FigureFrame {
  const torsoLocal = spinePoints(pose);
  const rightArm = armPoints(pose, 1);
  const leftArm = armPoints(pose, -1);
  const rightLeg = legPoints(pose, 1);
  const leftLeg = legPoints(pose, -1);
  const raw = {
    torso: torsoLocal.map((point) => worldPoint(point, pose)),
    lArm: leftArm.chain.map((point) => worldPoint(point, pose)),
    rArm: rightArm.chain.map((point) => worldPoint(point, pose)),
    lLeg: leftLeg.chain.map((point) => worldPoint(point, pose)),
    rLeg: rightLeg.chain.map((point) => worldPoint(point, pose)),
    lHand: worldPoint(leftArm.hand, pose),
    rHand: worldPoint(rightArm.hand, pose),
    lElbow: worldPoint(leftArm.elbow, pose),
    rElbow: worldPoint(rightArm.elbow, pose),
    lKnee: worldPoint(leftLeg.knee, pose),
    rKnee: worldPoint(rightLeg.knee, pose),
  };
  const cloud = [...raw.torso, ...raw.lArm, ...raw.rArm, ...raw.lLeg, ...raw.rLeg];
  let minY = Infinity;
  for (const point of cloud) minY = Math.min(minY, point[1]);
  const dy = 0.08 - minY;
  const torso = raw.torso.map((point) => shiftPoint(point, dy));
  const lArm = raw.lArm.map((point) => shiftPoint(point, dy));
  const rArm = raw.rArm.map((point) => shiftPoint(point, dy));
  const lLeg = raw.lLeg.map((point) => shiftPoint(point, dy));
  const rLeg = raw.rLeg.map((point) => shiftPoint(point, dy));
  return {
    torso, lArm, rArm, lLeg, rLeg,
    lHand: shiftPoint(raw.lHand, dy),
    rHand: shiftPoint(raw.rHand, dy),
    lElbow: shiftPoint(raw.lElbow, dy),
    rElbow: shiftPoint(raw.rElbow, dy),
    lKnee: shiftPoint(raw.lKnee, dy),
    rKnee: shiftPoint(raw.rKnee, dy),
    chest: torso[8] ?? torso[0],
    hips: torso[1] ?? torso[0],
    head: torso[torso.length - 1],
    forward: worldDir([0, 0, 1], pose),
    right: worldDir([1, 0, 0], pose),
    up: worldDir([0, 1, 0], pose),
    cloud: [...torso, ...lArm, ...rArm, ...lLeg, ...rLeg],
  };
}

export const VIEW_DIRECTION: Record<MotionView, V3> = {
  front: [0.42, 0.22, 1],
  side: [1, 0.28, 0.42],
  back: [0.38, 0.24, -1],
};
