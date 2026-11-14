"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";

const items = [
  { href: "/dashboard", label: "Overview", exact: true },
  { href: "/dashboard/messages", label: "Inbox" },
  { href: "/dashboard/settings", label: "Settings" },
];

export function DashboardNav({ unread, admin }: { unread: number; admin: boolean }) {
  const pathname = usePathname();

  const links = admin ? [...items, { href: "/admin", label: "Admin", exact: false }] : items;

  return (
    <nav aria-label="Dashboard" className="shell flex gap-1 overflow-x-auto">
      {links.map((item) => {
        const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "relative inline-flex shrink-0 items-center gap-1.5 px-3 py-3 text-[13px] font-medium transition-colors",
              active ? "text-ink" : "text-muted hover:text-ink",
            )}
            aria-current={active ? "page" : undefined}
          >
            {item.label}
            {item.href === "/dashboard/messages" && unread > 0 ? (
              <span className="grid h-[18px] min-w-[18px] place-items-center rounded-full bg-accent px-1 text-[10px] font-semibold text-white">
                {unread > 9 ? "9+" : unread}
              </span>
            ) : null}
            {active ? <span className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-ink" /> : null}
          </Link>
        );
      })}
    </nav>
  );
}
