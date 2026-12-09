#!/usr/bin/env python3
"""生成曜石黑主题的金色线稿 SVG 图标（部位 / 场景 / 头像 / 吉祥物）。

纯文本输出，无第三方依赖；图标尺寸与原 PNG 保持一致（320×320 viewBox）。
修改后重新运行本脚本即可同步刷新 public/design-icons/obsidian/ 下的资源。
"""
from pathlib import Path

OUT = Path(__file__).resolve().parents[1] / "public" / "design-icons" / "obsidian"
OUT.mkdir(parents=True, exist_ok=True)

DEFS = """  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#212329"/>
      <stop offset="100%" stop-color="#111214"/>
    </linearGradient>
    <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#f2dfaf"/>
      <stop offset="52%" stop-color="#c9a96a"/>
      <stop offset="100%" stop-color="#9d7b45"/>
    </linearGradient>
  </defs>"""

STROKE = 'fill="none" stroke="url(#gold)" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"'
THIN = 'fill="none" stroke="url(#gold)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" opacity="0.75"'


def icon(body: str, *, frame: bool = True) -> str:
    """部位/场景图标：深曜石圆角方底 + 香槟金细描边 + 金色线稿。"""
    border = (
        '<rect x="8" y="8" width="304" height="304" rx="64" fill="url(#bg)" '
        'stroke="url(#gold)" stroke-width="3"/>'
        if frame else ""
    )
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320" width="320" height="320" fill="none">
{DEFS}
  {border}
  <g transform="translate(16 16) scale(2.88)" {STROKE}>
{body}
  </g>
</svg>
"""


# 线稿坐标统一在 100×100 内绘制，由 icon() 放大到 288×288 居中（16px 边距）。
ICONS: dict[str, str] = {
    # 胸：左右胸大肌轮廓 + 中线 + 肌纤维
    "chest": """    <path d="M50 38C46 31 35 30 30 36c-6 7-4 18 3 23 6 4 14 1 16-6"/>
    <path d="M50 38c4-7 15-8 20-2 6 7 4 18-3 23-6 4-14 1-16-6"/>
    <path d="M50 38v20M32 46c5 1 10 4 13 8M68 46c-5 1-10 4-13 8"/>
    <path d="M36 59l2 9M64 59l-2 9" opacity="0.65"/>""",
    # 背：脊柱中线 + 两侧背阔肌放射线
    "back": """    <path d="M50 28v44"/>
    <path d="M50 32C42 31 34 35 30 43c-3 7 2 15 13 21M50 32c8-1 16 3 20 11 3 7-2 15-13 21"/>
    <path d="M39 40c4 5 6 11 7 17M61 40c-4 5-6 11-7 17"/>
    <path d="M36 34l-7-5M64 34l7-5" opacity="0.7"/>
    <path d="M42 70c5 3 11 3 16 0"/>""",
    # 肩：两侧三角肌 + 身体轮廓
    "shoulders": """    <path d="M41 39c-9-2-17 4-16 13 1 7 9 11 15 7 4-3 5-12 1-20Z"/>
    <path d="M59 39c9-2 17 4 16 13-1 7-9 11-15 7-4-3-5-12-1-20Z"/>
    <path d="M41 40c4-4 14-4 18 0M42 40v28M58 40v28"/>
    <path d="M28 50c4 0 7 2 9 5M72 50c-4 0-7 2-9 5" opacity="0.7"/>""",
    # 臀：左右臀部轮廓 + 中线
    "glutes": """    <path d="M50 33c-8-2-17 3-19 12-3 11 3 21 12 22 5 1 7-3 7-8"/>
    <path d="M50 33c8-2 17 3 19 12 3 11-3 21-12 22-5 1-7-3-7-8"/>
    <path d="M50 33v24M37 48c4-2 8-2 11 0M63 48c-4-2-8-2-11 0"/>
    <path d="M38 60c3 3 6 5 9 6M62 60c-3 3-6 5-9 6" opacity="0.7"/>""",
    # 腿：人体示意 + 股四头肌线
    "legs": """    <circle cx="50" cy="24" r="5"/>
    <path d="M50 29v22M50 35 37 43M50 35l13 8"/>
    <path d="M50 51 39 69l3 9M50 51l11 18-3 9"/>
    <path d="M39 47c-3 5-3 11 0 16M61 47c3 5 3 11 0 16" opacity="0.8"/>
    <path d="M44 55c2 5 3 11 3 16M56 55c-2 5-3 11-3 16" opacity="0.65"/>""",
    # 手臂：屈臂展示肱二头肌
    "arms": """    <path d="M32 29c-4 6-3 15 3 20l14 11c6 5 12 1 12-6l-4-13"/>
    <path d="M57 41c8-1 14 4 14 12 0 9-8 16-18 17"/>
    <path d="M32 29c6-5 15-4 20 1l5 11"/>
    <path d="M39 40c6 2 11 6 13 12M45 34c5 1 9 4 11 8" opacity="0.75"/>
    <path d="M53 70c-4 1-8 1-12 0" opacity="0.65"/>""",
    # 核心：六块腹肌 + 中线
    "core": """    <rect x="34" y="29" width="14" height="13" rx="3"/>
    <rect x="52" y="29" width="14" height="13" rx="3"/>
    <rect x="34" y="45" width="14" height="13" rx="3"/>
    <rect x="52" y="45" width="14" height="13" rx="3"/>
    <rect x="36" y="61" width="12" height="12" rx="3"/>
    <rect x="52" y="61" width="12" height="12" rx="3"/>
    <path d="M50 29v44" opacity="0.65"/>""",
    # 全身燃脂：奔跑的小人 + 速度线
    "conditioning": """    <circle cx="58" cy="26" r="6"/>
    <path d="M56 33 45 47l13 10-6 15"/>
    <path d="M53 40 67 44M45 47 32 42"/>
    <path d="M58 57l14 5M52 72 43 79"/>
    <path d="M20 36h11M17 46h13M20 56h11" opacity="0.7"/>""",
    # 锻炼：斜置哑铃
    "sport": """    <g transform="rotate(-28 50 50)">
      <path d="M30 50h40"/>
      <rect x="21" y="40" width="9" height="20" rx="2.5"/>
      <rect x="70" y="40" width="9" height="20" rx="2.5"/>
      <rect x="30" y="44" width="6" height="12" rx="1.5"/>
      <rect x="64" y="44" width="6" height="12" rx="1.5"/>
      <path d="M24 45v10M76 45v10" opacity="0.7"/>
    </g>""",
    # 休息：弯月 + 星芒 + z
    "rest": """    <path d="M65 27a25 25 0 1 0 8 39 21 21 0 0 1-8-39Z"/>
    <path d="M28 34l3 5 5 2-5 2-3 5-3-5-5-2 5-2 3-5Z" opacity="0.85"/>
    <path d="M64 64h9l-9 9h9" opacity="0.9"/>""",
    # 居家：屋檐 + 门 + 小窗
    "home": """    <path d="M18 49 50 24l32 25"/>
    <path d="M26 46v29h48V46"/>
    <path d="M43 75V57h14v18"/>
    <path d="M30 53h8v8h-8z" opacity="0.8"/>
    <path d="M18 75h64" opacity="0.7"/>""",
    # 出差：拉杆箱 + 提手 + 滚轮
    "travel": """    <rect x="27" y="35" width="46" height="38" rx="6"/>
    <path d="M40 35V26h20v9M40 30h20"/>
    <path d="M27 50h46M50 35v38" opacity="0.8"/>
    <circle cx="37" cy="78" r="3"/>
    <circle cx="63" cy="78" r="3"/>""",
    # 预留场景：星光，风格与其余图标一致
    "future": """    <path d="M50 20 55 43 78 50 55 57 50 80 45 57 22 50 45 43Z"/>
    <circle cx="50" cy="50" r="5" fill="url(#gold)" stroke="none"/>""",
}


# 月历「未记」：虚线圆环 + 问号
UNLOGGED = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" width="160" height="160" fill="none">
  <defs>
    <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#f2dfaf"/>
      <stop offset="52%" stop-color="#c9a96a"/>
      <stop offset="100%" stop-color="#9d7b45"/>
    </linearGradient>
  </defs>
  <circle cx="80" cy="80" r="58" fill="#17181c" fill-opacity="0.9" stroke="url(#gold)" stroke-width="3" stroke-dasharray="8 9"/>
  <g fill="none" stroke="url(#gold)" stroke-width="7" stroke-linecap="round" stroke-linejoin="round">
    <path d="M66 62c1-12 27-12 28 1 0 10-14 11-14 25"/>
  </g>
  <circle cx="80" cy="108" r="5" fill="url(#gold)"/>
</svg>
"""

# 主题卡头像：曜石黑多面体（黑色钻石 + 金色切割线）
AVATAR = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120" fill="none">
  <defs>
    <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#f2dfaf"/>
      <stop offset="55%" stop-color="#c9a96a"/>
      <stop offset="100%" stop-color="#8e6c3c"/>
    </linearGradient>
  </defs>
  <path d="M60 12 88 42 76 100 60 110 44 100 32 42Z" fill="#0d0e11" stroke="url(#gold)" stroke-width="3" stroke-linejoin="round"/>
  <path d="M60 12v98M32 42l28 15 28-15M44 100l16-43 16 43" stroke="url(#gold)" stroke-width="2.2" stroke-linejoin="round" opacity="0.9"/>
  <path d="M47 30 60 57 73 30" stroke="url(#gold)" stroke-width="1.6" opacity="0.55"/>
</svg>
"""


def mascot(cheer: bool) -> str:
    """助手吉祥物：黑金几何小人，与曜石黑图标语言一致。"""
    arms = (
        """      <path d="M32 60 16 42l-5 4 17 22M88 60l16-18 5 4-17 22"/>
      <path d="M12 36l4-8 4 8 8 4-8 4-4 8-4-8-8-4 8-4ZM108 36l4-8 4 8 8 4-8 4-4 8-4-8-8-4 8-4Z" opacity="0.75"/>"""
        if cheer else
        """      <path d="M32 60 20 72M88 60l12 12"/>"""
    )
    eyes = (
        """      <path d="M48 44c2-3 6-3 8 0M64 44c2-3 6-3 8 0"/>"""
        if cheer else
        """      <path d="M49 44h5M66 44h5"/>"""
    )
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120" fill="none">
  <defs>
    <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#f2dfaf"/>
      <stop offset="55%" stop-color="#c9a96a"/>
      <stop offset="100%" stop-color="#8e6c3c"/>
    </linearGradient>
  </defs>
  <ellipse cx="60" cy="113" rx="26" ry="4" fill="#c9a96a" opacity="0.14"/>
  <path d="M60 12 88 27v36L60 78 32 63V27Z" fill="#17181c" stroke="url(#gold)" stroke-width="3" stroke-linejoin="round"/>
  <path d="M60 12v66M32 27l28 16 28-16" stroke="url(#gold)" stroke-width="2" opacity="0.6"/>
  {eyes}
  <path d="M55 52c3 3 7 3 10 0" stroke="url(#gold)" stroke-width="2.4" stroke-linecap="round"/>
  <path d="M45 76 30 100h18l12-24 12 24h18L75 76" fill="#17181c" stroke="url(#gold)" stroke-width="3" stroke-linejoin="round"/>
{arms}
</svg>
"""


for name, body in ICONS.items():
    (OUT / f"{name}.svg").write_text(icon(body), encoding="utf-8")
(OUT / "unlogged.svg").write_text(UNLOGGED, encoding="utf-8")
(OUT / "avatar.svg").write_text(AVATAR, encoding="utf-8")
(OUT / "mascot-idle.svg").write_text(mascot(False), encoding="utf-8")
(OUT / "mascot-cheer.svg").write_text(mascot(True), encoding="utf-8")
print(f"已生成 {len(ICONS) + 4} 个曜石黑图标 → {OUT}")
