import Link from "next/link";
import { Nfc } from "lucide-react";
import { cn } from "@/lib/cn";

export function Logo({
  href = "/",
  tone = "ink",
  className,
}: {
  href?: string;
  tone?: "ink" | "light";
  className?: string;
}) {
  return (
    <Link
      href={href}
      aria-label="BAG ID home"
      className={cn("inline-flex items-center gap-2.5 rounded-md", className)}
    >
      <span
        className={cn(
          "grid h-8 w-8 place-items-center rounded-[10px]",
          tone === "ink" ? "bg-ink text-white" : "bg-white text-ink",
        )}
      >
        <Nfc size={17} strokeWidth={2.2} aria-hidden />
      </span>
      <span
        className={cn(
          "font-display text-[15px] font-semibold tracking-[0.14em]",
          tone === "ink" ? "text-ink" : "text-white",
        )}
      >
        BAG ID
      </span>
    </Link>
  );
}
