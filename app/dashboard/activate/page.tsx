import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeft, ScanLine, ShieldCheck, Tag } from "lucide-react";
import { PageHeader, SectionCard } from "@/components/ui";
import { ActivateForm } from "@/components/activate-form";
import { requireUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Activate a tag", robots: { index: false, follow: false } };

const steps = [
  { icon: Tag, title: "Find the code", body: "Your tag comes with a one-time activation code on its card." },
  { icon: ScanLine, title: "Enter it here", body: "No NFC writer or app is needed. The code links the tag to your account." },
  { icon: ShieldCheck, title: "Confirm ownership", body: "The code stops working after activation, so nobody else can claim the tag." },
];

export default async function ActivatePage() {
  await requireUser("/dashboard/activate");

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link
        href="/dashboard"
        className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-muted transition-colors hover:text-ink"
      >
        <ArrowLeft size={14} aria-hidden />
        Back to dashboard
      </Link>

      <PageHeader
        eyebrow="New tag"
        title="Activate a BAG ID tag"
        body="Link a physical tag to your account and create the luggage profile behind its public page."
      />

      <div className="grid gap-3 sm:grid-cols-3">
        {steps.map((step, index) => (
          <div key={step.title} className="rounded-card border border-line bg-surface p-4">
            <div className="flex items-center justify-between">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-accent-soft text-accent">
                <step.icon size={15} aria-hidden />
              </span>
              <span className="text-[10px] font-semibold text-muted">0{index + 1}</span>
            </div>
            <p className="mt-3 text-[13px] font-semibold">{step.title}</p>
            <p className="mt-1 text-[11.5px] leading-relaxed text-muted">{step.body}</p>
          </div>
        ))}
      </div>

      <SectionCard
        title="Activation details"
        description="The activation code was generated during production and is stored only as a hash."
      >
        <ActivateForm />
      </SectionCard>

      <p className="text-center text-xs leading-relaxed text-muted">
        Lost the code or bought a tag second-hand?{" "}
        <a href="mailto:hello@bagid.sk" className="font-medium text-accent hover:underline">
          Contact BAG ID
        </a>{" "}
        with the public link printed on the tag.
      </p>
    </div>
  );
}
