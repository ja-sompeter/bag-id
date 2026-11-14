import { ContactRound, Nfc } from "lucide-react";

export function HeroVisual() {
  return (
    <div className="relative mx-auto w-full max-w-[500px]">
      <div className="relative overflow-hidden rounded-[26px] border border-line bg-gradient-to-b from-[#F4F2ED] to-[#E9E6DF] p-6 shadow-card sm:p-9">
        <div className="absolute inset-0 grid-lines opacity-40" aria-hidden />

        <div className="relative mx-auto w-[62%]">
          <div className="mx-auto h-8 w-[86px] rounded-t-[16px] border-[5px] border-b-0 border-[#B7B2A8]" aria-hidden />

          <div className="relative aspect-[0.8] overflow-hidden rounded-[24px] border border-[#CFC9BE] bg-[#E3DFD6] shadow-[inset_0_1px_0_rgba(255,255,255,0.85),inset_0_-24px_40px_rgba(0,0,0,0.06)]">
            <div className="absolute inset-y-6 left-6 w-[3px] rounded-full bg-white/50" aria-hidden />
            <div className="absolute inset-y-6 right-6 w-[3px] rounded-full bg-white/50" aria-hidden />
            <div className="absolute inset-x-0 top-[58%] h-[3px] bg-black/[0.06]" aria-hidden />

            <div className="absolute left-1/2 top-[33%] w-[74%] -translate-x-1/2 -rotate-[7deg] overflow-visible rounded-xl border border-line bg-white px-3 py-2.5 shadow-lift">
              <div className="flex items-center gap-1.5">
                <span className="grid h-4 w-4 place-items-center rounded bg-ink text-white">
                  <Nfc size={9} strokeWidth={2.5} aria-hidden />
                </span>
                <span className="text-[8px] font-semibold tracking-[0.2em] text-ink">BAG ID</span>
                <span className="ml-auto text-[7px] font-medium uppercase tracking-wider text-muted">NFC</span>
              </div>
              <div className="mt-2 h-px bg-line" />
              <p className="mt-2 text-[11px] font-semibold leading-none text-ink">Scan to identify</p>
              <p className="mt-1.5 text-[8px] text-muted">bagid.sk/b/••••••••</p>
              <span className="absolute inset-x-2 top-2 h-6 animate-scan rounded bg-accent/10" aria-hidden />
            </div>

            <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 gap-7" aria-hidden>
              <span className="h-2.5 w-2.5 rounded-full bg-[#9C968A]" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#9C968A]" />
            </div>
          </div>
        </div>

        <div className="absolute left-4 top-4 rounded-full border border-line bg-white/85 px-2.5 py-1 text-[9px] font-medium text-muted backdrop-blur">
          Tap to open profile
        </div>

        <div className="absolute bottom-4 right-3 w-[196px] rounded-2xl border border-line bg-white/95 p-3 shadow-lift backdrop-blur sm:bottom-7 sm:right-5">
          <div className="flex items-center gap-2">
            <span className="grid h-8 w-8 place-items-center rounded-full bg-accent-soft text-[10px] font-semibold text-accent">
              PN
            </span>
            <span className="min-w-0">
              <span className="block truncate text-[10px] font-semibold text-ink">Peter Novák</span>
              <span className="block text-[8px] text-muted">Luggage owner</span>
            </span>
            <ContactRound size={14} className="ml-auto text-muted" aria-hidden />
          </div>
          <p className="mt-2 text-[8px] leading-snug text-muted">Black Samsonite suitcase · Vienna → Barcelona</p>
          <div className="mt-2 rounded-lg bg-accent py-1.5 text-center text-[9px] font-semibold text-white">
            Contact owner
          </div>
        </div>
      </div>

      <p className="mt-3 text-center text-[11px] text-muted">
        Concept view. A physical NFC tag carries the same profile link.
      </p>
    </div>
  );
}

export function FinderPreview() {
  return (
    <div className="relative mx-auto w-full max-w-[320px]">
      <div className="rounded-[30px] border border-line bg-surface p-2.5 shadow-lift">
        <div className="overflow-hidden rounded-[24px] border border-line bg-canvas">
          <div className="flex items-center justify-between border-b border-line bg-surface px-4 py-3">
            <span className="flex items-center gap-1.5 text-[8px] font-semibold tracking-[0.18em] text-ink">
              <span className="grid h-4 w-4 place-items-center rounded bg-ink text-white">
                <Nfc size={9} aria-hidden />
              </span>
              BAG ID
            </span>
            <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[7px] font-semibold text-accent">
              Verified tag
            </span>
          </div>

          <div className="space-y-3 px-4 py-4">
            <div className="grid h-28 place-items-center rounded-xl border border-line bg-gradient-to-b from-[#EFEDE7] to-[#E5E1D8]">
              <div className="relative h-16 w-12 rounded-md border border-[#CFC9BE] bg-[#DDD8CD]">
                <span className="absolute left-1/2 top-2 w-8 -translate-x-1/2 rounded-sm border border-line bg-white px-1 py-0.5 text-[5px] font-semibold tracking-widest text-ink">
                  BAG ID
                </span>
              </div>
            </div>

            <div>
              <p className="text-[7px] font-semibold uppercase tracking-[0.14em] text-muted">Luggage</p>
              <p className="mt-0.5 text-[13px] font-semibold leading-tight text-ink">Black Samsonite suitcase</p>
              <p className="mt-1 text-[8px] leading-relaxed text-muted">
                Hard-shell, four wheels, red ribbon on the top handle.
              </p>
            </div>

            <div className="rounded-lg border border-line bg-surface p-2.5">
              <p className="text-[7px] font-semibold uppercase tracking-[0.14em] text-muted">Travel details</p>
              <div className="mt-1.5 flex items-center gap-1.5 text-[8px] text-body">
                <span className="font-medium text-ink">Vienna</span>
                <span className="text-muted">→</span>
                <span className="font-medium text-ink">Barcelona</span>
              </div>
              <p className="mt-1 text-[7px] text-muted">Austrian Airlines · OS391</p>
            </div>

            <div className="rounded-lg bg-accent px-3 py-2 text-center text-[9px] font-semibold text-white">
              Contact owner
            </div>
            <p className="text-center text-[7px] leading-relaxed text-muted">
              Found this luggage? Contact its owner using the form.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
