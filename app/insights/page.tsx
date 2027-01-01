"use client";

import { motion, useReducedMotion } from "framer-motion";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import NoRides from "@/components/NoRides";
import PageHeader from "@/components/PageHeader";
import PageStatus from "@/components/PageStatus";
import Reveal from "@/components/Reveal";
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
  type AchievementStats,
} from "@/lib/achievements";
import { loadBike } from "@/lib/bike-cloud";
import { buildRideCalendar, computeInsights, computeWeatherAchievementFlags, type RideRecord } from "@/lib/insights";
import { intlLocaleFor } from "@/lib/locale-format";
import { getRideEntryLabel } from "@/lib/rideEntry";
import { computeRideFeats } from "@/lib/rideFeats";
import { formatDuration } from "@/lib/stats";

const HEADING_CLASS = "display text-4xl text-neutral-100 sm:text-5xl";

function RecordTile({
  label,
  record,
  format,
  unit,
  size,
}: {
  label: string;
  record: RideRecord | null;
  format: (value: number) => string;
  unit?: string;
  size?: "md" | "lg";
}) {
  const tRideLog = useTranslations("rideLog");
  const intlLocale = intlLocaleFor(useLocale() as AppLocale);
  if (!record) return <StatTile label={label} value="—" size={size} />;
  return (
    <StatTile
      label={label}
      value={record.value}
      format={format}
      unit={unit}
      size={size}
      caption={getRideEntryLabel(record.entry, intlLocale, tRideLog("untitled"))}
      href={`/ride/${record.entry.slug}`}
    />
  );
}

/** Everything about a badge is always visible: nothing hides in a tooltip,
 * which touch screens don't have. The ring is the progress towards it. */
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
  const reduce = useReducedMotion();
  const { achieved, progress, currentValue, targetValue } = getAchievementStatus(achievement, stats);
  const Icon = achievement.icon;
  // "No bike yet" isn't partly done, so it gets a link instead of a count.
  const lockedBike = achievement.id === "bonded" && !achieved;

  return (
    <li className="flex items-center gap-4">
      <span
        className={`relative grid h-[4.5rem] w-[4.5rem] shrink-0 place-items-center rounded-full ${
          achieved ? "text-headlight shadow-[0_0_2rem_-0.4rem_rgb(255_227_179/0.55)]" : "text-neutral-500"
        }`}
      >
        <svg viewBox="0 0 72 72" fill="none" className="absolute inset-0 -rotate-90" aria-hidden="true">
          <circle cx={36} cy={36} r={33} stroke="var(--surface-raised)" strokeWidth={4} />
          {progress > 0 && (
            <motion.circle
              cx={36}
              cy={36}
              r={33}
              stroke={achieved ? "var(--headlight)" : "var(--slow)"}
              strokeWidth={4}
              strokeLinecap="round"
              initial={{ pathLength: reduce ? progress : 0 }}
              whileInView={{ pathLength: progress }}
              viewport={{ once: true }}
              transition={{ duration: 1.4, ease: [0.16, 1, 0.3, 1] }}
            />
          )}
        </svg>
        <Icon size={27} strokeWidth={1.75} aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <h4 className={`font-semibold ${achieved ? "text-neutral-100" : "text-neutral-300"}`}>
          {t(`items.${achievement.id}.title`)}
        </h4>
        <p className="text-sm leading-snug text-neutral-400">
          {lockedBike
            ? t.rich("items.bonded.lockedMessage", {
                link: (chunks) => (
                  <Link href="/my-bike" className="link">
                    {chunks}
                  </Link>
                ),
              })
            : t(`items.${achievement.id}.description`)}
        </p>
        {!lockedBike && (
          <p className={`mt-0.5 text-sm ${achieved ? "text-headlight" : "text-neutral-400"}`}>
            {achieved
              ? t("unlocked")
              : t(`progress.${achievement.progress ?? achievement.category}`, {
                  current: numberFormat.format(Math.floor(currentValue)),
                  target: numberFormat.format(targetValue),
                  unit: tUnits("kmh"),
                })}
          </p>
        )}
      </div>
    </li>
  );
}

/** Also shown before the first ride: with no rides every stat is zero, so
 * each badge simply renders locked. */
function AchievementsSection({ stats }: { stats: AchievementStats }) {
  const t = useTranslations("insights.achievements");
  const intlLocale = intlLocaleFor(useLocale() as AppLocale);
  const numberFormat = useMemo(() => new Intl.NumberFormat(intlLocale), [intlLocale]);
  const unlocked = ACHIEVEMENTS.filter((a) => getAchievementStatus(a, stats).achieved).length;

  return (
    <section>
      <Reveal className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <h2 className={HEADING_CLASS}>{t("title")}</h2>
        <span className="text-neutral-400">{t("unlockedCount", { count: unlocked, total: ACHIEVEMENTS.length })}</span>
      </Reveal>
      <div className="mt-8">
        {ACHIEVEMENT_CATEGORIES.map((category) => (
          <Reveal key={category} className="grid gap-x-8 gap-y-5 border-t border-border-subtle py-7 lg:grid-cols-[11rem_1fr]">
            <h3 className="text-lg font-semibold text-neutral-200">{t(`categories.${category}`)}</h3>
            <ul className="grid gap-x-8 gap-y-7 sm:grid-cols-2 xl:grid-cols-3">
              {ACHIEVEMENTS.filter((a) => a.category === category).map((achievement) => (
                <AchievementBadge
                  key={achievement.id}
                  achievement={achievement}
                  stats={stats}
                  numberFormat={numberFormat}
                />
              ))}
            </ul>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

export default function InsightsPage() {
  const { rides, ridesLoading, user } = useRides();
  const t = useTranslations("insights");
  const tUnits = useTranslations("units");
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
  const feats = useMemo(() => computeRideFeats(rides), [rides]);
  // Naturally all-zero/false when `rides` is empty and hasBike is false
  // (the guest/no-bike default), which is exactly the "every achievement
  // locked" state the zero-rides branch below wants — no separate
  // empty-state handling needed in the achievements themselves.
  const achievementStats = useMemo(
    () => buildAchievementStats(totals, records, weatherFlags, hasBike, feats),
    [totals, records, weatherFlags, hasBike, feats]
  );

  if (ridesLoading || !bikeStatusLoaded) {
    return (
      <main className="flex-1">
        <PageStatus>{t("loading")}</PageStatus>
      </main>
    );
  }

  if (rides.length === 0) {
    return (
      <main className="flex-1 overflow-x-clip">
        <div className="mx-auto max-w-[90rem] px-5 pb-24 sm:px-8">
          <NoRides title={t("emptyTitle")} body={t("emptySubtext")} action={t("uploadLink")} />
          <AchievementsSection stats={achievementStats} />
        </div>
      </main>
    );
  }

  return (
    <main className="flex-1">
      <div className="mx-auto max-w-[90rem] space-y-24 px-5 pb-24 sm:px-8">
        <div>
          <PageHeader title={t("title")}>{t("subtitle")}</PageHeader>
          <Reveal delay={0.1} className="mt-14">
            <h2 className="sr-only">{t("lifetimeTotals")}</h2>
            <div className="grid gap-x-8 gap-y-10 sm:grid-cols-3">
              <StatTile size="lg" label={t("distance")} value={totals.totalDistanceKm} format={(v) => v.toFixed(1)} unit="km" />
              <StatTile size="lg" label={t("timeRidden")} value={totals.totalDurationSec} format={formatDuration} />
              <StatTile size="lg" label={t("ridesLogged")} value={totals.rideCount} format={(v) => v.toFixed(0)} />
            </div>
          </Reveal>
        </div>

        <Reveal>
          <h2 className={HEADING_CLASS}>{t("personalRecords")}</h2>
          <div className="mt-8 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-6 [&>*]:lg:col-span-2 [&>*:nth-child(-n+2)]:lg:col-span-3">
            <RecordTile size="lg" label={t("fastestSpeed")} record={records.fastestSpeed} format={(v) => v.toFixed(0)} unit={tUnits("kmh")} />
            <RecordTile size="lg" label={t("longestByDistance")} record={records.longestByDistance} format={(v) => v.toFixed(1)} unit="km" />
            <RecordTile label={t("deepestLeanLeft")} record={records.deepestLeanLeft} format={(v) => `${v.toFixed(0)}°`} />
            <RecordTile label={t("deepestLeanRight")} record={records.deepestLeanRight} format={(v) => `${v.toFixed(0)}°`} />
            <RecordTile label={t("longestByDuration")} record={records.longestByDuration} format={formatDuration} />
          </div>
        </Reveal>

        <Reveal>
          <h2 className={HEADING_CLASS}>{t("rideFrequency")}</h2>
          <p className="mt-3 text-neutral-400">{t("rideFrequencySubtext")}</p>
          <div className="mt-8">
            <RideCalendarHeatmap days={calendarDays} />
          </div>
        </Reveal>

        <Reveal>
          <h2 className={HEADING_CLASS}>{t("ridesOverTime")}</h2>
          <div className="mt-8">
            {overTime.length > 0 ? (
              <RidesOverTimeChart points={overTime} />
            ) : (
              <p className="text-neutral-400">{t("noDatedRides")}</p>
            )}
          </div>
        </Reveal>

        <AchievementsSection stats={achievementStats} />
      </div>
    </main>
  );
}
