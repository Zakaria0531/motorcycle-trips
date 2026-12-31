import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSnow,
  CloudSun,
  Sun,
  type LucideIcon,
} from "lucide-react";

/** WMO weather code -> icon. Shared between the full weather card (ride
 * detail page) and the compact per-row indicator (ride log list) so the
 * two never drift apart.
 *
 * Look this up as a plain object index at each call site —
 * `WEATHER_ICONS[code] ?? DEFAULT_WEATHER_ICON` — rather than through a
 * wrapper function. A function that returns a component reference,
 * called right before rendering it, trips
 * react-hooks/static-components ("component created during render"); a
 * plain index expression into an already-stable, module-scoped object
 * doesn't. */
export const WEATHER_ICONS: Record<number, LucideIcon> = {
  0: Sun,
  1: Sun,
  2: CloudSun,
  3: Cloud,
  45: CloudFog,
  48: CloudFog,
  51: CloudDrizzle,
  53: CloudDrizzle,
  55: CloudDrizzle,
  56: CloudDrizzle,
  57: CloudDrizzle,
  61: CloudRain,
  63: CloudRain,
  65: CloudRain,
  66: CloudRain,
  67: CloudRain,
  71: CloudSnow,
  73: CloudSnow,
  75: CloudSnow,
  77: CloudSnow,
  80: CloudRain,
  81: CloudRain,
  82: CloudRain,
  85: CloudSnow,
  86: CloudSnow,
  95: CloudLightning,
  96: CloudLightning,
  99: CloudLightning,
};

export const DEFAULT_WEATHER_ICON: LucideIcon = Cloud;

/** Rain/clear classification reused by weather achievements (see
 * lib/insights.ts) — derived from WEATHER_ICONS above rather than a
 * separate hand-maintained code list, so it can never drift from the
 * rain/sun icon this same code already gets shown with everywhere else
 * (RideSummary, the ride log's per-row indicator). "Rain" here matches
 * whatever code renders the CloudRain icon (drizzle intentionally
 * excluded — it gets its own CloudDrizzle icon, a lighter condition);
 * "clear" matches whatever renders the plain Sun icon. */
function codesForIcon(icon: LucideIcon): Set<number> {
  return new Set(
    Object.entries(WEATHER_ICONS)
      .filter(([, mapped]) => mapped === icon)
      .map(([code]) => Number(code))
  );
}

export const RAIN_WEATHER_CODES = codesForIcon(CloudRain);
export const CLEAR_WEATHER_CODES = codesForIcon(Sun);
