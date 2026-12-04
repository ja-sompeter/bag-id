import { createClient } from "@/lib/supabase/server";
import { env } from "@/lib/env";

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];
// Must stay within serverActions.bodySizeLimit in next.config.ts (4 MB) and Vercel's
// 4.5 MB function payload limit. Avatar and luggage uploads both use this check.
const MAX_BYTES = 4 * 1024 * 1024;

export function readImageField(value: FormDataEntryValue | null): { file: File } | { error: string } {
  if (!(value instanceof File) || value.size === 0) return { error: "Choose an image to upload." };
  if (!ALLOWED_TYPES.includes(value.type)) return { error: "Use a JPEG, PNG or WebP image." };
  if (value.size > MAX_BYTES) return { error: "Images must be 4 MB or smaller." };
  return { file: value };
}

function publicUrlPath(url: string): string | null {
  try {
    const marker = `/storage/v1/object/public/${env.bucket}/`;
    const path = new URL(url).pathname;
    return path.startsWith(marker) ? decodeURIComponent(path.slice(marker.length)) : null;
  } catch {
    return null;
  }
}

/** Best-effort cleanup for a replaced or removed public image. */
export async function deleteStoredImage(url: string | null | undefined): Promise<void> {
  if (!url) return;
  const path = publicUrlPath(url);
  if (!path) return;
  const supabase = await createClient();
  const { error } = await supabase.storage.from(env.bucket).remove([path]);
  if (error) console.error("storage cleanup failed", error.message);
}

/** Deletes everything in a user's storage folder. Returns false if cleanup failed. */
export async function deleteUserFolder(userId: string): Promise<boolean> {
  const supabase = await createClient();
  const { data, error } = await supabase.storage.from(env.bucket).list(userId, { limit: 1000 });
  if (error) {
    console.error("storage list failed", error.message);
    return false;
  }
  const paths = (data ?? []).filter((item) => item.id).map((item) => `${userId}/${item.name}`);
  if (paths.length === 0) return true;
  const { error: removeError } = await supabase.storage.from(env.bucket).remove(paths);
  if (removeError) {
    console.error("storage folder cleanup failed", removeError.message);
    return false;
  }
  return true;
}

export async function uploadImage(file: File, userId: string, prefix: string): Promise<string> {
  const supabase = await createClient();
  const extension = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
  // The storage policy only allows writes inside the user's own folder.
  const path = `${userId}/${prefix}-${crypto.randomUUID()}.${extension}`;

  const { error } = await supabase.storage.from(env.bucket).upload(path, file, {
    contentType: file.type,
    cacheControl: "3600",
    upsert: false,
  });
  if (error) throw new Error(error.message);

  return supabase.storage.from(env.bucket).getPublicUrl(path).data.publicUrl;
}
