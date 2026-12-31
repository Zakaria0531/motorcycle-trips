"use client";

import { AnimatePresence, motion } from "framer-motion";
import { LoaderCircle, Pencil, Trash2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRides } from "@/hooks/useRides";
import { useRideWeather } from "@/hooks/useRideWeather";
import type { AppLocale } from "@/i18n/request";
import { intlLocaleFor } from "@/lib/locale-format";
import { getRideEntryLabel } from "@/lib/rideEntry";
import { computeRideStats } from "@/lib/stats";
import type { RideEntry } from "@/lib/types";
import { DEFAULT_WEATHER_ICON, WEATHER_ICONS } from "@/lib/weatherIcons";
import WeatherCredit from "./WeatherCredit";
import RouteThumbnail from "./RouteThumbnail";

// Staggers each card's *first* weather request by this many ms so a list
// full of rides with no cached weather yet (e.g. right after upgrading
// to a version that caches weather at all) doesn't fire a burst of
// simultaneous requests — one more request joins roughly every 200ms
// instead. Rides that already have cached weather skip the request
// entirely regardless of this delay.
const WEATHER_FETCH_STAGGER_MS = 200;

const ACTION_CLASS =
  "grid h-11 w-11 place-items-center rounded-lg text-neutral-400 transition hover:bg-white/8 disabled:cursor-default disabled:opacity-60";

const CARD_CLASS = "group relative block overflow-hidden rounded-2xl bg-surface";

// Guest-mode delete/rename resolve inside a single microtask (no real
// network call), and an `await` on an already-fast promise doesn't force
// a paint on its own — React can (and does) batch the pending-state
// update together with the eventual success/failure update into one
// commit, so "Deleting…" would otherwise never actually reach the
// screen. Awaiting a real animation frame first forces a paint in
// between, so the pending state is genuinely visible even when the
// underlying work is effectively instant. Costs one frame (~16ms),
// imperceptible against real (cloud) network latency.
function nextPaint(): Promise<void> {
  return new Promise((resolve) => requestAnimationFrame(() => resolve()));
}

interface RideCardProps {
  entry: RideEntry;
  index: number;
  isEditing: boolean;
  isSaving: boolean;
  isDeleting: boolean;
  draftName: string;
  onStartEditing: (entry: RideEntry) => void;
  onDraftNameChange: (value: string) => void;
  onCommitRename: () => void;
  onCancelEditing: () => void;
  onDelete: (id: string) => void;
  inputRef: React.RefObject<HTMLInputElement | null>;
}

function RideCard({
  entry,
  index,
  isEditing,
  isSaving,
  isDeleting,
  draftName,
  onStartEditing,
  onDraftNameChange,
  onCommitRename,
  onCancelEditing,
  onDelete,
  inputRef,
}: RideCardProps) {
  const t = useTranslations("rideLog");
  const locale = useLocale() as AppLocale;
  const intlLocale = intlLocaleFor(locale);
  const label = useMemo(
    () => getRideEntryLabel(entry, intlLocale, t("untitled")),
    [entry, intlLocale, t]
  );
  const stats = useMemo(() => computeRideStats(entry.ride, intlLocale), [entry.ride, intlLocale]);
  const weatherState = useRideWeather(
    entry.id,
    entry.ride,
    entry.weather,
    index * WEATHER_FETCH_STAGGER_MS
  );
  const weather = weatherState.status === "ready" ? weatherState.weather : null;
  const WeatherIcon =
    (weather?.weatherCode != null && WEATHER_ICONS[weather.weatherCode]) || DEFAULT_WEATHER_ICON;

  const picture = (
    <>
      <RouteThumbnail
        points={entry.ride.points}
        className={`mx-auto aspect-[4/3] w-full p-4 transition duration-700 ease-out group-hover:scale-105 ${isDeleting ? "opacity-30" : ""}`}
      />
      {/* Only once it's known: a card never shows a broken weather state. */}
      {weather && (
        <span className="absolute right-4 top-4 flex items-center gap-1.5 text-sm text-neutral-300">
          <WeatherIcon size={17} strokeWidth={1.75} />
          {weather.temperature != null ? Math.round(weather.temperature) : "—"}°C
        </span>
      )}
    </>
  );

  return (
    <motion.li
      layout="position"
      initial={{ opacity: 0, y: 28 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.92 }}
      transition={{ duration: 0.6, delay: Math.min(index, 8) * 0.05, ease: [0.16, 1, 0.3, 1] }}
      className={isDeleting ? "pointer-events-none" : ""}
    >
      {/* No link while renaming: a click there only means "done typing". */}
      {isEditing ? (
        <div className={CARD_CLASS}>{picture}</div>
      ) : (
        <Link
          href={`/ride/${entry.slug}`}
          aria-label={label}
          className={`${CARD_CLASS} transition-colors duration-500 hover:bg-surface-raised`}
        >
          {picture}
        </Link>
      )}

      <div className="mt-3 flex items-start gap-2">
        <div className="min-w-0 flex-1">
          {isEditing ? (
            <input
              ref={inputRef}
              type="text"
              aria-label={t("renameAria", { label })}
              value={draftName}
              disabled={isSaving}
              onChange={(e) => onDraftNameChange(e.target.value)}
              onBlur={onCommitRename}
              onKeyDown={(e) => {
                if (e.key === "Enter") onCommitRename();
                else if (e.key === "Escape") onCancelEditing();
              }}
              className="field"
            />
          ) : (
            <Link href={`/ride/${entry.slug}`} className="block truncate text-lg font-semibold text-neutral-100 transition hover:text-headlight">
              {label}
            </Link>
          )}
          <p className="mt-0.5 text-neutral-400">
            {isDeleting
              ? t("deleting")
              : t("statsLine", { distance: stats.distanceKm.toFixed(1), speed: stats.maxSpeedKmh.toFixed(0) })}
          </p>
        </div>
        <div className="flex shrink-0">
          {!isEditing && (
            <button
              type="button"
              onClick={() => onStartEditing(entry)}
              className={`${ACTION_CLASS} hover:text-headlight`}
              aria-label={t("renameAria", { label })}
              title={t("rename")}
            >
              <Pencil size={17} />
            </button>
          )}
          <button
            type="button"
            onClick={() => onDelete(entry.id)}
            disabled={isDeleting}
            className={`${ACTION_CLASS} hover:text-redline`}
            aria-label={t("deleteAria", { label })}
            title={t("delete")}
          >
            {isDeleting ? <LoaderCircle size={17} className="animate-spin" /> : <Trash2 size={17} />}
          </button>
        </div>
      </div>
    </motion.li>
  );
}

const GRID_CLASS = "mt-8 grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3";

// Same shape as a real card, so nothing jumps when the rides arrive.
function RideCardSkeleton() {
  return (
    <li aria-hidden="true" className="motion-safe:animate-pulse">
      <div className="aspect-[4/3] rounded-2xl bg-surface" />
      <div className="mt-4 h-5 w-3/5 rounded bg-surface" />
      <div className="mt-2 h-4 w-2/5 rounded bg-surface" />
    </li>
  );
}

export default function RidesLibrary() {
  const { rides, ridesLoading, deleteRide, renameRide } = useRides();
  const t = useTranslations("rideLog");
  const locale = useLocale() as AppLocale;
  const intlLocale = intlLocaleFor(locale);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState("");
  // Which row's rename commit is currently in flight — separate from
  // `editingId` because a rename in flight must keep the input visible
  // (and disabled) rather than immediately reverting to display mode the
  // way the old synchronous-looking commit did.
  const [savingId, setSavingId] = useState<string | null>(null);
  // A Set, not a single id: nothing stops a user from deleting more than
  // one row before the first delete's request has resolved, and each
  // one needs its own independent "Deleting…" state.
  const [deletingIds, setDeletingIds] = useState<Set<string>>(new Set());
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editingId) inputRef.current?.select();
  }, [editingId]);

  const startEditing = (r: RideEntry) => {
    setEditingId(r.id);
    setDraftName(getRideEntryLabel(r, intlLocale, t("untitled")));
  };

  const commitRename = async () => {
    // Disabling the input once saving starts blurs it (a disabled
    // element can't hold focus), which re-fires this same onBlur handler
    // — bail on that re-entrant call rather than double-submitting.
    if (!editingId || savingId === editingId) return;
    const id = editingId;
    const name = draftName;
    setSavingId(id);
    await nextPaint();
    const ok = await renameRide(id, name);
    // The user may have cancelled or moved on to editing a different row
    // while this request was in flight — only clear state that's still
    // actually referring to this commit.
    setSavingId((current) => (current === id ? null : current));
    if (ok) {
      setEditingId((current) => (current === id ? null : current));
    }
    // On failure the input just re-enables (isSaving -> false above) and
    // stays open with the attempted name still in it, so the user can
    // retry or press Escape to cancel — the error toast already
    // explained what went wrong.
  };

  const cancelEditing = () => setEditingId(null);

  const handleDelete = async (id: string) => {
    setDeletingIds((prev) => new Set(prev).add(id));
    await nextPaint();
    await deleteRide(id);
    // On success the ride is gone from `rides` by now and this row won't
    // render at all; on failure this re-enables its Delete button. Either
    // way the id no longer needs tracking.
    setDeletingIds((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  };

  // Only the first load: later reloads keep the cards in place.
  if (ridesLoading && rides.length === 0) {
    return (
      <div role="status" aria-label={t("loadingLabel")}>
        <h2 className="display text-5xl text-neutral-100 sm:text-6xl">{t("title")}</h2>
        <ul className={GRID_CLASS}>
          <RideCardSkeleton />
          <RideCardSkeleton />
          <RideCardSkeleton />
        </ul>
      </div>
    );
  }

  // The hero above already asks for a first ride.
  if (rides.length === 0) return null;

  return (
    <section>
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <h2 className="display text-5xl text-neutral-100 sm:text-6xl">{t("title")}</h2>
        <span className="text-neutral-400">{t("saved", { count: rides.length })}</span>
      </div>
      <ul className={GRID_CLASS}>
        <AnimatePresence mode="popLayout">
          {rides.map((r, index) => (
            <RideCard
              key={r.id}
              entry={r}
              index={index}
              isEditing={editingId === r.id}
              isSaving={savingId === r.id}
              isDeleting={deletingIds.has(r.id)}
              draftName={draftName}
              onStartEditing={startEditing}
              onDraftNameChange={setDraftName}
              onCommitRename={commitRename}
              onCancelEditing={cancelEditing}
              onDelete={handleDelete}
              inputRef={inputRef}
            />
          ))}
        </AnimatePresence>
      </ul>
      {rides.some((r) => r.weather) && <WeatherCredit className="mt-8 inline-block" />}
    </section>
  );
}
