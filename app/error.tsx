"use client";

import { useEffect } from "react";
import Link from "next/link";
import { RotateCcw, TriangleAlert } from "lucide-react";
import { Logo } from "@/components/logo";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="shell flex h-16 items-center">
        <Logo />
      </header>

      <main className="flex flex-1 items-center justify-center px-5 py-16">
        <div className="w-full max-w-md text-center">
          <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl border border-danger/20 bg-danger-soft text-danger">
            <TriangleAlert size={22} aria-hidden />
          </div>
          <h1 className="mt-6 text-2xl font-semibold">Something went wrong</h1>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            The page could not be loaded. This is usually temporary. Try again, or go back to the BAG ID homepage.
          </p>
          {error.digest ? <p className="mt-2 font-mono text-[10px] text-muted">Reference: {error.digest}</p> : null}

          <div className="mt-7 flex flex-col justify-center gap-2 sm:flex-row">
            <button
              type="button"
              onClick={reset}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-field bg-accent px-4 text-sm font-medium text-white transition hover:bg-accent-strong"
            >
              <RotateCcw size={15} aria-hidden />
              Try again
            </button>
            <Link
              href="/"
              className="inline-flex h-11 items-center justify-center rounded-field border border-line-strong bg-surface px-4 text-sm font-medium text-ink transition hover:bg-canvas"
            >
              Back to BAG ID
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
