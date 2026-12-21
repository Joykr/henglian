import type { Skin } from "@/lib/types";

export interface SkinOption {
  id: Skin;
  label: string;
  subtitle: string;
  /** 切换卡片上的头像预览。 */
  avatar: string;
  /** 主色（标题、主按钮、底部选中圆底）。 */
  ink: string;
  /** 强调色（高亮图标、进度、强调字）。 */
  accent: string;
  /** 大面积浅底（页面底色、胶囊、选中卡片底色）。 */
  soft: string;
}

/**
 * 三套外观：绿豆芽沿用当前深墨绿 + 鼠尾草绿；
 * 粉小猪：按设计稿色板，奶霜底 #FDF8F8 + 莓果粉 #E87A90 + 可可棕 #5C3D46；
 * 卡片纯白，次级底 #F9EEF0，选中态 #FCE4E8，描边 #F2DCE0。
 * 曜石黑：曜石黑底 #101114 + 香槟金 #C9A96A + 钛金灰，金色细线图标。
 */
export const SKINS: Record<Skin, SkinOption> = {
  sprout: {
    id: "sprout",
    label: "绿豆芽",
    subtitle: "深墨绿 · 鼠尾草绿",
    avatar: "/design-icons/sport.png",
    ink: "#2d3a33",
    accent: "#7ec195",
    soft: "#e3f2e8",
  },
  piggy: {
    id: "piggy",
    label: "粉小猪",
    subtitle: "燕麦白 · 炭褐 · 雾玫瑰",
    avatar: "/design-icons/piggy/mascot-cheer.png",
    ink: "#3b3032",
    accent: "#c4878f",
    soft: "#f4f1ee",
  },
  obsidian: {
    id: "obsidian",
    label: "曜石黑",
    subtitle: "曜石黑 · 香槟金",
    avatar: "/design-icons/obsidian/avatar-1.png",
    ink: "#14161b",
    accent: "#dfc07d",
    soft: "#9a968e",
  },
};

export const SKIN_ORDER: Skin[] = ["sprout", "piggy", "obsidian"];

const OBSIDIAN_PNG_ICONS = new Set([
  "chest", "back", "shoulders", "glutes",
  "legs", "arms", "core", "conditioning",
  "home", "travel",
]);

/** 部位/场景图标按主题切换资源目录。 */
export function iconPath(name: string, skin: Skin): string {
  if (skin === "obsidian") {
    return OBSIDIAN_PNG_ICONS.has(name)
      ? `/design-icons/obsidian/${name}.png`
      : `/design-icons/obsidian/${name}.svg`;
  }
  return skin === "piggy" ? `/design-icons/piggy/${name}.png` : `/design-icons/${name}.png`;
}

/** 月历「未记」占位：每套主题各一枚虚线问号图标。 */
export function unloggedIcon(skin: Skin): string {
  if (skin === "obsidian") return "/design-icons/obsidian/unlogged.svg";
  return skin === "piggy" ? "/design-icons/unlogged-piggy.png" : "/design-icons/unlogged-sprout.png";
}

export function isSkin(value: unknown): value is Skin {
  return value === "sprout" || value === "piggy" || value === "obsidian";
}
