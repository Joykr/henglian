import {
  figureFrame,
  vadd,
  vcross,
  vdot,
  vlen,
  vmul,
  vnorm,
  vsub,
  type FigureFrame,
  type JointAngles,
  type Region,
  type RoleMap,
  type V3,
} from "@/lib/motion-pose";

export interface FigureMesh {
  positions: Float32Array;
  colors: Float32Array;
  indices: Uint32Array;
}

const SKIN: V3 = [0.67, 0.68, 0.71];
const SKIN_BACK: V3 = [0.56, 0.57, 0.6];
const PRIMARY: V3 = [0.86, 0.34, 0.2];
const ASSIST: V3 = [0.88, 0.62, 0.32];
const TEAM: V3 = [0.8, 0.5, 0.3];

function paint(region: Region | "skin", roles: RoleMap, frontness: number): V3 {
  const role = region === "skin" ? 0 : roles[region];
  if (role === 2) return PRIMARY;
  if (role === 1) return ASSIST;
  if (role === 3) return TEAM;
  return frontness >= 0 ? SKIN : SKIN_BACK;
}

function bestRegion(candidates: Array<Region | "skin">, roles: RoleMap): Region | "skin" {
  let choice: Region | "skin" = candidates[0] ?? "skin";
  let score = -1;
  for (const candidate of candidates) {
    if (candidate === "skin") continue;
    const role = roles[candidate];
    const value = role === 3 ? 2.4 : role;
    if (value > score) {
      score = value;
      choice = candidate;
    }
  }
  return score > 0 ? choice : (candidates[0] ?? "skin");
}

function torsoRegion(t: number, front: number, side: number, roles: RoleMap): Region | "skin" {
  if (t > 0.9) return "skin";
  if (t > 0.55 && t < 0.86 && front > 0.25) return bestRegion(["pec", "skin"], roles);
  if (t > 0.48 && t < 0.88 && front < -0.15 && Math.abs(side) > 0.25) return bestRegion(["lat", "rhomboid", "trap", "skin"], roles);
  if (t > 0.62 && t < 0.9 && front < -0.1 && Math.abs(side) <= 0.42) return bestRegion(["trap", "rhomboid", "erector", "skin"], roles);
  if (t > 0.3 && t < 0.58 && front < -0.14) return bestRegion(["erector", "lat", "skin"], roles);
  if (t > 0.26 && t < 0.55 && front > 0.22) return bestRegion(["abs", "oblique", "skin"], roles);
  if (t > 0.22 && t < 0.5 && Math.abs(side) > 0.48) return bestRegion(["oblique", "abs", "skin"], roles);
  if (t < 0.24 && front < -0.02) return bestRegion(["glute", "skin"], roles);
  if (t < 0.26 && front > 0.32) return bestRegion(["hipFlexor", "abs", "skin"], roles);
  return "skin";
}

function armRegion(t: number, front: number, roles: RoleMap): Region | "skin" {
  if (t < 0.2) {
    if (front > 0.4) return bestRegion(["deltFront", "deltMid", "skin"], roles);
    if (front < -0.22) return bestRegion(["deltRear", "deltMid", "skin"], roles);
    return bestRegion(["deltMid", "deltFront", "deltRear", "skin"], roles);
  }
  if (t < 0.64) {
    if (front > 0.12) return bestRegion(["biceps", "triceps", "skin"], roles);
    if (front < -0.12) return bestRegion(["triceps", "biceps", "skin"], roles);
  }
  if (t >= 0.62) return bestRegion(["forearm", "skin"], roles);
  return "skin";
}

function legRegion(t: number, front: number, roles: RoleMap): Region | "skin" {
  if (t < 0.18 && front > 0.32) return bestRegion(["hipFlexor", "quad", "skin"], roles);
  if (t < 0.2 && front <= 0.1) return bestRegion(["glute", "hamstring", "skin"], roles);
  if (t < 0.56) {
    if (front > 0.08) return bestRegion(["quad", "hipFlexor", "skin"], roles);
    if (front < -0.08) return bestRegion(["hamstring", "glute", "skin"], roles);
  }
  if (t >= 0.56 && t < 0.86 && front < 0.15) return bestRegion(["calf", "skin"], roles);
  return "skin";
}

class Builder {
  positions: number[] = [];
  colors: number[] = [];
  indices: number[] = [];

  vertex(point: V3, color: V3): number {
    const index = this.positions.length / 3;
    this.positions.push(point[0], point[1], point[2]);
    this.colors.push(color[0], color[1], color[2]);
    return index;
  }

  tri(a: number, b: number, c: number) {
    this.indices.push(a, b, c);
  }

  tube(points: V3[], sides: number, forward: V3, roles: RoleMap, kind: "torso" | "arm" | "leg" | "palm" | "finger", breath: number) {
    const rings: number[][] = [];
    for (let index = 0; index < points.length; index += 1) {
      const prev = points[Math.max(0, index - 1)];
      const next = points[Math.min(points.length - 1, index + 1)];
      const tangent = vnorm(vsub(next, prev));
      let side = vcross(tangent, forward);
      if (vlen(side) < 0.08) side = vcross(tangent, [0, 1, 0]);
      side = vnorm(side);
      const up = vnorm(vcross(side, tangent));
      const t = index / Math.max(1, points.length - 1);
      const ring: number[] = [];
      for (let step = 0; step < sides; step += 1) {
        const ang = (step / sides) * Math.PI * 2;
        const cos = Math.cos(ang);
        const sin = Math.sin(ang);
        const frontness = sin;
        const sideness = cos;
        const region = kind === "torso"
          ? torsoRegion(t, frontness, sideness, roles)
          : kind === "arm" || kind === "palm" || kind === "finger"
            ? (kind === "finger" ? "skin" : armRegion(t, frontness, roles))
            : legRegion(t, frontness, roles);
        const radius = this.radius(kind, t, breath, region, roles);
        const rx = radius * (kind === "palm" || (kind === "leg" && t > 0.86) ? 1.35 : 1);
        const ry = radius * (kind === "palm" || (kind === "leg" && t > 0.86) ? 0.42 : kind === "torso" ? 0.82 : 0.92);
        let center = points[index];
        if (kind === "torso") {
          const shift = (t > 0.46 && t < 0.66 ? 0.03 : 0) + (t < 0.18 ? -0.035 : 0);
          center = vadd(center, vmul(forward, shift + breath * (t > 0.4 && t < 0.66 ? 0.02 : 0)));
        }
        const point = vadd(center, vadd(vmul(side, cos * rx), vmul(up, sin * ry)));
        ring.push(this.vertex(point, paint(region, roles, frontness)));
      }
      rings.push(ring);
    }
    for (let index = 0; index < rings.length - 1; index += 1) {
      for (let step = 0; step < sides; step += 1) {
        const next = (step + 1) % sides;
        const a = rings[index][step];
        const b = rings[index][next];
        const c = rings[index + 1][step];
        const d = rings[index + 1][next];
        this.tri(a, c, b);
        this.tri(b, c, d);
      }
    }
    if (kind === "torso" || kind === "finger") {
      const last = points[points.length - 1];
      const prev = points[points.length - 2] ?? last;
      const tip = vadd(last, vmul(vnorm(vsub(last, prev)), kind === "torso" ? 0.04 : 0.012));
      const tipIndex = this.vertex(tip, paint("skin", roles, 1));
      const ring = rings[rings.length - 1];
      for (let step = 0; step < sides; step += 1) this.tri(ring[step], tipIndex, ring[(step + 1) % sides]);
    }
  }

  radius(kind: string, t: number, breath: number, region: Region | "skin", roles: RoleMap): number {
    let base = 0.05;
    if (kind === "torso") {
      if (t < 0.18) base = 0.15;
      else if (t < 0.34) base = 0.116;
      else if (t < 0.72) base = 0.16 + breath * 0.012;
      else if (t < 0.9) base = 0.055;
      else base = 0.048;
    } else if (kind === "arm") {
      if (t < 0.18) base = 0.072;
      else if (t < 0.42) base = 0.052;
      else if (t < 0.55) base = 0.04;
      else if (t < 0.78) base = 0.046;
      else base = 0.032;
    } else if (kind === "palm") {
      base = 0.034;
    } else if (kind === "finger") {
      base = 0.016 - t * 0.003;
    } else if (t < 0.16) base = 0.088;
    else if (t < 0.42) base = 0.072;
    else if (t < 0.55) base = 0.048;
    else if (t < 0.78) base = 0.052;
    else if (t < 0.88) base = 0.036;
    else base = 0.03;
    const role = region === "skin" ? 0 : roles[region];
    if (role === 2) base += 0.012;
    else if (role === 1 || role === 3) base += 0.006;
    return base;
  }
}

function handParts(arm: V3[], forward: V3, roles: RoleMap, builder: Builder) {
  const count = arm.length;
  const wrist = arm[count - 1];
  const prev = arm[count - 2] ?? wrist;
  const tangent = vnorm(vsub(wrist, prev));
  let side = vcross(tangent, forward);
  if (vlen(side) < 0.08) side = vcross(tangent, [0, 1, 0]);
  side = vnorm(side);
  const up = vnorm(vcross(side, tangent));
  const palm: V3[] = [];
  for (let step = 0; step < 5; step += 1) {
    palm.push(vadd(wrist, vmul(tangent, 0.012 + step * 0.016)));
  }
  builder.tube(palm, 12, up, roles, "palm", 0);
  const palmEnd = palm[palm.length - 1];
  for (let finger = 0; finger < 4; finger += 1) {
    const origin = vadd(vadd(palmEnd, vmul(side, (finger - 1.5) * 0.016)), vmul(tangent, -0.008));
    const length = 0.05 - finger * 0.003;
    const chain: V3[] = [];
    for (let step = 0; step < 4; step += 1) chain.push(vadd(origin, vmul(tangent, (step / 3) * length)));
    builder.tube(chain, 8, up, roles, "finger", 0);
  }
  const thumbOrigin = vadd(vadd(palm[1] ?? wrist, vmul(side, 0.04)), vmul(up, 0.012));
  const thumbDir = vnorm(vadd(vmul(side, 0.65), vmul(tangent, 0.55)));
  const thumb: V3[] = [];
  for (let step = 0; step < 4; step += 1) thumb.push(vadd(thumbOrigin, vmul(thumbDir, (step / 3) * 0.046)));
  builder.tube(thumb, 8, up, roles, "finger", 0);
}

function neckCut(count: number) {
  return Math.max(4, Math.round(count * 0.78));
}

function addHead(builder: Builder, frame: FigureFrame, roles: RoleMap) {
  const cut = neckCut(frame.torso.length);
  const neck = frame.torso[cut - 1] ?? frame.head;
  const prev = frame.torso[Math.max(0, cut - 2)] ?? neck;
  const up = vnorm(vsub(neck, prev));
  let right = vcross(up, frame.forward);
  if (vlen(right) < 0.05) right = frame.right;
  right = vnorm(right);
  const forward = vnorm(vcross(right, up));
  const center = vadd(neck, vmul(up, 0.045));
  const stacks = 12;
  const sides = 18;
  const rings: number[][] = [];
  for (let stack = 0; stack <= stacks; stack += 1) {
    const phi = (stack / stacks) * Math.PI;
    const sy = Math.cos(phi);
    const sr = Math.sin(phi);
    const ring: number[] = [];
    for (let step = 0; step < sides; step += 1) {
      const theta = (step / sides) * Math.PI * 2;
      const point = vadd(center, vadd(vadd(vmul(right, Math.cos(theta) * sr * 0.1), vmul(up, sy * 0.12)), vmul(forward, Math.sin(theta) * sr * 0.108)));
      ring.push(builder.vertex(point, paint("skin", roles, Math.sin(theta))));
    }
    rings.push(ring);
  }
  for (let stack = 0; stack < stacks; stack += 1) {
    for (let step = 0; step < sides; step += 1) {
      const next = (step + 1) % sides;
      builder.tri(rings[stack][step], rings[stack + 1][step], rings[stack][next]);
      builder.tri(rings[stack][next], rings[stack + 1][step], rings[stack + 1][next]);
    }
  }
}

export function buildFigure(pose: JointAngles, roles: RoleMap): FigureMesh {
  const frame = figureFrame(pose);
  return buildFromFrame(frame, roles, pose.breath);
}

export function buildFromFrame(frame: FigureFrame, roles: RoleMap, breath: number): FigureMesh {
  const builder = new Builder();
  const forward = vlen(frame.forward) > 0 ? frame.forward : ([0, 0, 1] as V3);
  const neckEnd = neckCut(frame.torso.length);
  builder.tube(frame.torso.slice(0, neckEnd), 24, forward, roles, "torso", breath);
  addHead(builder, frame, roles);
  builder.tube(frame.lArm, 16, forward, roles, "arm", breath);
  builder.tube(frame.rArm, 16, forward, roles, "arm", breath);
  builder.tube(frame.lLeg, 18, forward, roles, "leg", breath);
  builder.tube(frame.rLeg, 18, forward, roles, "leg", breath);
  handParts(frame.lArm, forward, roles, builder);
  handParts(frame.rArm, forward, roles, builder);
  return {
    positions: new Float32Array(builder.positions),
    colors: new Float32Array(builder.colors),
    indices: new Uint32Array(builder.indices),
  };
}

export function highlightSide(pose: JointAngles, roles: RoleMap, forward: V3): number {
  const mesh = buildFigure(pose, roles);
  let weight = 0;
  let score = 0;
  const torso = figureFrame(pose).torso;
  for (let index = 0; index < mesh.colors.length; index += 3) {
    const primary = mesh.colors[index] > 0.8 && mesh.colors[index + 1] < 0.45;
    if (!primary) continue;
    const vertex: V3 = [mesh.positions[index], mesh.positions[index + 1], mesh.positions[index + 2]];
    let nearest = torso[0];
    let nearestDist = Number.POSITIVE_INFINITY;
    for (const point of torso) {
      const dist = vlen(vsub(vertex, point));
      if (dist < nearestDist) {
        nearestDist = dist;
        nearest = point;
      }
    }
    score += vdot(vsub(vertex, nearest), forward);
    weight += 1;
  }
  return weight === 0 ? 0 : score / weight;
}
