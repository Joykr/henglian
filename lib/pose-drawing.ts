import { getCoaching } from "@/lib/coaching";
import { DIAGRAM_PHASES, DIAGRAM_VIEW } from "@/lib/diagram-pose";
import {
  figureFrame,
  getMotionClip,
  regionRoles,
  vadd,
  vmul,
  vnorm,
  vsub,
  type FigureFrame,
  type MotionClip,
  type MotionView,
  type PropKind,
  type Region,
  type RoleMap,
  type V3,
} from "@/lib/motion-pose";

export interface PosePoint {
  x: number;
  y: number;
}

export interface PoseScene {
  exerciseId: string;
  phaseIndex: number;
  phaseId: string;
  phaseLabel: string;
  cue: string;
  sideNote: string;
  isometric: boolean;
  signature: string;
  floor: { x: number; y: number; width: number; height: number };
  bellPlates: number;
  shapes: Array<{ d: string; fill: string; opacity: number; stroke?: string; strokeWidth?: number }>;
  ellipses: Array<{ cx: number; cy: number; rx: number; ry: number; fill: string; opacity: number; stroke?: string; strokeWidth?: number }>;
  lines: Array<{ x1: number; y1: number; x2: number; y2: number; stroke: string; width: number; dashed: boolean; arrow?: boolean }>;
  labels: Array<{ x: number; y: number; text: string }>;
  title: string;
  subtitle: string;
  callouts: Array<{ n: number; text: string; x: number; y: number; anchorX: number; anchorY: number; side: "left" | "right" }>;
  tip: string;
}

const SKIN = "#e7ded2";
const EDGE = "#8f8175";
const PRIMARY = "#c8502f";
const ASSIST = "#d99a4e";
const TEAM = "#5a8f7a";
const PATH = "#1f5c45";
const EQUIP = "#3e4650";

function project(point: V3, view: MotionView): PosePoint {
  if (view === "side") return { x: point[2], y: -point[1] };
  if (view === "back") return { x: -point[0], y: -point[1] };
  return { x: point[0], y: -point[1] };
}

function ribbon(points: V3[], radiusAt: (index: number) => number, view: MotionView, map: (point: PosePoint) => PosePoint): string {
  if (points.length < 2) return "";
  const projected = points.map((point) => project(point, view));
  const left: PosePoint[] = [];
  const right: PosePoint[] = [];
  for (let index = 0; index < projected.length; index += 1) {
    const prev = projected[Math.max(0, index - 1)];
    const next = projected[Math.min(projected.length - 1, index + 1)];
    let tx = next.x - prev.x;
    let ty = next.y - prev.y;
    const length = Math.hypot(tx, ty) || 1;
    tx /= length;
    ty /= length;
    const radius = radiusAt(index);
    left.push(map({ x: projected[index].x + -ty * radius, y: projected[index].y + tx * radius }));
    right.push(map({ x: projected[index].x - -ty * radius, y: projected[index].y - tx * radius }));
  }
  const outline = [...left, ...right.reverse()];
  return `${outline.map((point, index) => `${index === 0 ? "M" : "L"}${point.x.toFixed(1)} ${point.y.toFixed(1)}`).join(" ")} Z`;
}

function roleColor(role: number): string | null {
  if (role === 2) return PRIMARY;
  if (role === 1) return ASSIST;
  if (role === 3) return TEAM;
  return null;
}

function cueFor(id: string, phaseId: string, isometric: boolean): string {
  const coaching = getCoaching(id);
  if (!coaching) return isometric ? "保持这个姿势，只配合呼吸。" : "";
  if (isometric && phaseId !== "start") return `${coaching.breathing}。身体保持住，不必来回摆动。`;
  if (phaseId === "start") return coaching.start;
  if (phaseId === "effort") return coaching.drive;
  return coaching.ease;
}

function sideNote(clip: MotionClip): string {
  const start = clip.phases[0].pose;
  const effort = clip.phases[Math.min(2, clip.phases.length - 1)].pose;
  const score = (elbowA: number, elbowB: number, hipA: number, hipB: number, kneeA: number, kneeB: number, flexA: number, flexB: number) =>
    Math.abs(elbowA - elbowB) + Math.abs(hipA - hipB) + Math.abs(kneeA - kneeB) + Math.abs(flexA - flexB);
  const left = score(start.lElbow, effort.lElbow, start.lHip, effort.lHip, start.lKnee, effort.lKnee, start.lFlex, effort.lFlex);
  const right = score(start.rElbow, effort.rElbow, start.rHip, effort.rHip, start.rKnee, effort.rKnee, start.rFlex, effort.rFlex);
  if (clip.isometric || Math.abs(left - right) < 28) return "";
  return left > right ? "主要是左侧在动" : "主要是右侧在动";
}

function travelJoint(frames: FigureFrame[]): { key: keyof FigureFrame; points: V3[] } | null {
  const keys = ["lHand", "rHand", "lKnee", "rKnee", "lElbow", "rElbow", "hips"] as const;
  let best: { key: (typeof keys)[number]; distance: number } | null = null;
  for (const key of keys) {
    const points = frames.map((frame) => frame[key] as V3);
    let distance = 0;
    for (let index = 1; index < points.length; index += 1) {
      distance += Math.hypot(points[index][0] - points[index - 1][0], points[index][1] - points[index - 1][1], points[index][2] - points[index - 1][2]);
    }
    if (!best || distance > best.distance) best = { key, distance };
  }
  if (!best || best.distance < 0.12) return null;
  return { key: best.key, points: frames.map((frame) => frame[best.key] as V3) };
}

function has(props: PropKind[], kind: PropKind): boolean {
  return props.includes(kind);
}

const BOTTOM_POSE = new Set([
  "bw-squat", "db-goblet", "bw-reverse-lunge", "db-lunge", "db-rdl", "db-single-rdl", "bw-march",
]);

/** 每个动作只留一张最能看懂的姿势。等长用保持姿势，下蹲和铰链用最低点，其余用发力姿势。 */
export function keyPoseIndex(exerciseId: string): number {
  const clip = getMotionClip(exerciseId);
  if (!clip) return 0;
  if (clip.isometric) return 0;
  if (BOTTOM_POSE.has(exerciseId)) return 1;
  return Math.min(2, clip.phases.length - 1);
}

export function buildPoseScene(exerciseId: string, phaseIndex = keyPoseIndex(exerciseId), options?: { still?: boolean; name?: string }): PoseScene | null {
  const clip = getMotionClip(exerciseId);
  if (!clip) return null;
  const index = ((phaseIndex % clip.phases.length) + clip.phases.length) % clip.phases.length;
  const diagram = DIAGRAM_PHASES[exerciseId];
  const phase = diagram?.[index] ?? clip.phases[index];
  const frames = (diagram ?? clip.phases).map((item) => figureFrame(item.pose));
  const frame = frames[index];
  const roles = regionRoles(exerciseId);
  const view = DIAGRAM_VIEW[exerciseId] ?? clip.view;
  const anchor = [
    frame.head, frame.chest, frame.hips,
    frame.lHand, frame.rHand, frame.lElbow, frame.rElbow, frame.lKnee, frame.rKnee,
    frame.lLeg[frame.lLeg.length - 1], frame.rLeg[frame.rLeg.length - 1],
    frame.lArm[4] ?? frame.lElbow, frame.rArm[4] ?? frame.rElbow,
  ];
  const samples = anchor.map((point) => project(point, view));
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const point of samples) {
    minX = Math.min(minX, point.x);
    maxX = Math.max(maxX, point.x);
    minY = Math.min(minY, point.y);
    maxY = Math.max(maxY, point.y);
  }
  const width = 640;
  const height = 420;
  const stageTop = 76;
  const stageBottom = 452;
  const stageHeight = stageBottom - stageTop;
  const spanX = Math.max(0.4, maxX - minX);
  const spanY = Math.max(0.4, maxY - minY);
  const scale = Math.min((width * 0.66) / spanX, (stageHeight * 0.82) / spanY);
  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;
  const map = (point: PosePoint): PosePoint => ({
    x: width / 2 + (point.x - centerX) * scale,
    y: stageTop + stageHeight / 2 + (point.y - centerY) * scale - stageTop,
  });
  const shapes: PoseScene["shapes"] = [];
  const ellipses: PoseScene["ellipses"] = [];
  const lines: PoseScene["lines"] = [];
  const labels: PoseScene["labels"] = [];

  const contact = [
    frame.head, frame.chest, frame.hips,
    frame.lLeg[frame.lLeg.length - 1], frame.rLeg[frame.rLeg.length - 1],
    frame.lElbow, frame.rElbow,
  ].map((point) => map(project(point, view)));
  const span = [
    frame.head, frame.hips, frame.lHand, frame.rHand,
    frame.lLeg[frame.lLeg.length - 1], frame.rLeg[frame.rLeg.length - 1],
  ].map((point) => map(project(point, view)));
  const floorTop = Math.max(...contact.map((point) => point.y)) + 6;
  const floorLeft = Math.min(...span.map((point) => point.x)) - 48;
  const floorRight = Math.max(...span.map((point) => point.x)) + 48;
  const floor = { x: floorLeft, y: floorTop, width: Math.max(80, floorRight - floorLeft), height: 28 };

  if (has(clip.props, "wall-front") || has(clip.props, "wall-back")) {
    const sign = has(clip.props, "wall-front") ? 1 : -1;
    const wallPoint = map(project(vadd(frame.chest, vmul(frame.forward, 0.42 * sign)), view));
    ellipses.push({ cx: wallPoint.x, cy: height / 2, rx: 10, ry: 150, fill: "#d5d0c8", opacity: 1 });
  }
  if (has(clip.props, "bench")) {
    const benchPoint = map(project(frame.chest, view));
    ellipses.push({ cx: benchPoint.x, cy: floor.y - 22, rx: 78, ry: 18, fill: "#6d6258", opacity: 1 });
  }

  const capsule = (from: V3, to: V3, radius: number, outline = true) => {
    const body = ribbon([from, to], () => radius, view, map);
    if (body) shapes.push({ d: body, fill: SKIN, opacity: 1, ...(outline ? { stroke: EDGE, strokeWidth: 2 } : {}) });
    for (const point of [from, to]) {
      const placed = map(project(point, view));
      ellipses.push({ cx: placed.x, cy: placed.y, rx: radius * scale, ry: radius * scale, fill: SKIN, opacity: 1, ...(outline ? { stroke: EDGE, strokeWidth: 2 } : {}) });
    }
  };
  const hipOf = (side: number) => vadd(frame.hips, vmul(frame.right, side * 0.1));
  const shoulderOf = (arm: V3[]) => arm[Math.min(4, arm.length - 1)];
  const ankleOf = (leg: V3[]) => leg[Math.max(0, Math.min(9, leg.length - 2))];
  const toeOf = (leg: V3[]) => leg[leg.length - 1];
  const farLeft = view !== "front" ? (frame.lElbow[0] < frame.rElbow[0]) : true;
  const sides = farLeft ? [-1, 1] : [1, -1];
  // 远侧肢体先画（颜色淡一点制造纵深），近侧后画。
  for (const side of [...sides].reverse()) {
    const leg = side < 0 ? frame.lLeg : frame.rLeg;
    const knee = side < 0 ? frame.lKnee : frame.rKnee;
    capsule(hipOf(side), knee, 0.058);
    capsule(knee, ankleOf(leg), 0.04);
    capsule(ankleOf(leg), toeOf(leg), 0.026);
  }
  // 躯干：上宽下窄，不再是单个大椭圆。
  const torsoShape = ribbon([frame.hips, frame.chest], (index) => (index === 0 ? 0.082 : 0.098), view, map);
  if (torsoShape) shapes.push({ d: torsoShape, fill: SKIN, opacity: 1, stroke: EDGE, strokeWidth: 2.4 });
  const neck = vadd(frame.chest, vmul(frame.up, 0.11));
  capsule(frame.chest, neck, 0.036);
  for (const side of [...sides].reverse()) {
    const arm = side < 0 ? frame.lArm : frame.rArm;
    const elbow = side < 0 ? frame.lElbow : frame.rElbow;
    const hand = side < 0 ? frame.lHand : frame.rHand;
    const shoulder = shoulderOf(arm);
    capsule(shoulder, elbow, 0.036);
    capsule(elbow, hand, 0.03);
    // 手掌：小圆 + 一点延伸，撑地时能看出是手。
    const reach = vadd(hand, vmul(vnorm(vsub(hand, elbow)), 0.035));
    capsule(hand, reach, 0.024);
  }
  // 近侧肢体描边加粗，区分前后。
  for (const side of sides) {
    const leg = side < 0 ? frame.lLeg : frame.rLeg;
    const knee = side < 0 ? frame.lKnee : frame.rKnee;
    capsule(hipOf(side), knee, 0.058);
    capsule(knee, ankleOf(leg), 0.04);
    capsule(ankleOf(leg), toeOf(leg), 0.026);
    const foot = map(project(toeOf(leg), view));
    ellipses.push({ cx: foot.x, cy: foot.y + 2, rx: 0.045 * scale, ry: 0.022 * scale, fill: SKIN, opacity: 1, stroke: EDGE, strokeWidth: 2 });
    const arm = side < 0 ? frame.lArm : frame.rArm;
    const elbow = side < 0 ? frame.lElbow : frame.rElbow;
    const hand = side < 0 ? frame.lHand : frame.rHand;
    capsule(shoulderOf(arm), elbow, 0.036);
    capsule(elbow, hand, 0.03);
  }
  const head = map(project(vadd(neck, vmul(frame.up, 0.06)), view));
  ellipses.push({ cx: head.x, cy: head.y, rx: 0.072 * scale, ry: 0.083 * scale, fill: SKIN, opacity: 1, stroke: EDGE, strokeWidth: 2.4 });

  paintRegion(frame, roles, view, map, scale, ellipses, lines);
  const bellPlates = drawGear(clip.props, frame, view, map, lines, ellipses);

  const travel = options?.still || clip.isometric ? null : travelJoint(frames);
  if (!options?.still && travel) {
    const mapped = travel.points.map((point) => map(project(point, view)));
    for (let step = 1; step < mapped.length; step += 1) {
      lines.push({
        x1: mapped[step - 1].x,
        y1: mapped[step - 1].y,
        x2: mapped[step].x,
        y2: mapped[step].y,
        stroke: PATH,
        width: step === index + 1 || (index === 0 && step === mapped.length) ? 3 : 1.5,
        dashed: true,
      });
    }
    const here = mapped[index];
    const prev = mapped[(index + mapped.length - 1) % mapped.length];
    lines.push({ x1: prev.x, y1: prev.y, x2: here.x, y2: here.y, stroke: PATH, width: 3, dashed: false });
    ellipses.push({ cx: here.x, cy: here.y, rx: 6, ry: 6, fill: PATH, opacity: 1 });
  } else if (clip.isometric) {
    labels.push({ x: 250, y: 110, text: "保持姿势" });
  } else if (options?.still) {
    // 静态讲解图：画出动作从起始到发力的走向，让静止画面也能看懂往哪动。
    const joint = travelJoint(frames);
    if (joint) {
      const first = map(project(joint.points[0], view));
      const last = map(project(joint.points[joint.points.length - 1], view));
      // 位移太短的关节不画箭头，避免缩成一个小符号。
      if (Math.hypot(last.x - first.x, last.y - first.y) > 28) {
        lines.push({ x1: first.x, y1: first.y, x2: last.x, y2: last.y, stroke: PATH, width: 2.5, dashed: false, arrow: true });
      }
    }
  }

  const note = sideNote(clip);
  if (note) labels.push({ x: 28, y: 430, text: note });

  // 参考健身图解：编号气泡 + 虚线引线，指向身体关键部位。
  const coaching = getCoaching(exerciseId);
  const clipTitle = phase.label;
  const projected = (point: V3) => map(project(point, view));
  const anchors: Array<{ key: V3; label: string; side: "left" | "right" }> = [
    { key: frame.head, label: "头颈放松", side: "left" },
    { key: frame.chest, label: coaching?.muscles ?? "主要发力", side: "right" },
    { key: frame.hips, label: "髋部稳定", side: "left" },
    { key: frame.rHand, label: "手臂 / 支撑", side: "right" },
  ];
  const callouts: PoseScene["callouts"] = [];
  let leftSlot = 0;
  let rightSlot = 0;
  for (const item of anchors) {
    const anchor = projected(item.key);
    const y = 124 + (item.side === "left" ? leftSlot : rightSlot) * 92;
    if (item.side === "left") leftSlot += 1;
    else rightSlot += 1;
    const shortText = item.label.length > 8 ? `${item.label.slice(0, 7)}…` : item.label;
    callouts.push({
      n: callouts.length + 1,
      text: shortText,
      x: item.side === "left" ? 16 : width - 168,
      y,
      anchorX: anchor.x,
      anchorY: anchor.y,
      side: item.side,
    });
  }
  const tipText = coaching ? (clip.isometric ? coaching.breathing : coaching.swap) : "按自己的节奏做，动作不舒服就停下。";

  const signature = [frame.lHand, frame.rHand, frame.lKnee, frame.rKnee, frame.hips, frame.head, frame.lLeg[frame.lLeg.length - 1], frame.rLeg[frame.rLeg.length - 1]]
    .map((point) => point.map((value) => value.toFixed(2)).join(","))
    .join("|");

  return {
    exerciseId,
    phaseIndex: index,
    phaseId: clip.phases[index].id,
    phaseLabel: phase.label,
    cue: cueFor(exerciseId, clip.phases[index].id, clip.isometric),
    sideNote: note,
    isometric: clip.isometric,
    signature,
    floor,
    bellPlates,
    shapes,
    ellipses,
    lines,
    labels,
    title: `${options?.name ?? exerciseId} · ${clipTitle}`,
    subtitle: coaching ? `${coaching.muscles}发力 · ${coaching.kind === "hold" ? "静态保持" : coaching.kind === "breath" ? "呼吸放松" : "动态训练"}` : "动作示意",
    callouts,
    tip: tipText,
  };
}

function paintRegion(
  frame: FigureFrame,
  roles: RoleMap,
  view: MotionView,
  map: (point: PosePoint) => PosePoint,
  scale: number,
  ellipses: PoseScene["ellipses"],
  lines: PoseScene["lines"],
) {
  const opacityOf = (region: Region) => (roles[region] === 2 ? 0.9 : roles[region] === 1 ? 0.62 : 0.4);
  const put = (region: Region, point: V3, shift: number, rx: number, ry: number) => {
    const color = roleColor(roles[region]);
    if (!color) return;
    const placed = map(project(vadd(point, vmul(frame.forward, shift)), view));
    ellipses.push({
      cx: placed.x,
      cy: placed.y,
      rx: rx * scale,
      ry: ry * scale,
      fill: color,
      opacity: opacityOf(region),
    });
  };
  // 沿肢体画一条肌群色带，比单个圆点更像“这块肌肉在发力”。
  const band = (region: Region, from: V3, to: V3, shift: number, width: number) => {
    const color = roleColor(roles[region]);
    if (!color) return;
    const a = map(project(vadd(from, vmul(frame.forward, shift)), view));
    const b = map(project(vadd(to, vmul(frame.forward, shift)), view));
    lines.push({
      x1: a.x, y1: a.y, x2: b.x, y2: b.y,
      stroke: color, width: Math.max(5, width * scale), dashed: false,
    });
  };
  const mid = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  put("pec", frame.chest, 0.05, 0.09, 0.055);
  put("abs", mid(frame.chest, frame.hips, 0.55), 0.04, 0.07, 0.08);
  put("lat", frame.chest, -0.05, 0.1, 0.08);
  put("trap", mid(frame.chest, frame.head, 0.35), -0.03, 0.07, 0.04);
  put("erector", mid(frame.chest, frame.hips, 0.45), -0.04, 0.05, 0.09);
  put("glute", frame.hips, -0.05, 0.09, 0.07);
  put("hipFlexor", frame.hips, 0.05, 0.05, 0.04);
  const limbs: Array<[V3, V3, V3, V3]> = [
    [frame.lHand, frame.lElbow, frame.lKnee, frame.lLeg[frame.lLeg.length - 1]],
    [frame.rHand, frame.rElbow, frame.rKnee, frame.rLeg[frame.rLeg.length - 1]],
  ];
  for (const [hand, elbow, knee, foot] of limbs) {
    const shoulder = mid(elbow, frame.chest, 0.55);
    const hip = mid(knee, frame.hips, 0.72);
    put("deltFront", shoulder, 0.03, 0.045, 0.04);
    put("deltMid", shoulder, 0, 0.05, 0.04);
    put("deltRear", shoulder, -0.03, 0.045, 0.04);
    band("biceps", mid(shoulder, elbow, 0.2), mid(shoulder, elbow, 0.85), 0.02, 0.022);
    band("triceps", mid(shoulder, elbow, 0.2), mid(shoulder, elbow, 0.85), -0.02, 0.022);
    band("forearm", mid(elbow, hand, 0.15), mid(elbow, hand, 0.85), 0, 0.018);
    band("quad", mid(hip, knee, 0.12), mid(hip, knee, 0.9), 0.035, 0.036);
    band("hamstring", mid(hip, knee, 0.12), mid(hip, knee, 0.9), -0.035, 0.03);
    band("calf", mid(knee, foot, 0.15), mid(knee, foot, 0.85), -0.02, 0.026);
  }
}

function drawDumbbell(
  hand: V3,
  elbow: V3,
  view: MotionView,
  map: (point: PosePoint) => PosePoint,
  lines: PoseScene["lines"],
  ellipses: PoseScene["ellipses"],
) {
  const at = map(project(hand, view));
  const from = map(project(elbow, view));
  let dx = at.x - from.x;
  let dy = at.y - from.y;
  const length = Math.hypot(dx, dy) || 1;
  dx /= length;
  dy /= length;
  const sideX = -dy;
  const sideY = dx;
  const gap = 18;
  const left = { x: at.x + sideX * gap, y: at.y + sideY * gap };
  const right = { x: at.x - sideX * gap, y: at.y - sideY * gap };
  lines.push({ x1: left.x, y1: left.y, x2: right.x, y2: right.y, stroke: "#1d2328", width: 7, dashed: false });
  ellipses.push({ cx: left.x, cy: left.y, rx: 16, ry: 16, fill: EQUIP, opacity: 1 });
  ellipses.push({ cx: right.x, cy: right.y, rx: 16, ry: 16, fill: EQUIP, opacity: 1 });
}

function drawGear(
  props: PropKind[],
  frame: FigureFrame,
  view: MotionView,
  map: (point: PosePoint) => PosePoint,
  lines: PoseScene["lines"],
  ellipses: PoseScene["ellipses"],
) {
  let plates = 0;
  const bell = (hand: V3, elbow: V3) => {
    drawDumbbell(hand, elbow, view, map, lines, ellipses);
    plates += 2;
  };
  if (props.includes("bells")) {
    const left = map(project(frame.lHand, view));
    const right = map(project(frame.rHand, view));
    if (Math.hypot(left.x - right.x, left.y - right.y) < 36) bell(frame.rHand, frame.rElbow);
    else {
      bell(frame.lHand, frame.lElbow);
      bell(frame.rHand, frame.rElbow);
    }
  }
  if (props.includes("bell-one") || props.includes("goblet")) bell(frame.rHand, frame.rElbow);
  if (props.includes("hip-bell")) bell(frame.hips, frame.chest);
  if (props.includes("towel")) {
    const left = map(project(frame.lHand, view));
    const right = map(project(frame.rHand, view));
    lines.push({ x1: left.x, y1: left.y, x2: right.x, y2: right.y, stroke: "#d7d2c8", width: 8, dashed: false });
  }
  return plates;
}

export function posePhaseCount(exerciseId: string): number {
  return getMotionClip(exerciseId)?.phases.length ?? 0;
}
