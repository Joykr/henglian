import { createClient } from "@/lib/supabase/client";
import { createId } from "@/lib/format";
import type { SessionPhoto } from "@/lib/types";

export const SESSION_PHOTO_BUCKET = "session-photos";
export const MAX_SESSION_PHOTOS = 6;
const MAX_SOURCE_BYTES = 12 * 1024 * 1024;
const MAX_EDGE = 1600;
const JPEG_QUALITY = 0.82;

export type PhotoUploadResult = { ok: true; photo: SessionPhoto } | { ok: false; error: string };

/** 压缩后上传到当前用户目录，返回可写入训练记录的路径信息。 */
export async function uploadSessionPhoto(sessionId: string, file: File): Promise<PhotoUploadResult> {
  if (!file.type.startsWith("image/")) return { ok: false, error: "只能添加图片文件。" };
  if (file.size > MAX_SOURCE_BYTES) return { ok: false, error: "单张图片请小于 12MB。" };

  const supabase = createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) return { ok: false, error: "尚未登录，无法上传图片。" };

  let blob: Blob;
  try {
    blob = await compressImage(file);
  } catch {
    return { ok: false, error: "图片处理失败，请换一张试试。" };
  }

  const photoId = createId("pic");
  const path = `${user.id}/${sessionId}/${photoId}.jpg`;
  const { error } = await supabase.storage.from(SESSION_PHOTO_BUCKET).upload(path, blob, {
    contentType: "image/jpeg",
    upsert: false,
  });
  if (error) {
    const hint = /bucket|not found|row-level security|policy/i.test(error.message)
      ? "请先在 Supabase 执行 session-photos 存储桶的建表 SQL。"
      : error.message;
    return { ok: false, error: `上传失败：${hint}` };
  }

  return {
    ok: true,
    photo: { id: photoId, path, createdAt: new Date().toISOString() },
  };
}

export async function removeSessionPhoto(path: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = createClient();
  const { error } = await supabase.storage.from(SESSION_PHOTO_BUCKET).remove([path]);
  if (error) return { ok: false, error: `删除图片失败：${error.message}` };
  return { ok: true };
}

export async function removeSessionPhotos(paths: string[]): Promise<void> {
  if (paths.length === 0) return;
  const supabase = createClient();
  await supabase.storage.from(SESSION_PHOTO_BUCKET).remove(paths);
}

/** 私有桶签名链接，用于展示；失败时返回空字符串。 */
export async function signedPhotoUrl(path: string, expiresIn = 3600): Promise<string> {
  const supabase = createClient();
  const { data, error } = await supabase.storage.from(SESSION_PHOTO_BUCKET).createSignedUrl(path, expiresIn);
  if (error || !data?.signedUrl) return "";
  return data.signedUrl;
}

async function compressImage(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bitmap.close();
    throw new Error("canvas");
  }
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", JPEG_QUALITY));
  if (!blob) throw new Error("toBlob");
  return blob;
}
