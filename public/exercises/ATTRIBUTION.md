# 动作示范资源说明

核对日期：2026-11-24。

## 没有采用的来源

- `yuhonas/free-exercise-db` 的 JSON 结构采用 Unlicense，但维护者在 GitHub issue #2 说明不知道配图是否免版税。issue #13 仍在讨论这些图可能来自 ExRx 等未授权来源。许可不清，本项目不下载、不内置这些图片。
- `everkinetic/data` 的数据声明为 CC BY-SA 4.0，作者也确认可以在署名和相同方式共享的前提下使用。仓库里没有图片文件，图片地址 `img.everkinetic.com` 在本环境无法解析。没有改 Referer、没有绕过访问控制，因此没有取到文件。
- wger 的图片按条目授权。只有动作英文名、器械和姿势都对得上，并且作者、许可、原图地址都齐全时才下载。单帧图不会被说成起止两帧。

## 已本地保存的许可图

许可均为 CC BY-SA 4.0：https://creativecommons.org/licenses/by-sa/4.0/

| 动作 | 作者 | 原记录 | 处理 |
| --- | --- | --- | --- |
| 标准俯卧撑 | Settebello | https://wger.de/api/v2/exerciseinfo/1551/ | 单帧，撑起位置。未做成循环。 |
| 鸟狗式 | Settebello | https://wger.de/api/v2/exerciseinfo/1572/ | 单帧，手脚伸直的发力位置。未做成循环。 |
| 哑铃臀桥 | AlucardEvil40 | https://wger.de/api/v2/exerciseinfo/1642/ | 原图左起始、右发力，已目视后裁成两张。 |
| 哑铃反向弓步 | AlucardEvil40 | https://wger.de/api/v2/exerciseinfo/1651/ | 原图左站立、右弓步，已目视后裁成两张。 |
| 哑铃罗马尼亚硬拉 | AlucardEvil40 | https://wger.de/api/v2/exerciseinfo/1652/ | 原图右站直、左髋折最低，已目视后裁成两张。 |
| 跪姿俯卧撑 | Settebello | https://wger.de/api/v2/exerciseinfo/1551/ | 近似匹配：普通俯卧撑插画，非跪姿专用。 |
| 宽距俯卧撑 | Settebello | https://wger.de/api/v2/exerciseinfo/1551/ | 近似匹配：普通俯卧撑插画，非宽距专用。 |
| 钻石俯卧撑 | Settebello | https://wger.de/api/v2/exerciseinfo/1551/ | 近似匹配：普通俯卧撑插画，非钻石距专用。 |
| 派克俯卧撑 | Settebello | https://wger.de/api/v2/exerciseinfo/1551/ | 近似匹配：普通俯卧撑插画，非派克俯卧撑。 |
| 反向弓步 | philip | https://wger.de/api/v2/exerciseinfo/999/ | 四格动作主图，不是本项目绘制。 |
| 臀桥 | wger.de | https://wger.de/api/v2/exerciseinfo/265/ | 单帧对照图，图上有 Inicio/Movimiento 字样。 |
| 单腿臀桥 | wger.de | https://wger.de/api/v2/exerciseinfo/265/ | 近似匹配：普通臀桥，不是单腿版。 |
| 站姿提踵 | clafal | https://wger.de/api/v2/exerciseinfo/622/ | 主图持哑铃负重，与本项目徒手版不同。 |
| 平板支撑 | utkb | https://wger.de/api/v2/exerciseinfo/458/ | Plank 主图，不是本项目绘制。 |
| 侧平板支撑 | utkb | https://wger.de/api/v2/exerciseinfo/458/ | 近似匹配：标准平板支撑，不是侧平板。 |
| 哑铃地板卧推 | wger.de | https://wger.de/api/v2/exerciseinfo/1084/ | 单帧主图，不是本项目绘制。 |
| 哑铃肩推 | wger.de | https://wger.de/api/v2/exerciseinfo/1968/ | 近似匹配：单臂肩推，不是双手站姿版。 |
| 哑铃过顶臂屈伸 | benjamin.yildiz@proton.me | https://wger.de/api/v2/exerciseinfo/1519/ | GIF 首帧，坐姿器械版。 |
| 锤式弯举 | Mariano_O | https://wger.de/api/v2/exerciseinfo/1567/ | 近似匹配：交替锤式弯举。 |
| 哑铃 Pull-over | wger.de | https://wger.de/api/v2/exerciseinfo/161/ | 近似匹配：平板凳十字哑铃 Pull-over。 |
| 高脚杯深蹲 | philip | https://wger.de/api/v2/exerciseinfo/203/ | 两姿势主图，取单帧。 |
| 单腿哑铃罗马尼亚硬拉 | AlucardEvil40 | https://wger.de/api/v2/exerciseinfo/1652/ | 近似匹配：双腿罗马尼亚硬拉，不是单腿版。 |

裁切或转码后的图片仍以 CC BY-SA 4.0 提供。共 22 个动作采用 wger 授权图，其余动作使用本项目绘制的线稿，标注「示意图 · 非真人」，每个动作的起止姿势不同。

## 肌肉位置底图

`public/muscles/front.jpg` 与 `public/muscles/back.jpg` 来自一张为本项目制作的原创插画，由 AI 辅助绘制后在本地裁成正面和背面。它不是医学教材，也不是诊断图，纤维细节可能不准。高亮和中文名称按常规解剖位置叠加上去，只区分主发力、辅助或协同，不表示激活百分比。用户另附的参考海报没有放进应用。
