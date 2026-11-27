import type { Category, DayType, Equipment, Experience, Frequency, Goal, Mode } from "@/lib/types";

export const DISCLAIMER =
  "这些安排面向一般健康成年人，用来做日常力量练习，不是医疗、康复或营养处方。有伤病、孕期、产后或慢性疾病时，请按专业人员的建议调整。练习中出现尖锐疼痛、头晕、胸痛或麻木，应立即停止。";

export const STORAGE_NOTICE =
  "训练记录保存在这台设备当前的浏览器或桌面应用里，衡练没有账号，也不会上传。不能保证数据永久不丢失：清除站点数据、卸载应用、系统故障或磁盘损坏仍可能让记录消失。请定期导出 JSON。应用会额外留一份自动恢复副本，主记录损坏时会尝试用它还原。";

export const BODYWEIGHT_BACK_LIMIT =
  "徒手只能练习肩胛控制和背部耐力，很难给背部足够的拉力负荷，增肌作用有限。有些资料会写门框划船或毛巾引体，它们依赖真正可靠、试拉过的固定点；门框、毛巾和家具边缘都容易滑脱。本应用不把这些动作放进默认的无器械计划，也不把它们当成徒手安全替代。";

export const NO_SPOT_REDUCTION =
  "脂肪是全身一起减少的。练腹肌不会只瘦肚子，练腿也不会只瘦腿。训练的作用是保留肌肉、维持力量，并让你每周有稳定的活动量。";

export const PROGRESS_RULE =
  "同一动作如果连续两次都按目标完成，而且最后两次仍然整齐，再考虑加一点。居家可增加约 0.5–2 公斤，或每次多 1–2 次；出差可多 1–2 次，或把放下的过程放慢。一次只调整一项。";

export const MODE_LABEL: Record<Mode, string> = {
  travel: "出差版",
  home: "居家版",
};

export const MODE_DETAIL: Record<Mode, string> = {
  travel: "无器械。适合客房和瑜伽垫，背部只做肩胛控制，并明确说明徒手拉力的限制。",
  home: "有哑铃。建议里包含哑铃动作，训练时可以填写单只哑铃的重量。",
};

export const GOAL_LABEL: Record<Goal, string> = {
  muscle: "增肌",
  shape: "塑形",
  cut: "减脂",
};

export const GOAL_SUMMARY: Record<Goal, string> = {
  muscle:
    "建议从 4 组、每组 8–12 次、组间约 90 秒开始。这是可调整的参考，不是每个人都必须照做的处方。刚开始或睡眠不足时，可以先把组数改少。增肌还需要足够的食物和睡眠。",
  shape:
    "建议 3–4 组、每组 12–15 次、组间约 60 秒。组数可以按当天状态在 3 和 4 之间改。线条来自全身肌肉和脂肪的变化，把某个部位练酸，不会让那里的脂肪单独消失。",
  cut:
    "建议 4 组、每组 15–20 次、组间 30–45 秒，并在力量课后追加约 8–10 分钟低冲击活动。燃脂段可以删除或改成走路。脂肪是全身一起减少的，不会只减肚子或大腿。",
};

export const EXPERIENCE_LABEL: Record<Experience, string> = {
  new: "刚开始",
  some: "有一些经验",
  regular: "规律训练",
};

export const EXPERIENCE_DETAIL: Record<Experience, string> = {
  new: "动作选择更简单。组数仍按目标给出建议，觉得太多就在开始前改少。",
  some: "使用目标对应的建议组数，并可以随时改。",
  regular: "可以按建议组数执行。连续两次都轻松完成，再只加一项。",
};

export const FREQUENCY_LABEL: Record<Frequency, string> = {
  3: "每周 3 天",
  4: "每周 4 天",
  5: "每周 5 天",
};

export const FREQUENCY_DETAIL: Record<Frequency, string> = {
  3: "每周练满 3 天后，其余日子建议恢复。顺序按上次真实训练接续：推、拉、腿，不会因为切换出差或居家而从头开始。",
  4: "每周 4 天会在推、拉、腿之后继续下一轮。达到 4 天就建议恢复。",
  5: "每周 5 天对睡眠要求更高。若关节酸痛超过一天，把目标改回 3 或 4 天。",
};

export const DAY_LABEL: Record<DayType, string> = {
  push: "推",
  pull: "拉",
  legs: "腿与核心",
  core: "核心与髋",
  recovery: "恢复活动",
  custom: "自定义",
};

export const CATEGORY_LABEL: Record<Category, string> = {
  chest: "胸",
  back: "背",
  shoulders: "肩",
  arms: "手臂",
  legs: "腿臀",
  core: "核心",
};

export const EQUIPMENT_LABEL: Record<Equipment, string> = {
  bodyweight: "徒手",
  dumbbell: "哑铃",
};

export const CATEGORY_ORDER: Category[] = ["chest", "back", "shoulders", "arms", "legs", "core"];
