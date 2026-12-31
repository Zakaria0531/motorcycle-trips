"use client";

import { Check } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import type { AppLocale } from "@/i18n/request";
import { routeColorForId } from "@/lib/colorScale";
import { intlLocaleFor } from "@/lib/locale-format";
import { getRideEntryLabel } from "@/lib/rideEntry";
import type { RideEntry } from "@/lib/types";

interface RideVisibilityListProps {
  rides: RideEntry[];
  hiddenIds: Set<string>;
  onToggle: (id: string) => void;
  activeId: string | null;
  onActiveChange: (id: string | null) => void;
}

/** The map's legend: the checkbox shows or hides a route in its own colour,
 * the name opens the ride. */
export default function RideVisibilityList({
  rides,
  hiddenIds,
  onToggle,
  activeId,
  onActiveChange,
}: RideVisibilityListProps) {
  const t = useTranslations("rideLog");
  const tMap = useTranslations("map");
  const intlLocale = intlLocaleFor(useLocale() as AppLocale);
  return (
    <ul>
      {rides.map((entry) => {
        const visible = !hiddenIds.has(entry.id);
        const label = getRideEntryLabel(entry, intlLocale, t("untitled"));
        return (
          <li
            key={entry.id}
            onPointerEnter={() => onActiveChange(visible ? entry.id : null)}
            onPointerLeave={() => onActiveChange(null)}
            className={`flex items-center gap-1 rounded-lg transition-colors ${activeId === entry.id ? "bg-white/8" : ""}`}
          >
            <label className="relative grid h-11 w-11 shrink-0 cursor-pointer place-items-center">
              <input
                type="checkbox"
                aria-label={tMap("show", { label })}
                checked={visible}
                onChange={() => onToggle(entry.id)}
                className="peer absolute inset-0 cursor-pointer opacity-0"
              />
              <span
                aria-hidden="true"
                className="grid h-5 w-5 place-items-center rounded-md border-2 text-[#1a1710] transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-headlight"
                style={{
                  borderColor: routeColorForId(entry.id),
                  backgroundColor: visible ? routeColorForId(entry.id) : "transparent",
                }}
              >
                {visible && <Check size={14} strokeWidth={3.5} />}
              </span>
            </label>
            <Link
              href={`/ride/${entry.slug}`}
              className={`min-w-0 flex-1 truncate py-2.5 pr-3 transition ${visible ? "text-neutral-100" : "text-neutral-500"} hover:text-headlight`}
            >
              {label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
