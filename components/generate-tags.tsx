"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Download, Loader2, Plus } from "lucide-react";
import { Alert, Input } from "@/components/ui";

export function GenerateTags() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "error" | "success"; text: string } | null>(null);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    setBusy(true);
    setMessage(null);

    try {
      const response = await fetch("/api/admin/tags", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          batchName: formData.get("batchName"),
          count: Number(formData.get("count")),
        }),
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as { error?: string } | null;
        setMessage({ tone: "error", text: payload?.error ?? "Tags could not be generated." });
        return;
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `bagid-batch-${new Date().toISOString().slice(0, 10)}.csv`;
      link.click();
      URL.revokeObjectURL(url);

      form.reset();
      setMessage({
        tone: "success",
        text: "Tags created. The CSV with public URLs and one-time activation codes has been downloaded — store it safely, the codes cannot be shown again.",
      });
      router.refresh();
    } catch {
      setMessage({ tone: "error", text: "Tags could not be generated. Check your connection and try again." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-[1fr_140px]">
        <Input
          label="Batch name"
          name="batchName"
          placeholder="Launch batch 01"
          required
          maxLength={80}
          hint="Recorded in the production history."
        />
        <Input
          label="Number of tags"
          name="count"
          type="number"
          min={1}
          max={100}
          defaultValue={10}
          required
        />
      </div>

      {message ? <Alert tone={message.tone}>{message.text}</Alert> : null}

      <button
        type="submit"
        disabled={busy}
        className="inline-flex h-11 items-center justify-center gap-2 rounded-field bg-accent px-4 text-sm font-medium text-white transition hover:bg-accent-strong disabled:pointer-events-none disabled:opacity-60"
      >
        {busy ? <Loader2 size={16} className="animate-spin" aria-hidden /> : <Plus size={16} aria-hidden />}
        {busy ? "Generating…" : "Generate tags & download CSV"}
      </button>

      <p className="flex items-start gap-2 text-[11px] leading-relaxed text-muted">
        <Download size={12} className="mt-0.5 shrink-0" aria-hidden />
        Activation codes are stored only as SHA-256 hashes. This CSV is the only copy — write the tags before closing it.
      </p>
    </form>
  );
}
