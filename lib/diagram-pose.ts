import type { JointAngles, MotionView } from "@/lib/motion-pose";

function pose(partial: Partial<JointAngles>): JointAngles {
  return {
    rootX: 0, rootY: 0.78, rootZ: 0,
    rootPitch: 0, rootYaw: 0, rootRoll: 0,
    spine: 0, chest: 0, neck: 0,
    lFlex: 6, lAbd: 12, lTwist: 0, lElbow: 8,
    rFlex: 6, rAbd: 12, rTwist: 0, rElbow: 8,
    lHip: 4, lHipAbd: 6, lKnee: 6, lAnkle: 0,
    rHip: 4, rHipAbd: 6, rKnee: 6, rAnkle: 0,
    breath: 0,
    ...partial,
  };
}

const lie = pose({
  rootPitch: -90,
  rootY: 0.22,
  lHip: 55, rHip: 55, lKnee: 90, rKnee: 90, lAnkle: 8, rAnkle: 8,
  lFlex: 8, rFlex: 8, lAbd: 8, rAbd: 8, lElbow: 10, rElbow: 10,
});

function press(partial: Partial<JointAngles>): JointAngles {
  return pose({ ...lie, ...partial });
}

export interface DiagramPhase {
  label: string;
  pose: JointAngles;
}

/** 只给平面分步图用。训练页的三维示范仍读原来的关节参数。 */
export const DIAGRAM_PHASES: Record<string, DiagramPhase[]> = {
  "db-floor-press": [
    { label: "起始态", pose: press({ lFlex: 0, rFlex: 0, lAbd: 58, rAbd: 58, lElbow: 92, rElbow: 92 }) },
    { label: "开始推", pose: press({ lFlex: 40, rFlex: 40, lAbd: 36, rAbd: 36, lElbow: 55, rElbow: 55 }) },
    { label: "推起", pose: press({ lFlex: 90, rFlex: 90, lAbd: 16, rAbd: 16, lElbow: 12, rElbow: 12 }) },
    { label: "还原", pose: press({ lFlex: 12, rFlex: 12, lAbd: 50, rAbd: 50, lElbow: 78, rElbow: 78 }) },
  ],
  "db-floor-fly": [
    { label: "起始态", pose: press({ lFlex: 80, rFlex: 80, lAbd: 18, rAbd: 18, lElbow: 16, rElbow: 16 }) },
    { label: "向两侧打开", pose: press({ lFlex: 55, rFlex: 55, lAbd: 62, rAbd: 62, lElbow: 22, rElbow: 22 }) },
    { label: "胸口靠拢", pose: press({ lFlex: 88, rFlex: 88, lAbd: 12, rAbd: 12, lElbow: 14, rElbow: 14 }) },
    { label: "还原", pose: press({ lFlex: 70, rFlex: 70, lAbd: 28, rAbd: 28, lElbow: 16, rElbow: 16 }) },
  ],
  "db-pullover": [
    { label: "起始态", pose: press({ lFlex: 95, rFlex: 95, lAbd: 10, rAbd: 10, lElbow: 10, rElbow: 10 }) },
    { label: "手臂向头后落", pose: press({ lFlex: 140, rFlex: 140, lAbd: 12, rAbd: 12, lElbow: 12, rElbow: 12 }) },
    { label: "拉回胸前", pose: press({ lFlex: 70, rFlex: 70, lAbd: 12, rAbd: 12, lElbow: 14, rElbow: 14 }) },
    { label: "还原", pose: press({ lFlex: 100, rFlex: 100, lAbd: 10, rAbd: 10, lElbow: 10, rElbow: 10 }) },
  ],
  "bw-floor-skull": [
    { label: "起始态", pose: press({ lFlex: 88, rFlex: 88, lAbd: 8, rAbd: 8, lElbow: 30, rElbow: 30 }) },
    { label: "屈肘下落", pose: press({ lFlex: 86, rFlex: 86, lAbd: 8, rAbd: 8, lElbow: 110, rElbow: 110 }) },
    { label: "伸肘", pose: press({ lFlex: 90, rFlex: 90, lAbd: 8, rAbd: 8, lElbow: 16, rElbow: 16 }) },
    { label: "还原", pose: press({ lFlex: 88, rFlex: 88, lAbd: 8, rAbd: 8, lElbow: 50, rElbow: 50 }) },
  ],
  "bw-glute-bridge": [
    { label: "起始态", pose: press({ spine: 0, lHip: 78, rHip: 78, lKnee: 88, rKnee: 88, lFlex: 12, rFlex: 12, lElbow: 8, rElbow: 8, lAbd: 8, rAbd: 8 }) },
    { label: "髋放下", pose: press({ spine: -8, lHip: 58, rHip: 58, lKnee: 86, rKnee: 86, lFlex: 12, rFlex: 12, lElbow: 8, rElbow: 8 }) },
    { label: "臀部把髋推起", pose: press({ spine: -35, lHip: 28, rHip: 28, lKnee: 70, rKnee: 70, lFlex: 12, rFlex: 12, lElbow: 8, rElbow: 8 }) },
    { label: "放下", pose: press({ spine: -6, lHip: 70, rHip: 70, lKnee: 88, rKnee: 88, lFlex: 12, rFlex: 12, lElbow: 8, rElbow: 8 }) },
  ],
  "bw-plank": [
    { label: "起始态", pose: pose({ rootPitch: 88, rootY: 0.3, lFlex: 72, rFlex: 72, lAbd: 8, rAbd: 8, lElbow: 92, rElbow: 92, lHip: 2, rHip: 2, lKnee: 0, rKnee: 0, lAnkle: 150, rAnkle: 150 }) },
    { label: "吸气", pose: pose({ rootPitch: 88, rootY: 0.3, lFlex: 72, rFlex: 72, lAbd: 8, rAbd: 8, lElbow: 92, rElbow: 92, lHip: 2, rHip: 2, lKnee: 0, rKnee: 0, lAnkle: 150, rAnkle: 150, breath: 0.4 }) },
    { label: "稳住", pose: pose({ rootPitch: 88, rootY: 0.3, lFlex: 72, rFlex: 72, lAbd: 8, rAbd: 8, lElbow: 92, rElbow: 92, lHip: 2, rHip: 2, lKnee: 0, rKnee: 0, lAnkle: 150, rAnkle: 150, breath: -0.2 }) },
    { label: "呼气", pose: pose({ rootPitch: 88, rootY: 0.3, lFlex: 72, rFlex: 72, lAbd: 8, rAbd: 8, lElbow: 92, rElbow: 92, lHip: 2, rHip: 2, lKnee: 0, rKnee: 0, lAnkle: 150, rAnkle: 150, breath: 0.6 }) },
  ],
};

export const DIAGRAM_VIEW: Record<string, MotionView> = {
  "db-bent-row": "side",
  "db-rear-delt": "side",
};
