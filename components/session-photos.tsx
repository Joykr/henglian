"use client";

import { useEffect, useRef, useState } from "react";
import { ImageIcon, TrashIcon } from "@/components/pictograms";
import { Button } from "@/components/ui/button";
import { MAX_SESSION_PHOTOS, signedPhotoUrl, uploadSessionPhoto } from "@/lib/session-photos";
import type { SessionPhoto } from "@/lib/types";

/** 记一笔/修改：上传、预览、删除训练图片。删除只改草稿，真正清文件在保存/取消时处理。 */
export function SessionPhotoEditor({
  sessionId,
  photos,
  onChange,
}: {
  sessionId: string;
  photos: SessionPhoto[];
  onChange: (photos: SessionPhoto[]) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [urls, setUrls] = useState<Record<string, string>>({});

  useEffect(() => {
    let cancelled = false;
    void Promise.all(photos.map(async (photo) => [photo.id, await signedPhotoUrl(photo.path)] as const)).then((pairs) => {
      if (cancelled) return;
      const next: Record<string, string> = {};
      for (const [id, url] of pairs) if (url) next[id] = url;
      setUrls(next);
    });
    return () => { cancelled = true; };
  }, [photos]);

  async function onPick(fileList: FileList | null) {
    const file = fileList?.[0];
    if (inputRef.current) inputRef.current.value = "";
    if (!file) return;
    if (photos.length >= MAX_SESSION_PHOTOS) {
      setError(`最多 ${MAX_SESSION_PHOTOS} 张图片。`);
      return;
    }
    setBusy(true);
    setError("");
    const result = await uploadSessionPhoto(sessionId, file);
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    onChange([...photos, result.photo]);
  }

  function onRemove(photo: SessionPhoto) {
    onChange(photos.filter((item) => item.id !== photo.id));
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium">训练图片</p>
        <span className="text-[11px] text-muted-foreground">{photos.length}/{MAX_SESSION_PHOTOS}</span>
      </div>
      {photos.length > 0 ? (
        <ul className="grid grid-cols-3 gap-2">
          {photos.map((photo) => (
            <li key={photo.id} className="relative overflow-hidden rounded-xl bg-background ring-1 ring-foreground/10">
              {urls[photo.id] ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={urls[photo.id]} alt="训练图片" className="aspect-square w-full object-cover" />
              ) : (
                <div className="flex aspect-square items-center justify-center text-[11px] text-muted-foreground">加载中</div>
              )}
              <button
                type="button"
                className="absolute right-1 top-1 inline-flex size-7 items-center justify-center rounded-full bg-background/90 text-destructive shadow-sm"
                aria-label="删除这张图片"
                disabled={busy}
                onClick={() => onRemove(photo)}
              >
                <TrashIcon className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-[11px] text-muted-foreground">可拍训练现场或身材对照，选填。</p>
      )}
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        onChange={(event) => void onPick(event.target.files)}
      />
      <Button
        type="button"
        variant="outline"
        className="h-9"
        disabled={busy || photos.length >= MAX_SESSION_PHOTOS}
        onClick={() => inputRef.current?.click()}
      >
        <ImageIcon />{busy ? "上传中…" : "添加图片"}
      </Button>
      {error ? <p role="alert" className="text-xs text-destructive">{error}</p> : null}
    </div>
  );
}

/** 日详情只读展示。 */
export function SessionPhotoGallery({ photos }: { photos: SessionPhoto[] }) {
  const [urls, setUrls] = useState<Record<string, string>>({});
  useEffect(() => {
    let cancelled = false;
    void Promise.all(photos.map(async (photo) => [photo.id, await signedPhotoUrl(photo.path)] as const)).then((pairs) => {
      if (cancelled) return;
      const next: Record<string, string> = {};
      for (const [id, url] of pairs) if (url) next[id] = url;
      setUrls(next);
    });
    return () => { cancelled = true; };
  }, [photos]);

  if (photos.length === 0) return null;
  return (
    <ul className="mt-3 grid grid-cols-3 gap-2">
      {photos.map((photo) => (
        <li key={photo.id} className="overflow-hidden rounded-xl bg-secondary/50 ring-1 ring-foreground/8">
          {urls[photo.id] ? (
            // eslint-disable-next-line @next/next/no-img-element
            <a href={urls[photo.id]} target="_blank" rel="noreferrer" className="block">
              <img src={urls[photo.id]} alt="训练图片" className="aspect-square w-full object-cover" />
            </a>
          ) : (
            <div className="flex aspect-square items-center justify-center text-[11px] text-muted-foreground">加载中</div>
          )}
        </li>
      ))}
    </ul>
  );
}
