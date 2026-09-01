import { computeRideStats } from "./stats";
import type { RideEntry } from "./types";
import { CLEAR_WEATHER_CODES, RAIN_WEATHER_CODES } from "./weatherIcons";

// Computing full per-ride stats for every saved ride, every time this page
// loads, is fine at personal scale (a handful to dozens of rides). If this
// ever needs to scale to hundreds+ of rides, the fix is precomputed summary
// columns (distance/duration/max speed/etc.) on the `rides` table, written
// once at save time instead of recomputed here — not needed yet.

export interface LifetimeTotals {
  rideCount: number;
  totalDistanceKm: number;
  totalDurationSec: number;
}

export interface RideRecord {
  value: number;
  entry: RideEntry;
}

export interface PersonalRecords {
  fastestSpeed: RideRecord | null;
  deepestLeanLeft: RideRecord | null;
  deepestLeanRight: RideRecord | null;
  longestByDistance: RideRecord | null;
  longestByDuration: RideRecord | null;
  maxPeakAccel: RideRecord | null;
}

export interface RideOverTimePoint {
  slug: string;
  label: string;
  epochMs: number;
  distanceKm: number;
}

export interface CalendarDay {
  /** YYYY-MM-DD */
  date: string;
  rideCount: number;
  distanceKm: number;
}

/** One pass over every ride, computing stats once and reusing them for
 * totals, records, and the over-time series — rather than recomputing
 * per-ride stats three separate times. */
export function computeInsights(rides: RideEntry[], locale: string, rideFallback: string) {
  const totals: LifetimeTotals = {
    rideCount: rides.length,
    totalDistanceKm: 0,
    totalDurationSec: 0,
  };

  const records: PersonalRecords = {
    fastestSpeed: null,
    deepestLeanLeft: null,
    deepestLeanRight: null,
    longestByDistance: null,
    longestByDuration: null,
    maxPeakAccel: null,
  };

  const overTime: RideOverTimePoint[] = [];

  const updateRecord = (
    current: RideRecord | null,
    value: number,
    entry: RideEntry
  ): RideRecord | null => (current === null || value > current.value ? { value, entry } : current);

  for (const entry of rides) {
    const stats = computeRideStats(entry.ride, locale);

    totals.totalDistanceKm += stats.distanceKm;
    totals.totalDurationSec += stats.durationSec;

    records.fastestSpeed = updateRecord(records.fastestSpeed, stats.maxSpeedKmh, entry);
    records.deepestLeanLeft = updateRecord(records.deepestLeanLeft, stats.maxLeanLeftDeg, entry);
    records.deepestLeanRight = updateRecord(records.deepestLeanRight, stats.maxLeanRightDeg, entry);
    records.longestByDistance = updateRecord(records.longestByDistance, stats.distanceKm, entry);
    records.longestByDuration = updateRecord(records.longestByDuration, stats.durationSec, entry);
    records.maxPeakAccel = updateRecord(records.maxPeakAccel, stats.maxPeakAccel, entry);

    const epochMs = entry.ride.metadata.recordingEpochMs;
    if (epochMs != null) {
      overTime.push({
        slug: entry.slug,
        label: stats.rideDate ?? rideFallback,
        epochMs,
        distanceKm: stats.distanceKm,
      });
    }
  }

  overTime.sort((a, b) => a.epochMs - b.epochMs);

  return { totals, records, overTime };
}

export interface WeatherAchievementFlags {
  hasRain: boolean;
  hasClear: boolean;
  hasCold: boolean;
}

/** "Cached weather indicates cold" threshold, °C. */
const COLD_THRESHOLD_C = 5;

/** Cheap metadata-only pass (not a raw-ride-data recompute — `weather` is
 * already cached per RideEntry, fetched lazily the first time a ride is
 * opened; see hooks/useRideWeather.ts). Rides never opened simply have no
 * cached weather and are skipped, not treated as a failure. Reuses the
 * same rain/clear code classification as the rest of the app's weather
 * display (see lib/weatherIcons.ts) rather than re-deriving one. */
export function computeWeatherAchievementFlags(rides: RideEntry[]): WeatherAchievementFlags {
  let hasRain = false;
  let hasClear = false;
  let hasCold = false;

  for (const entry of rides) {
    const weather = entry.weather;
    if (!weather) continue;
    if (weather.weatherCode != null && RAIN_WEATHER_CODES.has(weather.weatherCode)) hasRain = true;
    if (weather.weatherCode != null && CLEAR_WEATHER_CODES.has(weather.weatherCode)) hasClear = true;
    if (weather.temperature != null && weather.temperature < COLD_THRESHOLD_C) hasCold = true;
  }

  return { hasRain, hasClear, hasCold };
}

/** YYYY-MM-DD in the given timezone (or the runtime's local timezone if
 * null/invalid) — used as the calendar bucket key so a ride lands on the
 * same day it's displayed as elsewhere in the app (formatRideDate uses the
 * same timezone). en-CA formats dates as YYYY-MM-DD, which is why it's
 * used here purely as a formatting trick, not for any locale reason. */
function dayKey(epochMs: number, timezone: string | null): string {
  const date = new Date(epochMs);
  const opts: Intl.DateTimeFormatOptions = { year: "numeric", month: "2-digit", day: "2-digit" };
  try {
    return new Intl.DateTimeFormat("en-CA", { ...opts, timeZone: timezone ?? undefined }).format(
      date
    );
  } catch {
    return new Intl.DateTimeFormat("en-CA", opts).format(date);
  }
}

/** A full day-by-day grid covering the last `monthsBack` months, aligned
 * so weeks start on Sunday (GitHub-contributions-style heatmap layout).
 * Days with no ride carry rideCount/distanceKm of 0. */
export function buildRideCalendar(rides: RideEntry[], monthsBack = 12): CalendarDay[] {
  const byDay = new Map<string, { rideCount: number; distanceKm: number }>();
  for (const entry of rides) {
    const epochMs = entry.ride.metadata.recordingEpochMs;
    if (epochMs == null) continue;
    const key = dayKey(epochMs, entry.ride.metadata.recordingTimezone);
    const existing = byDay.get(key) ?? { rideCount: 0, distanceKm: 0 };
    existing.rideCount += 1;
    existing.distanceKm += entry.ride.totalDistanceKm;
    byDay.set(key, existing);
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const start = new Date(today);
  start.setMonth(start.getMonth() - monthsBack);
  start.setDate(start.getDate() - start.getDay()); // back up to the previous Sunday

  const days: CalendarDay[] = [];
  const cursor = new Date(start);
  while (cursor <= today) {
    const key = dayKey(cursor.getTime(), null);
    const info = byDay.get(key);
    days.push({ date: key, rideCount: info?.rideCount ?? 0, distanceKm: info?.distanceKm ?? 0 });
    cursor.setDate(cursor.getDate() + 1);
  }
  return days;
}
