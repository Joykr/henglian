import { writeFileSync } from "node:fs";
import path from "node:path";
import { CATEGORY_LABEL, EQUIPMENT_LABEL, EXPERIENCE_LABEL } from "../lib/copy";
import { getCoaching } from "../lib/coaching";
import { mediaFor } from "../lib/exercise-media";
import { buildPoseScene, keyPoseIndex } from "../lib/pose-drawing";
import { EXERCISES } from "../lib/exercises";

function firstClause(value: string, max = 12): string {
  const part = value.split(/[，。；,;]/)[0].trim().replace(/[。；;，,]$/, "");
  return part.length > max ? `${part.slice(0, max)}…` : part;
}

function title(exerciseName: string, start: string, phaseLabel: string): string {
  const lead = firstClause(start, 14);
  return lead && lead.length >= 4 ? lead : `${exerciseName} · ${phaseLabel}`;
}

const out: string[] = [];
out.push("# 衡练动作讲解图 · 真人底图生成清单");
out.push("");
out.push("> 这份清单给你准备真人动作底图用。你生成好图片后发我，我再把肌肉高亮、编号气泡、姿势线和底部提示接回项目。");
out.push("");
out.push("## 一、统一出图要求");
out.push("");
out.push("- 画面：成年人、真实健身动作、全身穿运动服，浅灰或米色简洁背景，垫子清晰；不要医院/解剖室背景。");
out.push("- 角度：优先侧面或 3/4 侧，头、手、髋、膝、脚尽量都在画面里；不要被裁掉手或脚。");
out.push("- 姿势：按下面每项的「参考姿势」做；宁可幅度小一点，也不要塌腰、耸肩或把髋撅得过高。");
out.push("- 空间：人物上下左右留出空白，方便后期加标题、编号气泡和提示条。");
out.push("- 不要任何文字、数字、箭头、水印、Logo；解剖结构自然，手指和手脚不要畸形。");
out.push("- 建议尺寸：1024×1024 或 1536×1024；文件名用动作 ID，例如 `bw-pushup.png`。");
out.push("");
out.push("## 二、标注层固定结构（我这边接）");
out.push("");
out.push("1. 顶部浅绿标题横幅：主标题 + 动作名/阶段。");
out.push("2. 人物肌群高亮：主发力用深绿，协同/稳定用橙黄，半透明覆盖。");
out.push("3. 姿势参考虚线：沿耳—肩—髋—膝或动作轨迹画虚线。");
out.push("4. 四个编号气泡：双手略宽于肩、胸大肌发力、髋部再低一点、耳肩髋膝一线这类短句。");
out.push("5. 底部提示条：专业提示 + 出现疼痛时的停止信号。");
out.push("");
out.push("已有样张：`public/exercises/ai/knee-pushup-base.png`。这张髋部偏高，重新生成跪姿俯卧撑时请重点保证「耳—肩—髋—膝」接近一条斜线。");
out.push("");
out.push("## 三、动作清单");
out.push("");

for (const [index, exercise] of EXERCISES.entries()) {
  const coaching = getCoaching(exercise.id);
  const scene = buildPoseScene(exercise.id, keyPoseIndex(exercise.id), { still: true, name: exercise.name });
  const phaseLabel = scene?.phaseLabel ?? "动作";
  const start = coaching?.start ?? exercise.howTo;
  const muscles = coaching?.muscles ?? "目标肌群";
  const synergists = coaching?.synergists ?? "稳定肌群参与";
  const breathing = coaching?.breathing ?? "保持自然呼吸";
  const callouts = [
    firstClause(start, 12),
    `${firstClause(muscles, 7)}发力`,
    firstClause(synergists, 12),
    firstClause(breathing, 12),
  ];
  const noticeParts = [coaching?.swap, coaching?.stop, exercise.caution]
    .filter(Boolean)
    .map((value) => value!.trim().replace(/[。；;，,]$/, ""))
    .filter((value, i, arr) => arr.indexOf(value) === i);
  const englishName = mediaFor(exercise.id).englishName || exercise.name;

  out.push(`### ${index + 1}. ${exercise.name}（${exercise.id}）`);
  out.push("");
  out.push(`- 分类 / 器械 / 经验：${CATEGORY_LABEL[exercise.category]} / ${EQUIPMENT_LABEL[exercise.equipment]} / ${EXPERIENCE_LABEL[exercise.level]}`);
  out.push(`- 参考姿势：${phaseLabel}位。${exercise.howTo}`);
  out.push(`- 建议标题：${title(exercise.name, start, phaseLabel)}`);
  out.push(`- 主发力：${muscles}；协同：${synergists}`);
  out.push(`- 四个标注点：${callouts.map((item, i) => `${i + 1}. ${item}`).join("；")}`);
  out.push(`- 专业提示：${coaching?.feel ?? exercise.cues[0] ?? "按自己的节奏完成动作。"}`);
  out.push(`- 注意事项：${noticeParts.join("；") || "动作不舒服就停下。"}`);
  out.push(`- 常见错误：${exercise.mistakes.join("；") || "避免塌腰和借力。"}`);
  out.push(`- 生成提示词（可直接复制）：photorealistic fitness reference photo, adult doing ${englishName} at ${phaseLabel} position, strict side view, full body visible, natural anatomy, plain light gray studio background, yoga mat, soft daylight, no text, no watermark, clean empty space for annotations`);
  out.push("");
}

out.push("## 四、回传后我需要的信息");
out.push("");
out.push("- 每张图片对应的动作 ID（文件名即可）。");
out.push("- 如果有特别想突出的肌肉或注意点，直接在文件名或消息里标注，我会按你的标注调整气泡文案。");
out.push("");

const target = path.resolve(process.cwd(), "动作讲解图生成清单.md");
writeFileSync(target, out.join("\n"), "utf8");
console.log(target);
