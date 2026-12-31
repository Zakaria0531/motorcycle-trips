import {
  Activity,
  CalendarCheck,
  CloudRain,
  Compass,
  CornerRightDown,
  Flag,
  Flame,
  Footprints,
  Gauge,
  Moon,
  Motorbike,
  OctagonAlert,
  Route,
  Signpost,
  Snowflake,
  Sun,
  TriangleRight,
  Trophy,
  Waves,
  Zap,
  type LucideIcon,
} from "lucide-react";
import type { LifetimeTotals, PersonalRecords, WeatherAchievementFlags } from "./insights";

export type AchievementCategory =
  | "distance"
  | "speed"
  | "lean"
  | "rides"
  | "acceleration"
  | "weather"
  | "bike";

/** The subset of the Insights page's already-computed aggregate stats
 * that achievements are checked against — derived from the same
 * `LifetimeTotals`/`PersonalRecords` computeInsights() already produces
 * for the Lifetime totals and Personal records sections (plus the
 * weather flags and bike-existence check that ride alongside it, see
 * app/insights/page.tsx), never recomputed from raw ride data
 * separately. Boolean conditions (weather, bike) are still expressed as
 * 0/1 `getValue` results below so they go through the exact same
 * achieved/progress machinery as every numeric one, rather than needing
 * a parallel code path. */
export interface AchievementStats {
  totalDistanceKm: number;
  maxSpeedKmh: number;
  /** Deepest lean to either side — achievements don't care which. */
  maxLeanDeg: number;
  rideCount: number;
  /** m/s², raw accelerometer-magnitude peak — same unit RideSummary's
   * "Max peak accel" already shows on the ride detail page. */
  maxPeakAccel: number;
  hasRainRide: boolean;
  hasClearRide: boolean;
  hasColdRide: boolean;
  hasBike: boolean;
}

export function buildAchievementStats(
  totals: LifetimeTotals,
  records: PersonalRecords,
  weather: WeatherAchievementFlags,
  hasBike: boolean
): AchievementStats {
  return {
    totalDistanceKm: totals.totalDistanceKm,
    maxSpeedKmh: records.fastestSpeed?.value ?? 0,
    maxLeanDeg: Math.max(records.deepestLeanLeft?.value ?? 0, records.deepestLeanRight?.value ?? 0),
    rideCount: totals.rideCount,
    maxPeakAccel: records.maxPeakAccel?.value ?? 0,
    hasRainRide: weather.hasRain,
    hasClearRide: weather.hasClear,
    hasColdRide: weather.hasCold,
    hasBike,
  };
}

export interface Achievement {
  id: string;
  icon: LucideIcon;
  category: AchievementCategory;
  threshold: number;
  getValue: (stats: AchievementStats) => number;
}

// Display text (title/description) deliberately isn't stored here — it
// lives in messages/en.json + nl.json under insights.achievements.items.<id>,
// keyed by `id`, same as every other page's copy in this app.
export const ACHIEVEMENTS: Achievement[] = [
  // Distance
  { id: "firstSteps", icon: Footprints, category: "distance", threshold: 10, getValue: (s) => s.totalDistanceKm },
  { id: "gettingSomewhere", icon: Signpost, category: "distance", threshold: 100, getValue: (s) => s.totalDistanceKm },
  { id: "explorer", icon: Compass, category: "distance", threshold: 500, getValue: (s) => s.totalDistanceKm },
  { id: "longHauler", icon: Route, category: "distance", threshold: 1000, getValue: (s) => s.totalDistanceKm },
  { id: "toTheMoon", icon: Moon, category: "distance", threshold: 5000, getValue: (s) => s.totalDistanceKm },

  // Speed
  { id: "quick", icon: Gauge, category: "speed", threshold: 100, getValue: (s) => s.maxSpeedKmh },
  { id: "fast", icon: Zap, category: "speed", threshold: 150, getValue: (s) => s.maxSpeedKmh },
  { id: "blisteringlyFast", icon: Flame, category: "speed", threshold: 200, getValue: (s) => s.maxSpeedKmh },

  // Lean angle
  { id: "gettingAFeelForIt", icon: Waves, category: "lean", threshold: 20, getValue: (s) => s.maxLeanDeg },
  { id: "confident", icon: TriangleRight, category: "lean", threshold: 35, getValue: (s) => s.maxLeanDeg },
  { id: "kneeDown", icon: CornerRightDown, category: "lean", threshold: 50, getValue: (s) => s.maxLeanDeg },

  // Ride count
  { id: "firstRide", icon: Flag, category: "rides", threshold: 1, getValue: (s) => s.rideCount },
  { id: "regular", icon: CalendarCheck, category: "rides", threshold: 10, getValue: (s) => s.rideCount },
  { id: "dedicated", icon: Trophy, category: "rides", threshold: 50, getValue: (s) => s.rideCount },

  // Acceleration / G-force — thresholds are raw peakAccel magnitude
  // (m/s²), which includes the ~9.81 m/s² gravity baseline (Sensor
  // Logger's Accelerometer stream isn't gravity-isolated — see
  // lib/clean.ts). 12 m/s² / 16 m/s² correspond to roughly 1.2g / 1.6g
  // total, i.e. a firm brake/swerve vs. a genuinely hard one — same
  // number RideCharts' G-force chart and RideSummary's "Max peak
  // accel" already show, just interpreted against a threshold here.
  { id: "heavyBraking", icon: OctagonAlert, category: "acceleration", threshold: 12, getValue: (s) => s.maxPeakAccel },
  { id: "whiteKnuckle", icon: Activity, category: "acceleration", threshold: 16, getValue: (s) => s.maxPeakAccel },

  // Weather — boolean "does any cached ride match?" checks, encoded as
  // 0/1 against a threshold of 1 so they use the same achieved/progress
  // logic as every numeric achievement.
  { id: "rainOrShine", icon: CloudRain, category: "weather", threshold: 1, getValue: (s) => (s.hasRainRide ? 1 : 0) },
  { id: "coldStart", icon: Snowflake, category: "weather", threshold: 1, getValue: (s) => (s.hasColdRide ? 1 : 0) },
  { id: "sunnyRide", icon: Sun, category: "weather", threshold: 1, getValue: (s) => (s.hasClearRide ? 1 : 0) },

  // Bike
  { id: "bonded", icon: Motorbike, category: "bike", threshold: 1, getValue: (s) => (s.hasBike ? 1 : 0) },
];

export const ACHIEVEMENT_CATEGORIES: AchievementCategory[] = [
  "distance",
  "speed",
  "lean",
  "rides",
  "acceleration",
  "weather",
  "bike",
];

export interface AchievementStatus {
  achieved: boolean;
  /** 0..1, clamped — always 1 once achieved. */
  progress: number;
  currentValue: number;
  targetValue: number;
}

/** Pure derivation, no state of its own — recomputed from `stats` on
 * every render, same as the rest of the Insights page. currentValue/
 * targetValue are handed back as plain numbers (not a formatted
 * "687 / 1000 km" string) so the caller can localize them with
 * Intl.NumberFormat and the right unit for the achievement's category,
 * the same way every other locale-aware number on this page already
 * works — see AchievementBadge in app/insights/page.tsx. */
export function getAchievementStatus(
  achievement: Achievement,
  stats: AchievementStats
): AchievementStatus {
  const currentValue = achievement.getValue(stats);
  const targetValue = achievement.threshold;
  const achieved = currentValue >= targetValue;
  const progress = targetValue > 0 ? Math.min(1, Math.max(0, currentValue / targetValue)) : 1;
  return { achieved, progress, currentValue, targetValue };
}
