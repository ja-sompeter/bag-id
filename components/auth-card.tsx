import Link from "next/link";
import type { ReactNode } from "react";

export function AuthCard({
  title,
  body,
  children,
  footer,
}: {
  title: string;
  body: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="w-full max-w-[430px]">
      <div className="card px-6 py-8 sm:px-8">
        <h1 className="text-[25px] font-semibold leading-tight">{title}</h1>
        <p className="mt-2 text-[13.5px] leading-relaxed text-muted">{body}</p>
        <div className="mt-7">{children}</div>
      </div>
      {footer ? <div className="mt-5 text-center text-[13px] text-muted">{footer}</div> : null}
      <p className="mt-8 text-center text-[11px] leading-relaxed text-muted">
        By continuing you agree to our{" "}
        <Link href="/terms" className="underline underline-offset-4 hover:text-ink">
          Terms
        </Link>{" "}
        and{" "}
        <Link href="/privacy" className="underline underline-offset-4 hover:text-ink">
          Privacy Policy
        </Link>
        .
      </p>
    </div>
  );
}
