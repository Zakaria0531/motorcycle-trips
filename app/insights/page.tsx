"use client";

import { motion } from "framer-motion";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { useMemo } from "react";
import RideCalendarHeatmap from "@/components/RideCalendarHeatmap";
import RidesOverTimeChart from "@/components/RidesOverTimeChart";
import StatTile from "@/components/StatTile";
import { useRides } from "@/hooks/useRides";
import type { AppLocale } from "@/i18n/request";
import { buildRideCalendar, computeInsights, type RideRecord } from "@/lib/insights";
import { intlLocaleFor } from "@/lib/locale-format";
import { getRideEntryLabel } from "@/lib/rideEntry";
import { formatDuration } from "@/lib/stats";

function RecordTile({
  label,
  record,
  format,
  unit,
  intlLocale,
  untitledFallback,
}: {
  label: string;
  record: RideRecord | null;
  format: (value: number) => string;
  unit?: string;
  intlLocale: string;
  untitledFallback: string;
}) {
  if (!record) return <StatTile label={label} value="—" />;

  return (
    <StatTile
      label={label}
      value={format(record.value)}
      unit={unit}
      caption={getRideEntryLabel(record.entry, intlLocale, untitledFallback)}
      href={`/ride/${record.entry.slug}`}
    />
  );
}

export default function InsightsPage() {
  const { rides, ridesLoading } = useRides();
  const t = useTranslations("insights");
  const tUnits = useTranslations("units");
  const tRideLog = useTranslations("rideLog");
  const intlLocale = intlLocaleFor(useLocale() as AppLocale);

  const tStats = useTranslations("statsDashboard");
  const { totals, records, overTime } = useMemo(
    () => computeInsights(rides, intlLocale, tStats("rideFallback")),
    [rides, intlLocale, tStats]
  );
  const calendarDays = useMemo(() => buildRideCalendar(rides, 12), [rides]);

  if (ridesLoading) {
    return (
      <main className="flex-1 px-4 pb-16 pt-10 sm:px-8 md:pt-14">
        <div className="mx-auto max-w-5xl py-24 text-center font-mono text-sm text-neutral-500">
          {t("loading")}
        </div>
      </main>
    );
  }

  if (rides.length === 0) {
    return (
      <main className="flex-1 px-4 pb-16 pt-10 sm:px-8 md:pt-14">
        <div className="mx-auto max-w-md py-24 text-center">
          <h1 className="font-display text-2xl font-semibold tracking-tight text-neutral-100">
            {t("emptyTitle")}
          </h1>
          <p className="mt-2 text-sm text-neutral-500">{t("emptySubtext")}</p>
          <Link
            href="/"
            className="mt-6 inline-block rounded-lg border border-border-subtle bg-surface-raised px-4 py-2 text-sm font-medium text-neutral-200 transition hover:text-white"
          >
            {t("uploadLink")}
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="flex-1 px-4 pb-16 pt-10 sm:px-8 md:pt-14">
      <div className="mx-auto max-w-5xl">
        <h1 className="font-display text-3xl font-semibold tracking-tight text-neutral-100 sm:text-4xl">
          {t("title")}
        </h1>
        <p className="mt-2 max-w-md text-sm leading-relaxed text-neutral-400">{t("subtitle")}</p>

        <motion.section
          className="mt-8"
          initial={{ opacity: 0, y: 10 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.4, ease: "easeOut" }}
        >
          <h2 className="font-display text-lg font-semibold tracking-wide text-neutral-200">
            {t("lifetimeTotals")}
          </h2>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
            <StatTile label={t("ridesLogged")} value={String(totals.rideCount)} />
            <StatTile label={t("distance")} value={totals.totalDistanceKm.toFixed(1)} unit="km" />
            <StatTile label={t("timeRidden")} value={formatDuration(totals.totalDurationSec)} />
          </div>
        </motion.section>

        <motion.section
          className="mt-10 border-t border-border-subtle pt-8"
          initial={{ opacity: 0, y: 10 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.4, ease: "easeOut" }}
        >
          <h2 className="font-display text-lg font-semibold tracking-wide text-neutral-200">
            {t("personalRecords")}
          </h2>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
            <RecordTile
              label={t("fastestSpeed")}
              record={records.fastestSpeed}
              format={(v) => v.toFixed(0)}
              unit={tUnits("kmh")}
              intlLocale={intlLocale}
              untitledFallback={tRideLog("untitled")}
            />
            <RecordTile
              label={t("deepestLeanLeft")}
              record={records.deepestLeanLeft}
              format={(v) => v.toFixed(0)}
              unit="deg"
              intlLocale={intlLocale}
              untitledFallback={tRideLog("untitled")}
            />
            <RecordTile
              label={t("deepestLeanRight")}
              record={records.deepestLeanRight}
              format={(v) => v.toFixed(0)}
              unit="deg"
              intlLocale={intlLocale}
              untitledFallback={tRideLog("untitled")}
            />
            <RecordTile
              label={t("longestByDistance")}
              record={records.longestByDistance}
              format={(v) => v.toFixed(1)}
              unit="km"
              intlLocale={intlLocale}
              untitledFallback={tRideLog("untitled")}
            />
            <RecordTile
              label={t("longestByDuration")}
              record={records.longestByDuration}
              format={(v) => formatDuration(v)}
              intlLocale={intlLocale}
              untitledFallback={tRideLog("untitled")}
            />
          </div>
        </motion.section>

        <section className="mt-10 border-t border-border-subtle pt-8">
          <h2 className="font-display text-lg font-semibold tracking-wide text-neutral-200">
            {t("rideFrequency")}
          </h2>
          <p className="mt-1 text-xs text-neutral-500">{t("rideFrequencySubtext")}</p>
          <div className="mt-4 rounded-lg border border-border-subtle bg-surface p-4">
            <RideCalendarHeatmap days={calendarDays} />
          </div>
        </section>

        <section className="mt-10 border-t border-border-subtle pt-8">
          <h2 className="font-display text-lg font-semibold tracking-wide text-neutral-200">
            {t("ridesOverTime")}
          </h2>
          <div className="mt-4 rounded-lg border border-border-subtle bg-surface p-4">
            {overTime.length > 0 ? (
              <RidesOverTimeChart points={overTime} />
            ) : (
              <p className="py-12 text-center text-sm text-neutral-500">{t("noDatedRides")}</p>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
