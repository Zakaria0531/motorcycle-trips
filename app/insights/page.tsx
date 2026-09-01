"use client";

import { motion } from "framer-motion";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import RideCalendarHeatmap from "@/components/RideCalendarHeatmap";
import RidesOverTimeChart from "@/components/RidesOverTimeChart";
import StatTile from "@/components/StatTile";
import { useRides } from "@/hooks/useRides";
import type { AppLocale } from "@/i18n/request";
import {
  ACHIEVEMENT_CATEGORIES,
  ACHIEVEMENTS,
  buildAchievementStats,
  getAchievementStatus,
  type Achievement,
  type AchievementCategory,
  type AchievementStats,
} from "@/lib/achievements";
import { loadBike } from "@/lib/bike-cloud";
import { buildRideCalendar, computeInsights, computeWeatherAchievementFlags, type RideRecord } from "@/lib/insights";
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

function AchievementBadge({
  achievement,
  stats,
  numberFormat,
}: {
  achievement: Achievement;
  stats: AchievementStats;
  numberFormat: Intl.NumberFormat;
}) {
  const t = useTranslations("insights.achievements");
  const tUnits = useTranslations("units");
  const { achieved, progress, currentValue, targetValue } = getAchievementStatus(achievement, stats);

  // Always rendered now — mobile has no hover, so a title-attribute
  // tooltip (the previous approach) was invisible to touch users. See
  // below for where it's placed relative to the progress indicator.
  const description = (
    <span className="text-[10px] leading-snug text-neutral-500">
      {t(`items.${achievement.id}.description`)}
    </span>
  );

  return (
    <div
      className={`flex flex-col items-center gap-1 rounded-lg border p-3 text-center transition ${
        achieved ? "border-accent/50 bg-accent/5" : "border-border-subtle bg-surface"
      }`}
    >
      <span aria-hidden="true" className={`text-3xl ${achieved ? "" : "grayscale opacity-40"}`}>
        {achievement.emoji}
      </span>
      <span
        className={`text-xs font-medium leading-tight ${achieved ? "text-neutral-100" : "text-neutral-500"}`}
      >
        {t(`items.${achievement.id}.title`)}
      </span>
      {achieved ? (
        <>
          <span className="text-[10px] font-medium uppercase tracking-wide text-accent">
            {t("unlocked")}
          </span>
          {description}
        </>
      ) : achievement.id === "bonded" ? (
        // Bonded's locked state is descriptive text with a link instead of
        // the usual progress bar — there's nothing partial about "no bike
        // yet", so a 0/1 progress bar would read oddly here. That text
        // already is the always-visible explanation this card needs, so
        // no separate description line is added on top of it.
        <span className="text-[10px] leading-snug text-neutral-500">
          {t.rich("items.bonded.lockedMessage", {
            link: (chunks) => (
              <Link href="/my-bike" className="font-medium text-accent hover:underline">
                {chunks}
              </Link>
            ),
          })}
        </span>
      ) : (
        <>
          <div className="mt-0.5 h-1 w-full max-w-16 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-neutral-500"
              style={{ width: `${progress * 100}%` }}
            />
          </div>
          <span className="font-mono text-[10px] text-neutral-500">
            {t(`progress.${achievement.category}`, {
              current: numberFormat.format(Math.round(currentValue)),
              target: numberFormat.format(Math.round(targetValue)),
              unit: tUnits("kmh"),
            })}
          </span>
          {description}
        </>
      )}
    </div>
  );
}

function AchievementCategoryGroup({
  category,
  stats,
  numberFormat,
}: {
  category: AchievementCategory;
  stats: AchievementStats;
  numberFormat: Intl.NumberFormat;
}) {
  const t = useTranslations("insights.achievements");
  const items = ACHIEVEMENTS.filter((a) => a.category === category);

  return (
    <div>
      <h3 className="text-xs font-medium uppercase tracking-wide text-neutral-500">
        {t(`categories.${category}`)}
      </h3>
      <div className="mt-2 grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-5">
        {items.map((achievement) => (
          <AchievementBadge
            key={achievement.id}
            achievement={achievement}
            stats={stats}
            numberFormat={numberFormat}
          />
        ))}
      </div>
    </div>
  );
}

/** Shown both on the normal Insights page and in the zero-rides empty
 * state — buildAchievementStats naturally comes out all-zero when there
 * are no rides, so every badge renders locked with 0 progress rather
 * than the section needing a separate empty-state branch of its own. */
function AchievementsSection({
  stats,
  intlLocale,
}: {
  stats: AchievementStats;
  intlLocale: string;
}) {
  const t = useTranslations("insights.achievements");
  const numberFormat = useMemo(() => new Intl.NumberFormat(intlLocale), [intlLocale]);

  return (
    <motion.section
      className="mt-10 border-t border-border-subtle pt-8"
      initial={{ opacity: 0, y: 10 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.4, ease: "easeOut" }}
    >
      <h2 className="font-display text-lg font-semibold tracking-wide text-neutral-200">
        {t("title")}
      </h2>
      <p className="mt-1 text-xs text-neutral-500">{t("subtitle")}</p>
      <div className="mt-4 space-y-6">
        {ACHIEVEMENT_CATEGORIES.map((category) => (
          <AchievementCategoryGroup
            key={category}
            category={category}
            stats={stats}
            numberFormat={numberFormat}
          />
        ))}
      </div>
    </motion.section>
  );
}

export default function InsightsPage() {
  const { rides, ridesLoading, user } = useRides();
  const t = useTranslations("insights");
  const tUnits = useTranslations("units");
  const tRideLog = useTranslations("rideLog");
  const intlLocale = intlLocaleFor(useLocale() as AppLocale);

  // Fetched alongside the rest of the page's data (folded into the same
  // `ridesLoading`-style gate below) so "Bonded" resolves together with
  // everything else instead of popping in late behind its own spinner.
  // Guests (no `user`) never have a bike row — skip the fetch, resolve
  // immediately. A fetch failure is treated the same as "no bike yet"
  // (locked achievement, not a page-level error) since this is a single
  // decorative badge, not core page content.
  const [hasBike, setHasBike] = useState(false);
  const [bikeStatusLoaded, setBikeStatusLoaded] = useState(false);
  useEffect(() => {
    if (!user) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setHasBike(false);
      setBikeStatusLoaded(true);
      return;
    }
    let active = true;
    setBikeStatusLoaded(false);
    loadBike()
      .then((bike) => {
        if (active) setHasBike(bike != null);
      })
      .catch(() => {
        if (active) setHasBike(false);
      })
      .finally(() => {
        if (active) setBikeStatusLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [user]);

  const tStats = useTranslations("statsDashboard");
  const { totals, records, overTime } = useMemo(
    () => computeInsights(rides, intlLocale, tStats("rideFallback")),
    [rides, intlLocale, tStats]
  );
  const calendarDays = useMemo(() => buildRideCalendar(rides, 12), [rides]);
  const weatherFlags = useMemo(() => computeWeatherAchievementFlags(rides), [rides]);
  // Naturally all-zero/false when `rides` is empty and hasBike is false
  // (the guest/no-bike default), which is exactly the "every achievement
  // locked" state the zero-rides branch below wants — no separate
  // empty-state handling needed in the achievements themselves.
  const achievementStats = useMemo(
    () => buildAchievementStats(totals, records, weatherFlags, hasBike),
    [totals, records, weatherFlags, hasBike]
  );

  if (ridesLoading || !bikeStatusLoaded) {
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
        <div className="mx-auto max-w-5xl">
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
          <AchievementsSection stats={achievementStats} intlLocale={intlLocale} />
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

        <AchievementsSection stats={achievementStats} intlLocale={intlLocale} />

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
