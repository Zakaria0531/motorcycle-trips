"use client";

import { motion } from "framer-motion";
import { useLocale, useTranslations } from "next-intl";
import type { AppLocale } from "@/i18n/request";
import { routeColorForId } from "@/lib/colorScale";
import { intlLocaleFor } from "@/lib/locale-format";
import { getRideEntryLabel } from "@/lib/rideEntry";
import type { RideEntry } from "@/lib/types";

interface RideVisibilityListProps {
  rides: RideEntry[];
  hiddenIds: Set<string>;
  onToggle: (id: string) => void;
}

export default function RideVisibilityList({ rides, hiddenIds, onToggle }: RideVisibilityListProps) {
  const t = useTranslations("rideLog");
  const intlLocale = intlLocaleFor(useLocale() as AppLocale);
  return (
    <motion.ul
      className="space-y-2"
      initial={{ opacity: 0, y: 10 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.4, ease: "easeOut" }}
    >
      {rides.map((entry) => {
        const visible = !hiddenIds.has(entry.id);
        return (
          <li key={entry.id}>
            <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-border-subtle bg-surface p-2.5 transition hover:border-accent/40">
              <input
                type="checkbox"
                checked={visible}
                onChange={() => onToggle(entry.id)}
                className="h-4 w-4 shrink-0 accent-accent"
              />
              {/* Same routeColorForId(entry.id) the map itself uses, so
                  this swatch always matches the rendered route exactly. */}
              <span
                aria-hidden="true"
                className="h-3 w-3 shrink-0 rounded-full"
                style={{ backgroundColor: routeColorForId(entry.id) }}
              />
              <span className="min-w-0 flex-1 truncate text-sm text-neutral-200">
                {getRideEntryLabel(entry, intlLocale, t("untitled"))}
              </span>
            </label>
          </li>
        );
      })}
    </motion.ul>
  );
}
