"use client";

import Image from "next/image";
import { useActionState, useState } from "react";
import { ImagePlus, ShieldAlert, Trash2, UserRound } from "lucide-react";
import { Alert, Input, Select } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { deleteAccountAction, updateAccountAction, uploadAvatarAction } from "@/app/actions/account";
import { initials } from "@/lib/format";

export function AccountForm({
  profile,
}: {
  profile: { full_name: string; phone: string | null; alt_contact: string | null; preferred_language: string };
}) {
  const [state, formAction] = useActionState(updateAccountAction, null);

  return (
    <form action={formAction} className="space-y-4">
      {state?.error ? <Alert tone="error">{state.error}</Alert> : null}
      {state?.success ? <Alert tone="success">{state.success}</Alert> : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="Full name"
          name="fullName"
          defaultValue={profile.full_name}
          autoComplete="name"
          required
          error={state?.fieldErrors?.fullName}
        />
        <Input
          label="Phone number"
          name="phone"
          type="tel"
          defaultValue={profile.phone ?? ""}
          autoComplete="tel"
          optional
          error={state?.fieldErrors?.phone}
        />
      </div>

      <Input
        label="Alternative contact"
        name="altContact"
        defaultValue={profile.alt_contact ?? ""}
        optional
        error={state?.fieldErrors?.altContact}
      />

      <Select label="Language" name="preferredLanguage" defaultValue={profile.preferred_language}>
        <option value="en">English</option>
      </Select>
      <p className="-mt-2 text-[11px] text-muted">More languages are planned. The interface is English for now.</p>

      <div className="flex justify-end">
        <SubmitButton pendingLabel="Saving…">Save account details</SubmitButton>
      </div>
    </form>
  );
}

export function AvatarUploader({ avatarUrl, name }: { avatarUrl: string | null; name: string }) {
  const [state, formAction] = useActionState(uploadAvatarAction, null);

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-4">
        <div className="relative grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-full border border-line bg-accent-soft">
          {avatarUrl ? (
            <Image src={avatarUrl} alt="Profile photo" width={56} height={56} className="h-full w-full object-cover" />
          ) : (
            <span className="text-[13px] font-semibold text-accent">{initials(name)}</span>
          )}
        </div>
        <div className="min-w-0">
          <p className="text-[12.5px] font-medium text-ink">Profile photo</p>
          <p className="text-[11px] text-muted">Optional. {avatarUrl ? "Replace it below." : "Add a friendly face."}</p>
        </div>
      </div>

      <form action={formAction} className="flex flex-col gap-2 sm:flex-row sm:items-center">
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

      {state?.error ? <Alert tone="error">{state.error}</Alert> : null}
      {state?.success ? <p className="text-xs font-medium text-success">{state.success}</p> : null}
      <p className="flex items-center gap-1.5 text-[11px] text-muted">
        <UserRound size={12} aria-hidden />
        Public only if &ldquo;Show my photo&rdquo; is enabled in a luggage profile.
      </p>
    </div>
  );
}

export function DeleteAccountForm() {
  const [confirmation, setConfirmation] = useState("");
  const confirmed = confirmation.trim().toUpperCase() === "DELETE";

  return (
    <div className="space-y-3">
      <div className="flex items-start gap-2.5 rounded-field border border-danger/20 bg-danger-soft px-3.5 py-3">
        <ShieldAlert size={16} className="mt-0.5 shrink-0 text-danger" aria-hidden />
        <p className="text-[12px] leading-relaxed text-danger">
          Deleting your account removes your profile, luggage data and messages. Your tags are revoked and their links
          stop showing your information. This cannot be undone.
        </p>
      </div>

      <label className="label" htmlFor="delete-confirmation">
        Type DELETE to confirm
      </label>
      <input
        id="delete-confirmation"
        value={confirmation}
        onChange={(event) => setConfirmation(event.target.value)}
        className="field"
        placeholder="DELETE"
        autoComplete="off"
      />

      <form
        action={deleteAccountAction}
        onSubmit={(event) => {
          if (!confirmed || !window.confirm("Permanently delete your BAG ID account and all its data?")) {
            event.preventDefault();
          }
        }}
      >
        <SubmitButton variant="danger" size="md" disabled={!confirmed} pendingLabel="Deleting…">
          <Trash2 size={15} aria-hidden />
          Delete my account
        </SubmitButton>
      </form>
    </div>
  );
}
