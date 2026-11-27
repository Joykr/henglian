import { describe, expect, it } from "vitest";
import { EXERCISES } from "@/lib/exercises";
import { figureFrame, getMotionClip } from "@/lib/motion-pose";
import { DIAGRAM_PHASES } from "@/lib/diagram-pose";
import { buildPoseScene, keyPoseIndex } from "@/lib/pose-drawing";

function metrics(id: string, phase: number) {
  const pose = DIAGRAM_PHASES[id]?.[phase]?.pose ?? getMotionClip(id)!.phases[phase].pose;
  const frame = figureFrame(pose);
  return {
    headY: frame.head[1],
    chestY: frame.chest[1],
    hipY: frame.hips[1],
    footY: Math.min(frame.lLeg[frame.lLeg.length - 1][1], frame.rLeg[frame.rLeg.length - 1][1]),
    handY: frame.rHand[1],
    elbowY: frame.rElbow[1],
    headZ: frame.head[2],
    hipZ: frame.hips[2],
  };
}

describe("动作库分步图", () => {
  it("50 个动作都有四个阶段，姿势不是同一张图换标题", () => {
    for (const exercise of EXERCISES) {
      const clip = getMotionClip(exercise.id);
      expect(clip?.phases).toHaveLength(4);
      const start = buildPoseScene(exercise.id, 0);
      const effort = buildPoseScene(exercise.id, 2);
      expect(start?.shapes.length).toBeGreaterThan(4);
      expect(start?.cue.length).toBeGreaterThan(4);
      expect(effort?.phaseLabel).not.toBe(start?.phaseLabel);
      if (clip?.isometric) {
        expect(start?.signature).toBe(effort?.signature);
        expect(start?.labels.some((item) => item.text.includes("保持"))).toBe(true);
      } else {
        expect(start?.signature).not.toBe(effort?.signature);
      }
    }
  });

  it("上肢、深蹲、髋铰链、核心和踏步的姿势彼此不同", () => {
    const press = buildPoseScene("db-floor-press", 2)?.signature;
    const squat = buildPoseScene("bw-squat", 1)?.signature;
    const hinge = buildPoseScene("db-rdl", 1)?.signature;
    const plank = buildPoseScene("bw-plank", 0)?.signature;
    const march = buildPoseScene("bw-march", 1)?.signature;
    const ids = new Set([press, squat, hinge, plank, march]);
    expect(ids.size).toBe(5);
    expect(buildPoseScene("db-floor-press", 0)?.signature).not.toBe(press);
    expect(buildPoseScene("bw-squat", 0)?.signature).not.toBe(squat);
  });

  it("代表动作的脚或躯干贴着地面，哑铃画得出来", () => {
    const down = metrics("db-floor-press", 0);
    const up = metrics("db-floor-press", 2);
    expect(Math.abs(down.headY - down.hipY)).toBeLessThan(0.12);
    expect(Math.abs(down.chestY - down.hipY)).toBeLessThan(0.12);
    expect(Math.abs(down.footY - Math.min(down.headY, down.hipY))).toBeLessThan(0.16);
    expect(down.elbowY).toBeLessThan(up.elbowY - 0.1);
    expect(up.handY).toBeGreaterThan(down.handY + 0.15);
    const pressDown = buildPoseScene("db-floor-press", 0);
    const pressUp = buildPoseScene("db-floor-press", 2);
    expect(pressDown && pressDown.floor.width).toBeGreaterThan(220);
    expect(pressDown?.bellPlates).toBeGreaterThanOrEqual(2);
    expect(pressUp?.bellPlates).toBeGreaterThanOrEqual(2);
    expect(pressDown?.signature).not.toBe(pressUp?.signature);

    const squat = metrics("bw-squat", 1);
    expect(squat.footY).toBeLessThan(squat.hipY - 0.4);
    expect(buildPoseScene("bw-squat", 1)?.floor.width).toBeGreaterThan(180);

    const row = metrics("db-bent-row", 1);
    expect(row.footY).toBeLessThan(row.hipY - 0.35);
    expect(Math.abs(row.headZ - row.hipZ)).toBeGreaterThan(0.25);
    expect(buildPoseScene("db-bent-row", 1)?.bellPlates).toBeGreaterThanOrEqual(2);

    const plank = metrics("bw-plank", 0);
    expect(Math.abs(plank.headY - plank.hipY)).toBeLessThan(0.12);
    expect(Math.abs(plank.elbowY - plank.footY)).toBeLessThan(0.14);
    expect(plank.elbowY).toBeLessThan(plank.chestY - 0.08);

    const bridgeDown = metrics("bw-glute-bridge", 0);
    const bridgeUp = metrics("bw-glute-bridge", 2);
    expect(bridgeUp.hipY).toBeGreaterThan(bridgeDown.hipY + 0.12);
    expect(Math.abs(bridgeDown.footY - bridgeUp.footY)).toBeLessThan(0.16);

    const hinge = metrics("db-rdl", 1);
    expect(hinge.footY).toBeLessThan(hinge.hipY - 0.35);
    expect(buildPoseScene("db-rdl", 1)?.bellPlates).toBeGreaterThanOrEqual(2);
  });

  it("每个动作都有一张固定讲解图", () => {
    for (const exercise of EXERCISES) {
      const index = keyPoseIndex(exercise.id);
      const scene = buildPoseScene(exercise.id, index, { still: true });
      expect(index).toBeGreaterThanOrEqual(0);
      expect(index).toBeLessThan(4);
      expect(scene?.shapes.length).toBeGreaterThan(4);
      expect(scene?.floor.width).toBeGreaterThan(80);
      expect(scene?.cue.length).toBeGreaterThan(4);
      expect(scene?.lines.some((line) => line.dashed)).toBe(false);
      const held = scene?.labels.some((item) => item.text === "保持姿势") ?? false;
      expect(held).toBe(Boolean(getMotionClip(exercise.id)?.isometric));
    }
  });
});
