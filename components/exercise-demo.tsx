"use client";

import dynamic from "next/dynamic";
import { useEffect, useId, useState } from "react";
import { isAllowedDemoUrl, mediaFor, videoSearchUrls } from "@/lib/exercise-media";
import { claimMotionSlot } from "@/lib/motion-slot";

const MotionStage = dynamic(() => import("@/components/motion-stage").then((mod) => mod.MotionStage), {
  ssr: false,
  loading: () => <p className="text-sm text-muted-foreground">正在准备三维示范…</p>,
});

export function ExerciseDemo({ exerciseId, name }: { exerciseId: string; name: string }) {
  const media = mediaFor(exerciseId);
  const slot = useId();
  const [owner, setOwner] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const [motionPhase, setMotionPhase] = useState("起始态");
  const [imageFailed, setImageFailed] = useState(false);
  const [playing, setPlaying] = useState(true);
  const [frame, setFrame] = useState<"start" | "effort">("start");
  const [reduced, setReduced] = useState(false);
  const urls = videoSearchUrls(media.englishName, name);
  const useSvg = imageFailed || media.kind === "original-svg";
  const startSrc = useSvg ? `/exercises/${exerciseId}/start.svg` : media.kind === "licensed-pair" ? media.start : media.still || media.start;
  const effortSrc = useSvg ? `/exercises/${exerciseId}/effort.svg` : media.kind === "licensed-pair" ? media.effort : media.effort;
  const canLoop = useSvg || media.kind === "licensed-pair";
  const showMotion = owner && !failed;

  useEffect(() => claimMotionSlot(slot, (active) => {
    setOwner(active);
    if (active) setFailed(null);
  }), [slot]);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => setReduced(query.matches);
    apply();
    query.addEventListener("change", apply);
    return () => query.removeEventListener("change", apply);
  }, []);

  useEffect(() => {
    if (showMotion || !canLoop || reduced || !playing) return;
    const timer = window.setInterval(() => setFrame((current) => (current === "start" ? "effort" : "start")), 900);
    return () => window.clearInterval(timer);
  }, [canLoop, playing, reduced, showMotion]);

  const shown = showMotion || !canLoop || reduced || !playing ? startSrc : frame === "start" ? startSrc : effortSrc;
  const imagePhase = !canLoop ? media.stillPhase || "单帧" : frame === "start" || reduced || !playing ? "起始态" : "发力态";
  const captionPhase = showMotion ? motionPhase : imagePhase;

  async function openDemo(url: string) {
    if (!isAllowedDemoUrl(url)) return;
    const bridge = (window as Window & { henglian?: { openExternal?: (value: string) => Promise<boolean> } }).henglian;
    if (bridge?.openExternal) {
      await bridge.openExternal(url);
      return;
    }
    window.open(url, "_blank", "noopener,noreferrer");
  }

  return (
    <figure className="mt-3" data-exercise-demo={exerciseId}>
      {showMotion ? (
        <MotionStage
          exerciseId={exerciseId}
          name={name}
          reduced={reduced}
          onPhase={setMotionPhase}
          onFail={setFailed}
        />
      ) : failed ? (
        <p role="status" className="mb-2 text-sm text-muted-foreground">三维示范没能启动：{failed}。下面仍是静态示意图。</p>
      ) : null}
      {/* 需要原生 img 的 onError 和 naturalWidth，才能在离线时切到本地 SVG。 */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={shown}
        alt={useSvg ? `${name}示意图，非真人，${imagePhase}` : `${name}许可示范，${imagePhase}`}
        width={320}
        height={240}
        data-demo-image="true"
        className={showMotion ? "mt-3 max-h-40 w-auto rounded-lg" : "max-h-72 w-auto rounded-lg"}
        onError={() => setImageFailed(true)}
      />
      <figcaption className="mt-2 text-xs leading-5 text-muted-foreground">
        {showMotion ? "三维示意是主要动作示范，上面这张是静态参考。" : useSvg ? "原创示意图，不是真人照片。" : "许可示范图。"}
        当前：{captionPhase}。
        {failed ? `三维示范没能启动：${failed}。` : ""}
        {media.attribution ? ` 作者 ${media.attribution.author}。${media.attribution.license}。${media.attribution.changes}` : "未采用许可不清的外部图库。"}
      </figcaption>
      {canLoop && !showMotion ? (
        <button type="button" className="mt-2 text-sm underline" onClick={() => setPlaying((value) => !value)}>
          {playing && !reduced ? "暂停示范" : "播放双帧"}
        </button>
      ) : null}
      <div className="mt-2 flex flex-wrap gap-3 text-sm">
        <button type="button" onClick={() => void openDemo(urls.bilibili)}>🎬 查看真人视频示范</button>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">这是哔哩哔哩的搜索页，按动作标准名编码。没有审阅搜索结果里的具体视频。本环境访问 MuscleWiki 返回 403，所以没有放一个打不开的链接。</p>
    </figure>
  );
}
