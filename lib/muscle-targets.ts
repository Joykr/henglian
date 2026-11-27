export type MuscleId =
  | "pec-major"
  | "delt-front"
  | "delt-mid"
  | "delt-rear"
  | "biceps"
  | "brachialis"
  | "triceps"
  | "forearm"
  | "abs"
  | "oblique"
  | "serratus"
  | "trap"
  | "lat"
  | "rhomboid"
  | "erector"
  | "glute-max"
  | "glute-med"
  | "quad"
  | "hip-flexor"
  | "hamstring"
  | "calf";

export type MuscleRole = "primary" | "assist" | "team";
export type MuscleView = "front" | "back";

export const MUSCLE_LABEL: Record<MuscleId, string> = {
  "pec-major": "胸大肌",
  "delt-front": "三角肌前束",
  "delt-mid": "三角肌中束",
  "delt-rear": "三角肌后束",
  biceps: "肱二头肌",
  brachialis: "肱肌",
  triceps: "肱三头肌",
  forearm: "前臂肌",
  abs: "腹直肌",
  oblique: "腹斜肌",
  serratus: "前锯肌",
  trap: "斜方肌",
  lat: "背阔肌",
  rhomboid: "菱形肌",
  erector: "竖脊肌",
  "glute-max": "臀大肌",
  "glute-med": "臀中肌",
  quad: "股四头肌",
  "hip-flexor": "髋屈肌",
  hamstring: "腘绳肌",
  calf: "小腿肌",
};

export interface MusclePanel {
  view: MuscleView;
  marks: Partial<Record<MuscleId, MuscleRole>>;
}

export interface MuscleTarget {
  panels: MusclePanel[];
  legend: string;
}

const front = (marks: MusclePanel["marks"]): MusclePanel => ({ view: "front", marks });
const back = (marks: MusclePanel["marks"]): MusclePanel => ({ view: "back", marks });

const TARGETS: Record<string, MuscleTarget> = {
  "bw-pushup-knee": { panels: [front({ "pec-major": "primary", "delt-front": "assist", triceps: "assist" })], legend: "跪姿仍由胸口把身体推离地面。" },
  "bw-pushup": { panels: [front({ "pec-major": "primary", "delt-front": "assist", triceps: "assist", abs: "assist" })], legend: "胸口为主，臂后侧协助伸肘。" },
  "bw-pushup-wide": { panels: [front({ "pec-major": "primary", "delt-front": "assist" })], legend: "宽距更偏向胸的两侧，不是把肩掰开。" },
  "bw-pushup-diamond": { panels: [front({ triceps: "primary", "pec-major": "assist" })], legend: "肘贴身时，臂后侧比胸口更为主。" },
  "bw-floor-skull": { panels: [back({ triceps: "primary" })], legend: "只看上臂后侧的短程伸肘。" },
  "bw-pike": { panels: [front({ "delt-front": "primary", triceps: "assist" })], legend: "体重更多压在肩前，不是腰椎。" },
  "bw-wall-slide": { panels: [front({ serratus: "primary" }), back({ trap: "assist" })], legend: "肩胛贴墙，前锯与斜方一起工作。" },
  "bw-superman": { panels: [back({ erector: "primary", "glute-max": "assist" })], legend: "后背和臀轻轻抬起，不是拉力。" },
  "bw-prone-y": { panels: [back({ trap: "primary", "delt-rear": "assist" })], legend: "手臂斜向上时，肩胛向下收。" },
  "bw-prone-t": { panels: [back({ "delt-rear": "primary", rhomboid: "assist" })], legend: "侧平抬臂，感觉在肩后和肩胛之间。" },
  "bw-prone-w": { panels: [back({ rhomboid: "primary", "delt-rear": "assist" })], legend: "夹肩胛，幅度可以很小。" },
  "bw-scap": { panels: [back({ rhomboid: "primary", trap: "assist" })], legend: "只动肩胛，负荷很低。" },
  "bw-towel-curl": { panels: [front({ biceps: "primary", forearm: "assist" })], legend: "屈肘在臂前侧。拉力很轻。" },
  "bw-squat": { panels: [front({ quad: "primary" }), back({ "glute-max": "primary", hamstring: "assist" })], legend: "大腿前侧和臀部一起站起。" },
  "bw-reverse-lunge": { panels: [front({ quad: "primary" }), back({ "glute-max": "primary" })], legend: "前腿承担，臀部协助伸髋。" },
  "bw-glute-bridge": { panels: [back({ "glute-max": "primary", hamstring: "assist" })], legend: "仰卧抬髋，主要是臀部，不是腰。" },
  "bw-single-bridge": { panels: [back({ "glute-max": "primary", "glute-med": "assist" })], legend: "支撑侧臀部更用力，骨盆保持水平。" },
  "bw-wall-sit": { panels: [front({ quad: "primary" })], legend: "靠墙静蹲时，大腿前侧持续受力。" },
  "bw-calf": { panels: [back({ calf: "primary" })], legend: "抬脚跟时小腿后侧收紧。" },
  "bw-clamshell": { panels: [back({ "glute-med": "primary" })], legend: "侧卧打开膝盖，感觉在髋外侧。" },
  "bw-dead-bug": { panels: [front({ abs: "primary" })], legend: "腹部把腰按在垫上，四肢只是慢慢移动。" },
  "bw-bird-dog": { panels: [back({ erector: "primary", "glute-max": "assist" }), front({ abs: "assist" })], legend: "后背和臀伸出，腹部负责不让腰塌。" },
  "bw-plank": { panels: [front({ abs: "primary", serratus: "assist" })], legend: "躯干稳住即可，不需要追灼烧。" },
  "bw-side-plank": { panels: [front({ oblique: "primary" }), back({ "glute-med": "assist" })], legend: "腰侧撑住身体，髋外侧协助。" },
  "bw-curl-up": { panels: [front({ abs: "primary" })], legend: "只把肩胛抬起，下背留在垫上。" },
  "bw-breathing": { panels: [front({ abs: "team" })], legend: "膈肌在胸腔里，图上只能看到腹部随呼吸起伏。不是用力收缩。" },
  "bw-march": { panels: [front({ "hip-flexor": "team", quad: "team", calf: "team", abs: "team" })], legend: "多块肌肉轮流承担体重。颜色相同，不表示某一块更重要。" },
  "db-floor-press": { panels: [front({ "pec-major": "primary", "delt-front": "assist", triceps: "assist" })], legend: "哑铃推起时胸口为主。" },
  "db-floor-fly": { panels: [front({ "pec-major": "primary", "delt-front": "assist" })], legend: "打开时拉长胸口，收回时胸口靠拢。" },
  "db-shoulder-press": { panels: [front({ "delt-front": "primary", "delt-mid": "primary", triceps: "assist" })], legend: "肩前和肩侧把哑铃推起。" },
  "db-lateral": { panels: [front({ "delt-mid": "primary", trap: "assist" })], legend: "向侧抬起时，肩外侧的中束最明显。" },
  "db-rear-delt": { panels: [back({ "delt-rear": "primary", rhomboid: "assist" })], legend: "俯身侧抬，看肩后，不是胸口。" },
  "db-overhead-ext": { panels: [back({ triceps: "primary" })], legend: "头顶伸肘，用力在上臂后侧。" },
  "db-curl": { panels: [front({ biceps: "primary", forearm: "assist" })], legend: "掌心向前屈肘，臂前侧收紧。" },
  "db-hammer": { panels: [front({ brachialis: "primary", forearm: "primary", biceps: "assist" })], legend: "对握时前臂和肱肌更多参与。" },
  "db-one-arm-row": { panels: [back({ lat: "primary", rhomboid: "assist" })], legend: "肘拉向髋侧，主要在背阔肌。肱二头肌在臂前侧协助屈肘，不画在背上。" },
  "db-bent-row": { panels: [back({ lat: "primary", rhomboid: "assist", "delt-rear": "assist" })], legend: "俯身划船看后背两侧，不是正胸。" },
  "db-pullover": { panels: [back({ lat: "primary" }), front({ "pec-major": "assist" })], legend: "从头后拉回时背阔肌为主，胸口只是协助。" },
  "db-goblet": { panels: [front({ quad: "primary", abs: "assist" }), back({ "glute-max": "primary" })], legend: "哑铃贴胸，大腿前侧和臀部站起。" },
  "db-rdl": { panels: [back({ hamstring: "primary", "glute-max": "assist", erector: "assist" })], legend: "髋向后折时拉长大腿后侧。下背只负责保持姿势。" },
  "db-lunge": { panels: [front({ quad: "primary" }), back({ "glute-max": "primary" })], legend: "前腿用力，臀部协助推回。" },
  "db-single-rdl": { panels: [back({ hamstring: "primary", "glute-max": "primary" })], legend: "单腿铰链，支撑腿后侧和臀部一起工作。" },
  "db-hip-thrust": { panels: [back({ "glute-max": "primary", hamstring: "assist" })], legend: "髋上放哑铃，推起的是臀部。" },
  "bw-inverted-row": { panels: [back({ lat: "primary", rhomboid: "assist", "delt-rear": "assist" }), front({ biceps: "assist" })], legend: "斜挂身体拉向横杆，主要看后背两侧；臂前侧只协助屈肘。" },
  "db-row-one": { panels: [back({ lat: "primary", rhomboid: "assist" })], legend: "单侧肘拉向髋部，看同侧背阔肌。" },
  "db-row-bent": { panels: [back({ lat: "primary", rhomboid: "assist", erector: "assist" })], legend: "双手共托一只哑铃，后背两侧一起收，下背只维持俯身角度。" },
  "db-fly-bent": { panels: [back({ "delt-rear": "primary", rhomboid: "assist" })], legend: "俯身划开哑铃看肩后和肩胛之间，不是正胸。" },
  "bw-seated-back-ext": { panels: [back({ erector: "primary", "glute-max": "assist" })], legend: "坐姿从髋部前折再坐直，用力在后背沿线。" },
  "bw-standing-arm-ext": { panels: [front({ biceps: "primary", forearm: "assist" })], legend: "屈肘角度顶住轻压，臂前侧持续稳住。" },
  "db-curl-stand": { panels: [front({ biceps: "primary", brachialis: "assist" })], legend: "交替屈肘举铃，臂前侧为主，肱肌协助。" },
};

export function getMuscleTarget(id: string): MuscleTarget | undefined {
  return TARGETS[id];
}

export function muscleTargetIds(): string[] {
  return Object.keys(TARGETS);
}

export function rolesIn(target: MuscleTarget, role: MuscleRole): MuscleId[] {
  const found = new Set<MuscleId>();
  for (const panel of target.panels) {
    for (const [id, value] of Object.entries(panel.marks)) {
      if (value === role) found.add(id as MuscleId);
    }
  }
  return [...found];
}
