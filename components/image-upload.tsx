"use client";

import Image from "next/image";
import { useActionState } from "react";
import { ImagePlus, Trash2, Luggage } from "lucide-react";
import { Alert } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { removeLuggageImageAction, uploadLuggageImageAction } from "@/app/actions/tags";

export function LuggageImageUploader({
  profileId,
  tagId,
  imageUrl,
}: {
  profileId: string;
  tagId: string;
  imageUrl: string | null;
}) {
  const [state, formAction] = useActionState(uploadLuggageImageAction, null);

  return (
    <section className="card p-4 sm:p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <div className="relative grid h-24 w-24 shrink-0 place-items-center overflow-hidden rounded-xl border border-line bg-canvas">
          {imageUrl ? (
            <Image src={imageUrl} alt="Luggage photo" width={96} height={96} className="h-full w-full object-cover" />
          ) : (
            <Luggage size={26} className="text-muted" aria-hidden />
          )}
        </div>

        <div className="min-w-0 flex-1">
          <h2 className="text-[14px] font-semibold">Luggage photo</h2>
          <p className="mt-1 text-xs leading-relaxed text-muted">
            A clear photo helps a finder recognise the bag. JPEG, PNG or WebP, up to 4 MB. Shown publicly.
          </p>

          <form action={formAction} className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
            <input type="hidden" name="profileId" value={profileId} />
            <input type="hidden" name="tagId" value={tagId} />
            <input
              type="file"
              name="image"
              accept="image/jpeg,image/png,image/webp"
              required
              className="block w-full text-xs text-muted file:mr-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-ink file:px-3 file:py-2 file:text-xs file:font-medium file:text-white hover:file:bg-ink/90"
            />
            <SubmitButton variant="secondary" size="sm" pendingLabel="Uploading…" className="shrink-0">
              <ImagePlus size={14} aria-hidden />
              Upload
            </SubmitButton>
          </form>

          {imageUrl ? (
            <form action={removeLuggageImageAction} className="mt-2">
              <input type="hidden" name="profileId" value={profileId} />
              <input type="hidden" name="tagId" value={tagId} />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 text-[11px] font-medium text-danger hover:underline"
              >
                <Trash2 size={12} aria-hidden />
                Remove photo
              </button>
            </form>
          ) : null}

          {state?.error ? (
            <div className="mt-3">
              <Alert tone="error">{state.error}</Alert>
            </div>
          ) : null}
          {state?.success ? (
            <p className="mt-2 text-xs font-medium text-success">{state.success}</p>
          ) : null}
        </div>
      </div>
    </section>
  );
}
