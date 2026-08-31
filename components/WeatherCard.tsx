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

  if (status === "loading") {
    return (
      <div className={CARD_CLASS}>
        <div className="font-mono text-[11px] uppercase tracking-wider text-neutral-500">
          Weather
        </div>
        <div className="mt-1.5 text-sm text-neutral-500">Loading…</div>
      </div>
    );
  }

  if (status !== "ready" || !weather) {
    return (
      <div className={CARD_CLASS}>
        <div className="font-mono text-[11px] uppercase tracking-wider text-neutral-500">
          Weather
        </div>
        <div className="mt-1.5 text-sm text-neutral-500">Weather unavailable</div>
      </div>
    );
  }

  const Icon =
    (weather.weatherCode != null && WEATHER_ICONS[weather.weatherCode]) || DEFAULT_WEATHER_ICON;

  return (
    <div className={CARD_CLASS}>
      <div className="flex items-center justify-between">
        <div className="font-mono text-[11px] uppercase tracking-wider text-neutral-500">
          Weather
        </div>
        <Icon size={16} strokeWidth={2} className="text-neutral-400" />
      </div>
      <div className="mt-1.5 flex items-baseline gap-1.5">
        <span className={STAT_VALUE_CLASS}>
          {weather.temperature != null ? Math.round(weather.temperature) : "—"}
        </span>
        <span className="font-mono text-sm text-neutral-500">°C</span>
        <span className="truncate text-sm text-neutral-400">{weather.label}</span>
      </div>
      <div className="mt-2 flex gap-4 font-mono text-[11px] text-neutral-500">
        <span>Wind {weather.windSpeed != null ? Math.round(weather.windSpeed) : "—"} km/h</span>
        <span>
          Precip {weather.precipitation != null ? weather.precipitation.toFixed(1) : "—"} mm
        </span>
      </div>
    </div>
  );
}
