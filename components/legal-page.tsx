import type { ReactNode } from "react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";

export function LegalPage({
  title,
  updated,
  intro,
  children,
}: {
  title: string;
  updated: string;
  intro: string;
  children: ReactNode;
}) {
  return (
    <div>
      <SiteHeader />
      <main className="shell max-w-3xl py-14 sm:py-20">
        <p className="eyebrow">Legal</p>
        <h1 className="mt-3 text-3xl font-semibold sm:text-[40px]">{title}</h1>
        <p className="mt-3 text-[12px] text-muted">Last updated {updated}</p>
        <p className="mt-6 text-[14px] leading-relaxed text-body">{intro}</p>

        <div className="mt-10 space-y-9 border-t border-line pt-9 [&_a]:font-medium [&_a]:text-accent [&_a]:underline-offset-4 hover:[&_a]:underline [&_h2]:text-[17px] [&_h2]:font-semibold [&_li]:text-[13.5px] [&_li]:leading-relaxed [&_li]:text-body [&_p]:text-[13.5px] [&_p]:leading-relaxed [&_p]:text-body [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-5">
          {children}
        </div>

        <div className="mt-12 rounded-card border border-line bg-surface px-5 py-4 text-[12px] leading-relaxed text-muted">
          This document is a practical starting point for a student company, not legal advice. Have it reviewed by a
          qualified adviser before a commercial launch.
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
