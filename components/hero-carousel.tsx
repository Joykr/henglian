"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { ChevronLeftIcon, ChevronRightIcon } from "@/components/pictograms";
import { Button } from "@/components/ui/button";

/** 顺序已打乱后固定，避免每次刷新都变。position 用来在宽幅裁切时对准主体。 */
const slides = [
  { src: "/hero/photos/photo-04.jpg", label: "背部线条", alt: "白色露肩上衣背面，展示背部与肩胛线条", position: "center 42%" },
  { src: "/hero/photos/photo-05.jpg", label: "腹肌", alt: "白色短款上衣正面，展示腹肌与腰腹线条", position: "center 46%" },
  { src: "/hero/photos/photo-09.jpg", label: "户外背影", alt: "户外花田中的运动背影，展示背部与臀腿线条", position: "center 52%" },
  { src: "/hero/photos/photo-10.jpg", label: "背部训练", alt: "健身房双手持哑铃的背部训练背影", position: "center 38%" },
  { src: "/hero/photos/photo-18.png", label: "手臂线条", alt: "手臂屈肘特写，展示肱二头肌与手臂线条", position: "center 48%" },
  { src: "/hero/photos/photo-15.jpg", label: "背肌线条", alt: "健身房白色运动内衣背面，展示肩胛与背部肌群", position: "center 46%" },
  { src: "/hero/photos/photo-16.jpg", label: "肩部线条", alt: "健身房黑色背心自拍，展示肩部与手臂线条", position: "center 46%" },
  { src: "/hero/photos/photo-14.jpg", label: "背部线条", alt: "家中镜前交叉肩带背面，展示背部与臀部线条", position: "center 48%" },
  { src: "/hero/photos/photo-11.jpg", label: "臀腿线条", alt: "普拉提健身房镜前侧身，展示臀部与腿部线条", position: "center 60%" },
  { src: "/hero/photos/photo-17.jpg", label: "背部训练", alt: "健身房细带运动内衣背面屈臂，展示背部肌肉线条", position: "center 46%" },
  { src: "/hero/photos/photo-20.jpg", label: "腹肌", alt: "深色运动内衣镜前自拍，展示腹肌与腰腹线条", position: "center 46%" },
  { src: "/hero/photos/photo-21.jpg", label: "背部线条", alt: "白色露背短款上衣背面，展示背部与腰线", position: "center 42%" },
  { src: "/hero/photos/photo-22.jpg", label: "腰腹", alt: "白色运动内衣与黑色短裤镜前自拍，展示腰腹线条", position: "center 48%" },
];

const INTERVAL_MS = 5000;

export function HeroCarousel() {
  const [index, setIndex] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [focusWithin, setFocusWithin] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(query.matches);
    const onChange = (event: MediaQueryListEvent) => setReducedMotion(event.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);

  const autoPlay = !hovered && !focusWithin && !reducedMotion;
  useEffect(() => {
    if (!autoPlay) return;
    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % slides.length);
    }, INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [autoPlay]);

  function go(direction: -1 | 1) {
    setIndex((current) => (current + direction + slides.length) % slides.length);
  }

  return (
    <section
      data-testid="hero-carousel"
      aria-roledescription="轮播"
      aria-label="身材参考轮播"
      tabIndex={0}
      className="hero-card group relative isolate overflow-hidden bg-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocusCapture={() => setFocusWithin(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocusWithin(false);
      }}
      onKeyDown={(event) => {
        if (event.key === "ArrowRight") { event.preventDefault(); go(1); }
        if (event.key === "ArrowLeft") { event.preventDefault(); go(-1); }
      }}
    >
      <div className="relative h-48 sm:h-64 lg:h-80">
        {slides.map((slide, slideIndex) => (
          <div
            key={slide.src}
            data-testid={`hero-slide-${slideIndex}`}
            aria-hidden={slideIndex !== index}
            className={`absolute inset-0 transition-opacity duration-700 ease-out motion-reduce:transition-none ${slideIndex === index ? "opacity-100" : "opacity-0"}`}
          >
            <Image
              src={slide.src}
              alt={slide.alt}
              fill
              priority={slideIndex === 0}
              sizes="(max-width: 640px) 100vw, 1024px"
              style={{ objectPosition: slide.position }}
              className="object-cover"
            />
          </div>
        ))}

        <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-gradient-to-t from-foreground/65 via-foreground/10 to-transparent" />

        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-5 sm:p-7">
          <div className="min-w-0">
            <p data-testid="hero-caption" className="font-heading text-2xl font-bold tracking-tight text-white [text-shadow:0_2px_20px_color-mix(in_oklch,white_55%,transparent)] sm:text-[2.1rem]">{slides[index].label}</p>
            <p className="mt-2 inline-flex whitespace-nowrap rounded-full border border-white/25 bg-white/15 px-2.5 py-1 text-[10px] font-medium tracking-wide text-white/95 backdrop-blur-md sm:text-[11px]">身材参考</p>
          </div>
          <div className="pointer-events-auto flex shrink-0 items-center gap-1 sm:gap-1.5" role="tablist" aria-label="选择展示图">
            {slides.map((slide, slideIndex) => (
              <button
                key={slide.src}
                type="button"
                role="tab"
                aria-selected={slideIndex === index}
                aria-label={`第 ${slideIndex + 1} 张：${slide.label}`}
                title={slide.label}
                data-testid={`hero-dot-${slideIndex}`}
                onClick={() => setIndex(slideIndex)}
                className={`h-1 rounded-full transition-all duration-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:h-1.5 ${slideIndex === index ? "w-4 bg-white shadow-[0_0_8px_white/60] sm:w-6" : "w-1 bg-white/45 hover:bg-white/80 sm:w-1.5"}`}
              />
            ))}
          </div>
        </div>

        <Button
          type="button"
          variant="outline"
          size="icon"
          data-testid="hero-prev"
          aria-label="上一张"
          title="上一张"
          onClick={() => go(-1)}
          className="absolute left-3 top-1/2 -mt-4 size-8 rounded-full border-0 bg-background/35 text-white opacity-0 shadow-sm backdrop-blur-md transition-all hover:bg-background/55 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white group-hover:opacity-100 group-focus-within:opacity-100"
          style={{ transform: "none", translate: "none", scale: "none" }}
        ><ChevronLeftIcon className="size-4" /></Button>
        <Button
          type="button"
          variant="outline"
          size="icon"
          data-testid="hero-next"
          aria-label="下一张"
          title="下一张"
          onClick={() => go(1)}
          className="absolute right-3 top-1/2 -mt-4 size-8 rounded-full border-0 bg-background/35 text-white opacity-0 shadow-sm backdrop-blur-md transition-all hover:bg-background/55 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white group-hover:opacity-100 group-focus-within:opacity-100"
          style={{ transform: "none", translate: "none", scale: "none" }}
        ><ChevronRightIcon className="size-4" /></Button>

        <span aria-live="polite" className="sr-only">当前展示：{slides[index].label}</span>
      </div>
    </section>
  );
}
