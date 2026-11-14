import Link from "next/link";
import { Backpack, Briefcase, ExternalLink, Luggage, MapPin, RotateCcw, TriangleAlert } from "lucide-react";
import { buttonClass, StatusBadge } from "@/components/ui";
import { one } from "@/lib/relations";
import { formatDate } from "@/lib/format";
import { LUGGAGE_TYPE_LABEL, type LuggageType, type TagListRow } from "@/lib/types";
import { setLostModeAction } from "@/app/actions/tags";

const icons: Record<LuggageType, typeof Luggage> = {
  suitcase: Luggage,
  backpack: Backpack,
  travel_bag: Briefcase,
  other: Luggage,
};

export function TagCard({ tag }: { tag: TagListRow }) {
  const luggage = one(tag.luggage_profiles);
  const lost = Boolean(luggage?.is_lost) || tag.status === "lost";
  const Icon = icons[luggage?.luggage_type ?? "suitcase"];
  const destination = [luggage?.destination_city, luggage?.destination_country].filter(Boolean).join(", ");

  return (
    <article className="card flex flex-col p-4 sm:p-5">
      <div className="flex items-start gap-3.5">
        <span
          className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl border ${
            lost ? "border-danger/20 bg-danger-soft text-danger" : "border-line bg-canvas text-ink"
          }`}
        >
          <Icon size={20} strokeWidth={1.7} aria-hidden />
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <h3 className="truncate text-[15px] font-semibold leading-snug">
              {luggage?.luggage_name ?? "Luggage profile"}
            </h3>
            <StatusBadge status={lost ? "lost" : tag.status} className="shrink-0" />
          </div>
          <p className="mt-1 text-xs text-muted">
            {LUGGAGE_TYPE_LABEL[luggage?.luggage_type ?? "suitcase"]}
            {destination ? ` · ${destination}` : ""}
          </p>
          {destination ? (
            <p className="mt-2 flex items-center gap-1 text-[11px] text-muted">
              <MapPin size={11} aria-hidden />
              {destination}
            </p>
          ) : null}
        </div>
      </div>

      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3.5">
        <span className="text-[11px] text-muted">Updated {formatDate(luggage?.updated_at ?? tag.updated_at)}</span>
        <div className="flex flex-wrap items-center gap-1.5">
          {luggage ? (
            <form action={setLostModeAction}>
              <input type="hidden" name="profileId" value={luggage.id} />
              <input type="hidden" name="isLost" value={lost ? "false" : "true"} />
              <button
                type="submit"
                className={buttonClass("ghost", "sm", "px-2.5 text-[12px]")}
                title={lost ? "Mark this luggage as recovered" : "Mark this luggage as lost"}
              >
                {lost ? <RotateCcw size={13} aria-hidden /> : <TriangleAlert size={13} aria-hidden />}
                {lost ? "Found" : "Lost"}
              </button>
            </form>
          ) : null}

          <Link
            href={`/b/${tag.token}`}
            target="_blank"
            rel="noreferrer"
            className={buttonClass("ghost", "sm", "px-2.5 text-[12px]")}
          >
            <ExternalLink size={13} aria-hidden />
            View
          </Link>
          <Link href={`/dashboard/tags/${tag.id}/edit`} className={buttonClass("secondary", "sm", "text-[12px]")}>
            Edit
          </Link>
        </div>
      </div>
    </article>
  );
}
