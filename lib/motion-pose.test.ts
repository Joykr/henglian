import { describe, expect, it } from "vitest";
import { EXERCISES } from "@/lib/exercises";
import { buildFigure, highlightSide } from "@/lib/figure-mesh";
import {
  angleDelta,
  clipSignature,
  figureFrame,
  getMotionClip,
  motionClipIds,
  regionRoles,
  sampleClip,
} from "@/lib/motion-pose";

describe("三维示范映射", () => {
  it("50 个动作各自有一套参数，居家才出现哑铃", () => {
    expect(motionClipIds().sort()).toEqual(EXERCISES.map((exercise) => exercise.id).sort());
    const signatures = new Set<string>();
    for (const exercise of EXERCISES) {
      const clip = getMotionClip(exercise.id);
      expect(clip, exercise.id).toBeTruthy();
      if (!clip) continue;
      expect(clip.phases).toHaveLength(4);
      expect(clip.phases[0].label).toContain("起始");
      signatures.add(clipSignature(clip));
      const belled = clip.props.some((prop) => prop === "bells" || prop === "bell-one" || prop === "goblet" || prop === "hip-bell");
      expect(belled).toBe(exercise.equipment === "dumbbell");
    }
    expect(signatures.size).toBe(EXERCISES.length);
  });

  it("深蹲、推、划船、平板和踏步的动作幅度不一样", () => {
    expect(angleDelta("bw-squat")).toBeGreaterThan(25);
    expect(angleDelta("db-curl")).toBeGreaterThan(40);
    expect(angleDelta("bw-march")).toBeGreaterThan(30);
    expect(angleDelta("db-bent-row")).toBeGreaterThan(25);
    expect(angleDelta("bw-plank")).toBeLessThan(3);
    expect(angleDelta("bw-wall-sit")).toBeLessThan(3);
    expect(angleDelta("bw-breathing")).toBeLessThan(3);
    expect(angleDelta("bw-side-plank")).toBeLessThan(3);
    const push = sampleClip(getMotionClip("bw-pushup")!, 0).pose.rootPitch;
    const press = sampleClip(getMotionClip("db-floor-press")!, 0).pose.rootPitch;
    expect(push).toBeGreaterThan(40);
    expect(press).toBeLessThan(-40);
  });

  it("站立时头在髋上方，卧推时身体更接近水平", () => {
    const squat = figureFrame(sampleClip(getMotionClip("bw-squat")!, 0).pose);
    const press = figureFrame(sampleClip(getMotionClip("db-floor-press")!, 0.2).pose);
    expect(squat.head[1] - squat.hips[1]).toBeGreaterThan(0.35);
    expect(Math.abs(press.head[1] - press.hips[1])).toBeLessThan(0.28);
    const low = figureFrame(sampleClip(getMotionClip("bw-squat")!, getMotionClip("bw-squat")!.duration * 0.28).pose);
    expect(low.hips[1]).toBeLessThan(squat.hips[1] - 0.05);
  });

  it("划船的主色在身体后方，卧推的主色在身体前方", () => {
    const rowPose = sampleClip(getMotionClip("db-bent-row")!, 0.2).pose;
    const rowFrame = figureFrame(rowPose);
    const rowSide = highlightSide(rowPose, regionRoles("db-bent-row"), rowFrame.forward);
    const pressPose = sampleClip(getMotionClip("db-floor-press")!, 0.2).pose;
    const pressFrame = figureFrame(pressPose);
    const pressSide = highlightSide(pressPose, regionRoles("db-floor-press"), pressFrame.forward);
    expect(rowSide).toBeLessThan(0);
    expect(pressSide).toBeGreaterThan(0);
    const mesh = buildFigure(rowPose, regionRoles("db-bent-row"));
    expect(mesh.positions.length).toBeGreaterThan(1500);
    expect(mesh.indices.length).toBeGreaterThan(1500);
  });
});
