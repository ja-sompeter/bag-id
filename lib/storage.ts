import { createClient } from "@/lib/supabase/server";
import { env } from "@/lib/env";

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_BYTES = 5 * 1024 * 1024;

export function readImageField(value: FormDataEntryValue | null): { file: File } | { error: string } {
  if (!(value instanceof File) || value.size === 0) return { error: "Choose an image to upload." };
  if (!ALLOWED_TYPES.includes(value.type)) return { error: "Use a JPEG, PNG or WebP image." };
  if (value.size > MAX_BYTES) return { error: "Images must be 5 MB or smaller." };
  return { file: value };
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
