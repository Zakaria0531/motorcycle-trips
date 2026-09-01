import { useTranslations } from "next-intl";
import { STAT_CARD_CLASS, STAT_VALUE_CLASS } from "@/components/StatTile";
import type { WeatherState } from "@/hooks/useRideWeather";
import { DEFAULT_WEATHER_ICON, WEATHER_ICONS } from "@/lib/weatherIcons";

interface WeatherCardProps {
  state: WeatherState;
}

// Same hover treatment as every other stat card (see StatTile), applied
// directly rather than through StatTile itself — the icon + wind/precip
// rows here don't fit StatTile's label/value/unit shape.
const CARD_CLASS = `${STAT_CARD_CLASS} w-full sm:max-w-xs`;

/** Supplementary context next to the stats dashboard, not a primary
 * stat — kept small, and never blocks the rest of the page: it starts
 * in a loading state and fails silently into a compact "unavailable"
 * note rather than an error the user has to do anything about. */
export default function WeatherCard({ state }: WeatherCardProps) {
  const { status, weather } = state;
  const t = useTranslations("weather");

  // The stored `weather.label` was baked in English at fetch time (see
  // app/api/weather/route.ts) and cached alongside the ride, the same way
  // fun facts are — but unlike fun facts, the underlying WMO code is also
  // cached, so the label can be re-derived in the current language on
  // every render instead of staying stuck in whatever language was active
  // when it was first fetched.
  const codeKey = weather?.weatherCode != null ? `codes.${weather.weatherCode}` : null;
  const weatherLabel = codeKey && t.has(codeKey) ? t(codeKey) : t("codes.unknown");

  if (status === "loading") {
    return (
      <div className={CARD_CLASS}>
        <div className="font-mono text-[11px] uppercase tracking-wider text-neutral-500">
          {t("label")}
        </div>
        <div className="mt-1.5 text-sm text-neutral-500">{t("loading")}</div>
      </div>
    );
  }

  if (status !== "ready" || !weather) {
    return (
      <div className={CARD_CLASS}>
        <div className="font-mono text-[11px] uppercase tracking-wider text-neutral-500">
          {t("label")}
        </div>
        <div className="mt-1.5 text-sm text-neutral-500">{t("unavailable")}</div>
      </div>
    );
  }

  const Icon =
    (weather.weatherCode != null && WEATHER_ICONS[weather.weatherCode]) || DEFAULT_WEATHER_ICON;

  return (
    <div className={CARD_CLASS}>
      <div className="flex items-center justify-between">
        <div className="font-mono text-[11px] uppercase tracking-wider text-neutral-500">
          {t("label")}
        </div>
        <Icon size={16} strokeWidth={2} className="text-neutral-400" />
      </div>
      <div className="mt-1.5 flex items-baseline gap-1.5">
        <span className={STAT_VALUE_CLASS}>
          {weather.temperature != null ? Math.round(weather.temperature) : "—"}
        </span>
        <span className="font-mono text-sm text-neutral-500">°C</span>
        <span className="truncate text-sm text-neutral-400">{weatherLabel}</span>
      </div>
      <div className="mt-2 flex gap-4 font-mono text-[11px] text-neutral-500">
        <span>
          {t("wind", { value: weather.windSpeed != null ? Math.round(weather.windSpeed) : "—" })}
        </span>
        <span>
          {t("precip", {
            value: weather.precipitation != null ? weather.precipitation.toFixed(1) : "—",
          })}
        </span>
      </div>
    </div>
  );
}
