"use client";

import { motion } from "framer-motion";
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
import RouteThumbnail from "./RouteThumbnail";

// Staggers each row's *first* weather request by this many ms so a list
// full of rides with no cached weather yet (e.g. right after upgrading
// to a version that caches weather at all) doesn't fire a burst of
// simultaneous requests — one more request joins roughly every 200ms
// instead. Rides that already have cached weather skip the request
// entirely regardless of this delay.
const WEATHER_FETCH_STAGGER_MS = 200;

// Generous tap padding below sm: (44px is the standard minimum touch
// target) collapses to the original compact desktop padding at sm: and
// up, where these are mouse-hover targets, not touch ones. The visible
// button (text-only, no background) stays the same size either way —
// only the invisible hit area grows.
const ACTION_BUTTON_CLASS =
  "shrink-0 rounded px-3 py-3.5 text-xs text-neutral-500 transition disabled:cursor-default disabled:opacity-50 sm:px-1.5 sm:py-1";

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

interface RideRowProps {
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

function RideRow({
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
}: RideRowProps) {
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

  const statsLine = (
    <span className="mt-0.5 flex w-full items-center gap-1.5">
      <span className="min-w-0 truncate font-mono text-xs text-neutral-500">
        {t("statsLine", { distance: stats.distanceKm.toFixed(1), speed: stats.maxSpeedKmh.toFixed(0) })}
      </span>
      {/* Only shown once fetched — omitted (not a placeholder or error
          note) while loading, errored, or unavailable, so a dense list
          row never shows a broken/empty weather state. */}
      {weather && (
        <span className="flex shrink-0 items-center gap-1 font-mono text-xs text-neutral-500">
          <span>·</span>
          <WeatherIcon size={12} strokeWidth={2} />
          <span>{weather.temperature != null ? Math.round(weather.temperature) : "—"}°C</span>
        </span>
      )}
    </span>
  );

  return (
    <li
      className={`flex flex-col gap-2 rounded-lg border border-border-subtle bg-surface p-2.5 transition hover:border-accent/40 sm:flex-row sm:items-center sm:gap-3 ${
        isDeleting ? "pointer-events-none opacity-50" : ""
      }`}
    >
      {isEditing ? (
        // A plain (non-link) container while editing — an <input> is
        // interactive content and isn't valid nested inside an <a>, and
        // clicking to edit a name shouldn't also trigger navigation.
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <RouteThumbnail points={entry.ride.points} size={48} />
          <input
            ref={inputRef}
            type="text"
            value={draftName}
            disabled={isSaving}
            onChange={(e) => onDraftNameChange(e.target.value)}
            onBlur={onCommitRename}
            onKeyDown={(e) => {
              if (e.key === "Enter") onCommitRename();
              else if (e.key === "Escape") onCancelEditing();
            }}
            className="min-w-0 flex-1 truncate rounded border border-border-subtle bg-transparent px-1.5 py-1 text-sm text-neutral-200 transition disabled:opacity-50"
          />
        </div>
      ) : (
        // The whole card (thumbnail included) is one link to the ride —
        // Rename/Delete below are siblings of this <a>, not descendants,
        // so nothing interactive ends up nested inside it.
        <Link
          href={`/ride/${entry.slug}`}
          className="group flex min-w-0 flex-1 items-center gap-3"
        >
          <RouteThumbnail points={entry.ride.points} size={48} />
          {/* items-start on this flex-col wrapper makes children
              shrink-to-fit by default, which silently defeats truncate —
              w-full forces the label to actually take the wrapper's
              (already width-constrained) box so overflow-hidden/ellipsis
              has something to clip against. */}
          <div className="flex min-w-0 flex-1 flex-col items-start text-left">
            <span className="block w-full truncate text-sm font-medium text-neutral-200 transition group-hover:text-accent">
              {label}
            </span>
            {statsLine}
          </div>
        </Link>
      )}

      <div className="flex shrink-0 items-center gap-3 self-end sm:self-auto">
        {!isEditing && (
          <button
            type="button"
            onClick={() => onStartEditing(entry)}
            className={`${ACTION_BUTTON_CLASS} hover:text-accent`}
            aria-label={t("renameAria", { label })}
          >
            {t("rename")}
          </button>
        )}
        <button
          type="button"
          onClick={() => onDelete(entry.id)}
          disabled={isDeleting}
          className={`${ACTION_BUTTON_CLASS} hover:text-redline`}
          aria-label={t("deleteAria", { label })}
        >
          {isDeleting ? t("deleting") : t("delete")}
        </button>
      </div>
    </li>
  );
}

// Mirrors RideRow's real layout (48px thumbnail + title line + stats
// line) so the loading state doesn't jump around once real rows land.
// motion-safe: only (never bare animate-pulse) so prefers-reduced-motion
// gets a static, dimmed placeholder instead of a pulsing one.
function RideRowSkeleton() {
  return (
    <li
      aria-hidden="true"
      className="flex flex-col gap-2 rounded-lg border border-border-subtle bg-surface p-2.5 sm:flex-row sm:items-center sm:gap-3"
    >
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <div className="h-12 w-12 shrink-0 rounded-md border border-border-subtle bg-surface-raised opacity-60 motion-safe:animate-pulse" />
        <div className="flex min-w-0 flex-1 flex-col gap-2 py-0.5">
          <div className="h-3.5 w-2/5 rounded bg-surface-raised opacity-60 motion-safe:animate-pulse" />
          <div className="h-3 w-3/5 rounded bg-surface-raised opacity-60 motion-safe:animate-pulse" />
        </div>
      </div>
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

  if (ridesLoading) {
    return (
      <div role="status" aria-label={t("loadingLabel")}>
        <div className="mb-3 flex items-baseline justify-between border-b border-border-subtle pb-2">
          <h2 className="font-display text-lg font-semibold tracking-wide text-neutral-200">
            {t("title")}
          </h2>
        </div>
        <ul className="space-y-2">
          <RideRowSkeleton />
          <RideRowSkeleton />
          <RideRowSkeleton />
        </ul>
      </div>
    );
  }

  // Genuinely zero rides once loading has settled — the hero above
  // already prompts "drop a ride here", so no separate empty state is
  // needed for this section specifically.
  if (rides.length === 0) return null;

  return (
    // whileInView (not animate/mount) — this section sits below the hero
    // and upload zone, not necessarily the first thing seen, and should
    // only reveal once, the first time it's actually scrolled into view.
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.4, ease: "easeOut" }}
    >
      <div className="mb-3 flex items-baseline justify-between border-b border-border-subtle pb-2">
        <h2 className="font-display text-lg font-semibold tracking-wide text-neutral-200">
          {t("title")}
        </h2>
        <span className="font-mono text-xs text-neutral-500">
          {t("saved", { count: rides.length })}
        </span>
      </div>
      <ul className="space-y-2">
        {rides.map((r, index) => (
          <RideRow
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
      </ul>
    </motion.div>
  );
}
