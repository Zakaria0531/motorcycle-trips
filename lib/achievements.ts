import {
  Activity,
  ArrowLeftRight,
  CalendarCheck,
  CalendarDays,
  CalendarRange,
  CloudRain,
  Compass,
  CornerRightDown,
  Flag,
  Flame,
  Footprints,
  Gauge,
  Globe,
  Leaf,
  MapPinned,
  Milestone,
  Moon,
  Mountain,
  Motorbike,
  OctagonAlert,
  RefreshCw,
  Route,
  Signpost,
  Shuffle,
  Snowflake,
  Spline,
  Sun,
  Sunrise,
  ThermometerSun,
  Timer,
  TriangleRight,
  Trophy,
  Waves,
  Wind,
  Zap,
  type LucideIcon,
} from "lucide-react";
import type { LifetimeTotals, PersonalRecords, WeatherAchievementFlags } from "./insights";
import type { RideFeats } from "./rideFeats";

export type AchievementCategory =
  | "distance"
  | "oneRide"
  | "speed"
  | "lean"
  | "corners"
  | "rides"
  | "timing"
  | "acceleration"
  | "weather"
  | "places"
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
  feats: RideFeats;
}

export function buildAchievementStats(
  totals: LifetimeTotals,
  records: PersonalRecords,
  weather: WeatherAchievementFlags,
  hasBike: boolean,
  feats: RideFeats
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
    feats,
  };
}

export interface Achievement {
  id: string;
  icon: LucideIcon;
  category: AchievementCategory;
  /** How to write "12 of 50", when it differs from the rest of the category. */
  progress?: "minutes" | "temperature" | "speed" | "lean";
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
  { id: "toTheMoon", icon: Globe, category: "distance", threshold: 5000, getValue: (s) => s.totalDistanceKm },

  // One ride
  { id: "dayTripper", icon: Milestone, category: "oneRide", threshold: 100, getValue: (s) => s.feats.longestRideKm },
  { id: "ironSeat", icon: Mountain, category: "oneRide", threshold: 300, getValue: (s) => s.feats.longestRideKm },
  { id: "nonStop", icon: Timer, category: "oneRide", progress: "minutes", threshold: 60, getValue: (s) => s.feats.longestNonStopMin },

  // Speed
  { id: "quick", icon: Gauge, category: "speed", threshold: 100, getValue: (s) => s.maxSpeedKmh },
  { id: "fast", icon: Zap, category: "speed", threshold: 150, getValue: (s) => s.maxSpeedKmh },
  { id: "blisteringlyFast", icon: Flame, category: "speed", threshold: 200, getValue: (s) => s.maxSpeedKmh },

  // Lean angle
  { id: "gettingAFeelForIt", icon: Waves, category: "lean", threshold: 20, getValue: (s) => s.maxLeanDeg },
  { id: "confident", icon: TriangleRight, category: "lean", threshold: 35, getValue: (s) => s.maxLeanDeg },
  { id: "kneeDown", icon: CornerRightDown, category: "lean", threshold: 50, getValue: (s) => s.maxLeanDeg },

  // Corners
  { id: "twistyRoad", icon: Spline, category: "corners", threshold: 50, getValue: (s) => s.feats.mostCorners },
  { id: "bothSidesNow", icon: ArrowLeftRight, category: "corners", progress: "lean", threshold: 30, getValue: (s) => s.feats.bothSidesDeg },
  { id: "flipFlop", icon: Shuffle, category: "corners", progress: "lean", threshold: 25, getValue: (s) => s.feats.flipFlopDeg },

  // Ride count
  { id: "firstRide", icon: Flag, category: "rides", threshold: 1, getValue: (s) => s.rideCount },
  { id: "regular", icon: CalendarCheck, category: "rides", threshold: 10, getValue: (s) => s.rideCount },
  { id: "dedicated", icon: Trophy, category: "rides", threshold: 50, getValue: (s) => s.rideCount },

  // When you ride
  { id: "earlyBird", icon: Sunrise, category: "timing", threshold: 1, getValue: (s) => (s.feats.earlyRide ? 1 : 0) },
  { id: "nightRider", icon: Moon, category: "timing", threshold: 1, getValue: (s) => (s.feats.nightRide ? 1 : 0) },
  { id: "weekendWarrior", icon: CalendarDays, category: "timing", threshold: 2, getValue: (s) => s.feats.weekendDays },
  { id: "onARoll", icon: CalendarRange, category: "timing", threshold: 4, getValue: (s) => s.feats.weeksInARow },
  { id: "fourSeasons", icon: Leaf, category: "timing", threshold: 4, getValue: (s) => s.feats.seasons },

  // Acceleration / G-force — thresholds are raw peakAccel magnitude
  // (m/s²), which includes the ~9.81 m/s² gravity baseline (Sensor
  // Logger's Accelerometer stream isn't gravity-isolated — see
  // lib/clean.ts). 12 m/s² / 16 m/s² correspond to roughly 1.2g / 1.6g
  // total. Braking, accelerating and bumps all count — same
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
  { id: "heatwave", icon: ThermometerSun, category: "weather", progress: "temperature", threshold: 30, getValue: (s) => s.feats.hottestC },
  { id: "headstrong", icon: Wind, category: "weather", progress: "speed", threshold: 40, getValue: (s) => s.feats.strongestWindKmh },

  // Places
  { id: "farFromHome", icon: MapPinned, category: "places", threshold: 100, getValue: (s) => s.feats.farthestFromStartKm },
  { id: "fullCircle", icon: RefreshCw, category: "places", threshold: 50, getValue: (s) => s.feats.longestLoopKm },

  // Bike
  { id: "bonded", icon: Motorbike, category: "bike", threshold: 1, getValue: (s) => (s.hasBike ? 1 : 0) },
];

export const ACHIEVEMENT_CATEGORIES: AchievementCategory[] = [
  "distance",
  "oneRide",
  "speed",
  "lean",
  "corners",
  "rides",
  "timing",
  "acceleration",
  "weather",
  "places",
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
