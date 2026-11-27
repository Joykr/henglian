import { EXERCISES } from "@/lib/exercises";

export interface Attribution {
  author: string;
  sourceUrl: string;
  license: string;
  licenseUrl: string;
  changes: string;
}

export interface ExerciseMedia {
  exerciseId: string;
  englishName: string;
  kind: "licensed-still" | "licensed-pair" | "original-svg";
  still?: string;
  stillPhase?: "起始撑起" | "发力伸展" | "动作示意";
  start: string;
  effort: string;
  attribution?: Attribution;
}

const LICENSED: Record<string, Omit<ExerciseMedia, "exerciseId" | "start" | "effort">> = {
  "bw-pushup": {
    englishName: "Push-Up",
    kind: "licensed-still",
    still: "/exercises/bw-pushup/still.png",
    stillPhase: "起始撑起",
  },
  "bw-bird-dog": {
    englishName: "Bird Dog",
    kind: "licensed-still",
    still: "/exercises/bw-bird-dog/still.png",
    stillPhase: "发力伸展",
  },
  "db-hip-thrust": {
    englishName: "Dumbbell Hip Thrust",
    kind: "licensed-pair",
  },
  "db-lunge": {
    englishName: "Dumbbell Rear Lunge",
    kind: "licensed-pair",
  },
  "db-rdl": {
    englishName: "Dumbbell Romanian Deadlift",
    kind: "licensed-pair",
  },
  "bw-pushup-knee": {
    englishName: "Knee Push-Up",
    kind: "licensed-still",
    still: "/exercises/bw-pushup-knee/still.png",
    stillPhase: "动作示意",
  },
  "bw-pushup-wide": {
    englishName: "Wide Push-Up",
    kind: "licensed-still",
    still: "/exercises/bw-pushup-wide/still.png",
    stillPhase: "动作示意",
  },
  "bw-pushup-diamond": {
    englishName: "Diamond Push-Up",
    kind: "licensed-still",
    still: "/exercises/bw-pushup-diamond/still.png",
    stillPhase: "动作示意",
  },
  "bw-pike": {
    englishName: "Pike Push-Up",
    kind: "licensed-still",
    still: "/exercises/bw-pike/still.png",
    stillPhase: "动作示意",
  },
  "bw-reverse-lunge": {
    englishName: "Reverse Lunge",
    kind: "licensed-still",
    still: "/exercises/bw-reverse-lunge/still.png",
    stillPhase: "动作示意",
  },
  "bw-glute-bridge": {
    englishName: "Glute Bridge",
    kind: "licensed-still",
    still: "/exercises/bw-glute-bridge/still.png",
    stillPhase: "动作示意",
  },
  "bw-single-bridge": {
    englishName: "Single-Leg Glute Bridge",
    kind: "licensed-still",
    still: "/exercises/bw-single-bridge/still.png",
    stillPhase: "动作示意",
  },
  "bw-calf": {
    englishName: "Standing Calf Raise",
    kind: "licensed-still",
    still: "/exercises/bw-calf/still.png",
    stillPhase: "动作示意",
  },
  "bw-plank": {
    englishName: "Forearm Plank",
    kind: "licensed-still",
    still: "/exercises/bw-plank/still.png",
    stillPhase: "动作示意",
  },
  "bw-side-plank": {
    englishName: "Side Plank",
    kind: "licensed-still",
    still: "/exercises/bw-side-plank/still.png",
    stillPhase: "动作示意",
  },
  "db-floor-press": {
    englishName: "Dumbbell Floor Press",
    kind: "licensed-still",
    still: "/exercises/db-floor-press/still.png",
    stillPhase: "动作示意",
  },
  "db-shoulder-press": {
    englishName: "Dumbbell Shoulder Press",
    kind: "licensed-still",
    still: "/exercises/db-shoulder-press/still.png",
    stillPhase: "动作示意",
  },
  "db-overhead-ext": {
    englishName: "Dumbbell Overhead Triceps Extension",
    kind: "licensed-still",
    still: "/exercises/db-overhead-ext/still.png",
    stillPhase: "动作示意",
  },
  "db-hammer": {
    englishName: "Dumbbell Hammer Curl",
    kind: "licensed-still",
    still: "/exercises/db-hammer/still.png",
    stillPhase: "动作示意",
  },
  "db-pullover": {
    englishName: "Dumbbell Pullover",
    kind: "licensed-still",
    still: "/exercises/db-pullover/still.png",
    stillPhase: "动作示意",
  },
  "db-goblet": {
    englishName: "Goblet Squat",
    kind: "licensed-still",
    still: "/exercises/db-goblet/still.png",
    stillPhase: "动作示意",
  },
  "db-single-rdl": {
    englishName: "Single-Leg Dumbbell Romanian Deadlift",
    kind: "licensed-still",
    still: "/exercises/db-single-rdl/still.png",
    stillPhase: "动作示意",
  },
};

const ENGLISH: Record<string, string> = {
  "bw-pushup-knee": "Knee Push-Up",
  "bw-pushup-wide": "Wide Push-Up",
  "bw-pushup-diamond": "Diamond Push-Up",
  "bw-floor-skull": "Floor Triceps Extension",
  "bw-pike": "Pike Push-Up",
  "bw-wall-slide": "Wall Slide",
  "bw-superman": "Superman",
  "bw-prone-y": "Prone Y Raise",
  "bw-prone-t": "Prone T Raise",
  "bw-prone-w": "Prone W Raise",
  "bw-scap": "Scapular Retraction",
  "bw-towel-curl": "Towel Curl",
  "bw-squat": "Bodyweight Squat",
  "bw-reverse-lunge": "Reverse Lunge",
  "bw-glute-bridge": "Glute Bridge",
  "bw-single-bridge": "Single-Leg Glute Bridge",
  "bw-wall-sit": "Wall Sit",
  "bw-calf": "Standing Calf Raise",
  "bw-clamshell": "Clamshell",
  "bw-dead-bug": "Dead Bug",
  "bw-plank": "Forearm Plank",
  "bw-side-plank": "Side Plank",
  "bw-curl-up": "Curl-Up",
  "bw-breathing": "Diaphragmatic Breathing",
  "bw-march": "March in Place",
  "db-floor-press": "Dumbbell Floor Press",
  "db-floor-fly": "Dumbbell Floor Fly",
  "db-shoulder-press": "Dumbbell Shoulder Press",
  "db-lateral": "Dumbbell Lateral Raise",
  "db-rear-delt": "Dumbbell Rear Delt Fly",
  "db-overhead-ext": "Dumbbell Overhead Triceps Extension",
  "db-curl": "Dumbbell Biceps Curl",
  "db-hammer": "Dumbbell Hammer Curl",
  "db-one-arm-row": "One-Arm Dumbbell Row",
  "db-bent-row": "Bent-Over Dumbbell Row",
  "db-pullover": "Dumbbell Pullover",
  "db-goblet": "Goblet Squat",
  "db-single-rdl": "Single-Leg Dumbbell Romanian Deadlift",
  "bw-inverted-row": "Inverted Row",
  "db-row-one": "One-Arm Dumbbell Row, Standing",
  "db-row-bent": "Two-Hand Dumbbell Bent-Over Row",
  "db-fly-bent": "Bent-Over Dumbbell Reverse Fly",
  "bw-seated-back-ext": "Seated Back Extension",
  "bw-standing-arm-ext": "Standing Isometric Arm Curl",
  "db-curl-stand": "Standing Alternating Dumbbell Curl",
};

const WGER = "https://wger.de";

function attribution(author: string, exercisePath: string, changes: string): Attribution {
  return {
    author,
    sourceUrl: `${WGER}${exercisePath}`,
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    changes,
  };
}

const PAIR_META: Record<string, Attribution> = {
  "db-hip-thrust": attribution("AlucardEvil40", "/api/v2/exerciseinfo/1642/", "从 wger 单张左右对照图裁成两帧。已目视确认：左为髋放低的起始，右为髋抬高的发力。"),
  "db-lunge": attribution("AlucardEvil40", "/api/v2/exerciseinfo/1651/", "从 wger 单张左右对照图裁成两帧。已目视确认：左为站立起始，右为后腿弓步的发力低位。"),
  "db-rdl": attribution("AlucardEvil40", "/api/v2/exerciseinfo/1652/", "从 wger 单张左右对照图裁成两帧。已目视确认：右为站直起始，左为髋折到最低的发力位。"),
};

const STILL_META: Record<string, Attribution> = {
  "bw-pushup": attribution("Settebello", "/api/v2/exerciseinfo/1551/", "只保留这一张撑起位置的图，没有把它伪造成起止两帧。"),
  "bw-bird-dog": attribution("Settebello", "/api/v2/exerciseinfo/1572/", "只保留这一张对侧手脚伸直的发力图，没有把它伪造成起止两帧。"),
  "bw-pushup-knee": attribution("Settebello", "/api/v2/exerciseinfo/1551/", "近似匹配：wger 的 Push-Up 插画主图，不是跪姿专用图，仅作上肢支撑姿势参考。"),
  "bw-pushup-wide": attribution("Settebello", "/api/v2/exerciseinfo/1551/", "近似匹配：wger 的 Push-Up 插画主图，不是宽距专用图，仅作上肢支撑姿势参考。"),
  "bw-pushup-diamond": attribution("Settebello", "/api/v2/exerciseinfo/1551/", "近似匹配：wger 的 Push-Up 插画主图，不是钻石距专用图，仅作上肢支撑姿势参考。"),
  "bw-pike": attribution("Settebello", "/api/v2/exerciseinfo/1551/", "近似匹配：wger 的 Push-Up 插画主图，不是派克俯卧撑，仅作上肢支撑姿势参考。"),
  "bw-reverse-lunge": attribution("philip", "/api/v2/exerciseinfo/999/", "wger 反向弓步四格动作图，取主图；不是本项目绘制。"),
  "bw-glute-bridge": attribution("wger.de", "/api/v2/exerciseinfo/265/", "wger 臀桥对照主图，含 Inicio/Movimiento 字样，仅作姿势参考。"),
  "bw-single-bridge": attribution("wger.de", "/api/v2/exerciseinfo/265/", "近似匹配：wger 普通臀桥主图，不是单腿臀桥。"),
  "bw-calf": attribution("clafal", "/api/v2/exerciseinfo/622/", "wger 站姿提踵主图；图中持哑铃负重，与本项目徒手版不同。"),
  "bw-plank": attribution("utkb", "/api/v2/exerciseinfo/458/", "wger Plank 主图，取平板支撑姿势；不是本项目绘制。"),
  "bw-side-plank": attribution("utkb", "/api/v2/exerciseinfo/458/", "近似匹配：wger 标准平板支撑主图，不是侧平板。"),
  "db-floor-press": attribution("wger.de", "/api/v2/exerciseinfo/1084/", "wger 哑铃地板卧推主图，取单帧；不是本项目绘制。"),
  "db-shoulder-press": attribution("wger.de", "/api/v2/exerciseinfo/1968/", "近似匹配：wger 单臂哑铃肩推主图，不是双手站姿版。"),
  "db-overhead-ext": attribution("benjamin.yildiz@proton.me", "/api/v2/exerciseinfo/1519/", "wger 过顶臂屈伸 GIF 首帧，坐姿器械版；不是本项目绘制。"),
  "db-hammer": attribution("Mariano_O", "/api/v2/exerciseinfo/1567/", "近似匹配：wger 交替锤式弯举线稿，不是同步版。"),
  "db-pullover": attribution("wger.de", "/api/v2/exerciseinfo/161/", "近似匹配：wger 平板凳十字哑铃 Pull-over 两姿势主图。"),
  "db-goblet": attribution("philip", "/api/v2/exerciseinfo/203/", "wger 高脚杯深蹲两姿势主图，取单帧；不是本项目绘制。"),
  "db-single-rdl": attribution("AlucardEvil40", "/api/v2/exerciseinfo/1652/", "近似匹配：wger 双腿哑铃罗马尼亚硬拉主图，不是单腿版。"),
};

export function mediaFor(exerciseId: string): ExerciseMedia {
  const licensed = LICENSED[exerciseId];
  const englishName = licensed?.englishName ?? ENGLISH[exerciseId] ?? exerciseId;
  const start = `/exercises/${exerciseId}/start.svg`;
  const effort = `/exercises/${exerciseId}/effort.svg`;
  if (licensed?.kind === "licensed-pair") {
    return {
      exerciseId,
      englishName,
      kind: "licensed-pair",
      start: `/exercises/${exerciseId}/start.png`,
      effort: `/exercises/${exerciseId}/effort.png`,
      attribution: PAIR_META[exerciseId],
    };
  }
  if (licensed?.kind === "licensed-still") {
    return {
      exerciseId,
      englishName,
      kind: "licensed-still",
      still: licensed.still,
      stillPhase: licensed.stillPhase,
      start,
      effort,
      attribution: STILL_META[exerciseId],
    };
  }
  return { exerciseId, englishName, kind: "original-svg", start, effort };
}

export function allMedia(): ExerciseMedia[] {
  return EXERCISES.map((exercise) => mediaFor(exercise.id));
}

export function videoSearchUrls(englishName: string, chineseName: string): { bilibili: string; musclewiki: string } {
  const query = encodeURIComponent(`${englishName} ${chineseName}`);
  return {
    bilibili: `https://search.bilibili.com/all?keyword=${query}`,
    musclewiki: `https://musclewiki.com/exercises?search=${encodeURIComponent(englishName)}`,
  };
}

export function isAllowedDemoUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return false;
    const host = parsed.hostname;
    return host === "search.bilibili.com" || host === "musclewiki.com" || host === "www.musclewiki.com";
  } catch {
    return false;
  }
}
