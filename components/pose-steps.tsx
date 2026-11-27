"use client";

import { useState } from "react";
import { isAllowedDemoUrl, mediaFor, videoSearchUrls } from "@/lib/exercise-media";
import { buildPoseScene, keyPoseIndex } from "@/lib/pose-drawing";

export function PoseSteps({ exerciseId, name }: { exerciseId: string; name: string }) {
  const media = mediaFor(exerciseId);
  const scene = buildPoseScene(exerciseId, keyPoseIndex(exerciseId), { still: true, name });
  const [imageFailed, setImageFailed] = useState(false);
  const urls = videoSearchUrls(media.englishName, name);
  const useSvg = imageFailed || media.kind === "original-svg";
  const still = useSvg ? `/exercises/${exerciseId}/start.svg` : media.kind === "licensed-pair" ? media.start : media.still || media.start;

  async function openDemo(url: string) {
    if (!isAllowedDemoUrl(url)) return;
    const bridge = (window as Window & { henglian?: { openExternal?: (value: string) => Promise<boolean> } }).henglian;
    if (bridge?.openExternal) {
      await bridge.openExternal(url);
      return;
    }
    window.open(url, "_blank", "noopener,noreferrer");
  }

  if (!scene) return null;

  return (
    <figure className="mt-3" data-exercise-demo={exerciseId}>
      <div
        data-pose-still={exerciseId}
        data-pose-signature={scene.signature}
        className="rounded-2xl bg-[#f6f3ee] p-3 ring-1 ring-foreground/10"
      >
        <svg viewBox="0 0 640 512" className="h-auto w-full" role="img" aria-label={`${name}讲解图。${scene.cue}`}>
          <rect width="640" height="512" fill="#f4f1eb" />
          {/* 顶部标题横幅 */}
          <rect x="0" y="0" width="640" height="76" fill="#e3f0e7" />
          <text x="24" y="38" fill="#174d3a" fontSize="27" fontWeight="700">{scene.title}</text>
          <text x="24" y="64" fill="#3f7a63" fontSize="15">{scene.subtitle}</text>

          <g>
            <rect data-floor="true" x={scene.floor.x} y={scene.floor.y} width={scene.floor.width} height={scene.floor.height} rx="6" fill="#dfe9e2" stroke="#b9cbbf" strokeWidth="2" />
            <line x1={scene.floor.x} y1={scene.floor.y} x2={scene.floor.x + scene.floor.width} y2={scene.floor.y} stroke="#6f9b84" strokeWidth="3" />
            {scene.ellipses.map((item, itemIndex) => (
              <ellipse key={`e-${itemIndex}`} cx={item.cx} cy={item.cy} rx={item.rx} ry={item.ry} fill={item.fill} opacity={item.opacity} stroke={item.stroke} strokeWidth={item.strokeWidth} />
            ))}
            {scene.shapes.map((item, itemIndex) => (
              <path key={`s-${itemIndex}`} d={item.d} fill={item.fill} opacity={item.opacity} stroke={item.stroke} strokeWidth={item.strokeWidth} strokeLinejoin="round" />
            ))}
            {scene.lines.map((item, itemIndex) => (
              <g key={`l-${itemIndex}`}>
                <line x1={item.x1} y1={item.y1} x2={item.x2} y2={item.y2} stroke={item.stroke} strokeWidth={item.width} strokeDasharray={item.dashed ? "7 6" : undefined} strokeLinecap="round" />
                {item.arrow ? (
                  <polygon
                    points={`0,0 ${item.width * 2.6},${item.width * 1.15} ${item.width * 2.6},-${item.width * 1.15}`}
                    fill={item.stroke}
                    transform={`translate(${item.x2} ${item.y2}) rotate(${Math.atan2(item.y2 - item.y1, item.x2 - item.x1) * 180 / Math.PI})`}
                  />
                ) : null}
              </g>
            ))}
            {scene.labels.map((item) => (
              <text key={item.text} x={item.x} y={item.y} fill="#1f5c45" fontSize="18">{item.text}</text>
            ))}
            {/* 编号气泡 + 虚线引线 */}
            {scene.callouts.map((item) => {
              const edgeX = item.side === "left" ? item.x + 152 : item.x;
              return (
                <g key={item.n}>
                  <line x1={edgeX} y1={item.y} x2={item.anchorX} y2={item.anchorY} stroke="#2f7a5e" strokeWidth="2" strokeDasharray="5 5" />
                  <circle cx={item.anchorX} cy={item.anchorY} r="4.5" fill="#2f7a5e" />
                  <rect x={item.x} y={item.y - 18} width="152" height="36" rx="18" fill="#ffffff" stroke="#cfe3d6" strokeWidth="2" />
                  <circle cx={item.x + 19} cy={item.y} r="13" fill="#2f7a5e" />
                  <text x={item.x + 19} y={item.y + 5} fill="#ffffff" fontSize="15" fontWeight="700" textAnchor="middle">{item.n}</text>
                  <text x={item.x + 38} y={item.y + 5} fill="#1f5c45" fontSize="13">{item.text}</text>
                </g>
              );
            })}
          </g>
          {/* 底部专业提示条 */}
          <rect x="0" y="452" width="640" height="60" fill="#e3f0e7" />
          <circle cx="34" cy="482" r="16" fill="#2f7a5e" />
          <text x="34" y="489" fill="#ffffff" fontSize="18" textAnchor="middle">!</text>
          <text x="62" y="476" fill="#174d3a" fontSize="15" fontWeight="700">专业提示</text>
          <text x="62" y="499" fill="#2c5847" fontSize="14">{scene.tip}</text>
        </svg>
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground" aria-label="讲解图图例">
          <span className="inline-flex items-center gap-1.5"><span className="inline-block h-2.5 w-5 rounded-full" style={{ background: "#1f5c45" }} />身体朝向 / 运动方向</span>
          <span className="inline-flex items-center gap-1.5"><span className="inline-block size-2.5 rounded-full" style={{ background: "#c8502f" }} />主要发力</span>
          <span className="inline-flex items-center gap-1.5"><span className="inline-block size-2.5 rounded-full" style={{ background: "#d99a4e" }} />协同发力</span>
          <span className="inline-flex items-center gap-1.5"><span className="inline-block size-2.5 rounded-full" style={{ background: "#5a8f7a" }} />稳定肌群</span>
        </div>
        <p className="mt-2 text-sm leading-6">{scene.cue}</p>
        {scene.sideNote ? <p className="text-xs text-muted-foreground">{scene.sideNote}</p> : null}
        <p className="mt-2 text-xs text-muted-foreground">固定讲解图，不会自动播放。原创平面示意图，有肌肉体积和器械，不是真人，也不是医学测量。</p>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={still}
        alt={useSvg ? `${name}静态参考，示意图，非真人` : `${name}许可静态参考`}
        width={240}
        height={180}
        data-demo-image="true"
        className={`mt-3 w-auto rounded-lg ${media.kind === "original-svg" ? "max-h-36" : "max-h-52"}`}
        onError={() => setImageFailed(true)}
      />
      <figcaption className="mt-2 text-xs leading-5 text-muted-foreground">
        这是一张固定讲解图，没有分阶段播放。
        {media.attribution ? ` 作者 ${media.attribution.author}。${media.attribution.license}。${media.attribution.changes}` : "未采用许可不清的外部图库。"}
      </figcaption>
      <div className="mt-2 flex flex-wrap gap-3 text-sm">
        <button type="button" onClick={() => void openDemo(urls.bilibili)}>🎬 查看真人视频示范</button>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">这是哔哩哔哩的搜索页，按动作标准名编码。没有审阅搜索结果里的具体视频。</p>
    </figure>
  );
}
