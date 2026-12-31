import { NextResponse } from "next/server";
import { coarseCoordinate } from "@/lib/coarseLocation";
import { weatherCodeLabel } from "@/lib/weatherCodes";
import type { RideWeather } from "@/lib/types";

const OPEN_METEO_ARCHIVE_URL = "https://archive-api.open-meteo.com/v1/archive";
const HOURLY_FIELDS = "temperature_2m,precipitation,wind_speed_10m,weather_code";

/** YYYY-MM-DD, `offsetDays` days from `epochMs`, in `timeZone` if given
 * (falling back to the server's local zone if it's missing/invalid). */
function dateString(epochMs: number, timeZone: string | undefined, offsetDays: number): string {
  const date = new Date(epochMs + offsetDays * 86_400_000);
  const opts: Intl.DateTimeFormatOptions = { year: "numeric", month: "2-digit", day: "2-digit" };
  try {
    return new Intl.DateTimeFormat("en-CA", { ...opts, timeZone }).format(date);
  } catch {
    return new Intl.DateTimeFormat("en-CA", opts).format(date);
  }
}

/** Index of the hourly entry closest to `targetEpochMs`. Open-Meteo's
 * `hourly.time` values are local wall-clock strings with no UTC offset
 * (e.g. "2024-06-15T14:00"); parsing each as if it were UTC and then
 * subtracting the response's own utc_offset_seconds converts it to a
 * true, comparable UTC instant — robust regardless of which timezone
 * "auto" resolves to, since we're comparing real instants rather than
 * trying to line up timezone names. */
function nearestHourIndex(
  hourlyTimes: string[],
  utcOffsetSeconds: number,
  targetEpochMs: number
): number {
  let bestIndex = 0;
  let bestDiff = Infinity;
  for (let i = 0; i < hourlyTimes.length; i++) {
    const wallClockAsUtc = Date.parse(`${hourlyTimes[i]}:00Z`);
    const trueInstant = wallClockAsUtc - utcOffsetSeconds * 1000;
    const diff = Math.abs(trueInstant - targetEpochMs);
    if (diff < bestDiff) {
      bestDiff = diff;
      bestIndex = i;
    }
  }
  return bestIndex;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const latParam = searchParams.get("lat");
  const lonParam = searchParams.get("lon");
  const epochParam = searchParams.get("epochMs");
  const timezone = searchParams.get("timezone") || undefined;

  // Checked as strings before Number(...) on purpose: Number(null) and
  // Number("") both coerce to 0, a finite number — so a plain
  // Number.isFinite check alone would silently accept a missing
  // parameter as a real value of 0 instead of rejecting it.
  if (!latParam || !lonParam || !epochParam) {
    return NextResponse.json({ error: "lat, lon, and epochMs are required" }, { status: 400 });
  }

  const lat = Number(latParam);
  const lon = Number(lonParam);
  const epochMs = Number(epochParam);

  if (!Number.isFinite(lat) || !Number.isFinite(lon) || !Number.isFinite(epochMs)) {
    return NextResponse.json(
      { error: "lat, lon, and epochMs must be valid numbers" },
      { status: 400 }
    );
  }

  // A (up to) 3-day window — the ride's own local date, padded a day
  // either side — guards against the target instant landing just outside
  // a single calendar day once Open-Meteo resolves its own "auto"
  // timezone, which might not exactly match the ride's stored
  // recordingTimezone. endDate is clamped to today: for a very recent
  // ride, the naive +1 day can land tomorrow, which Open-Meteo's archive
  // API rejects outright (it only covers up to the present day) — that
  // would otherwise turn "ride happened today" into a hard failure
  // instead of the ride simply not getting the padding on that side.
  const startDate = dateString(epochMs, timezone, -1);
  const todayStr = dateString(Date.now(), timezone, 0);
  const uncappedEndDate = dateString(epochMs, timezone, 1);
  const endDate = uncappedEndDate > todayStr ? todayStr : uncappedEndDate;

  const url = new URL(OPEN_METEO_ARCHIVE_URL);
  // The app already rounds these; this also covers tabs still open on an
  // older version.
  url.searchParams.set("latitude", String(coarseCoordinate(lat)));
  url.searchParams.set("longitude", String(coarseCoordinate(lon)));
  url.searchParams.set("start_date", startDate);
  url.searchParams.set("end_date", endDate);
  url.searchParams.set("hourly", HOURLY_FIELDS);
  url.searchParams.set("timezone", "auto");

  let upstream: Response;
  try {
    upstream = await fetch(url.toString());
  } catch {
    return NextResponse.json({ error: "Could not reach weather provider" }, { status: 502 });
  }

  if (!upstream.ok) {
    // Out-of-range dates/coordinates land here (Open-Meteo returns 400
    // with a JSON reason) — not a bug, just no coverage for this ride.
    return NextResponse.json({ error: "Weather provider rejected the request" }, { status: 502 });
  }

  const json = await upstream.json();
  const times: string[] = json?.hourly?.time ?? [];
  const temps: number[] = json?.hourly?.temperature_2m ?? [];
  const precipitation: number[] = json?.hourly?.precipitation ?? [];
  const windSpeeds: number[] = json?.hourly?.wind_speed_10m ?? [];
  const codes: number[] = json?.hourly?.weather_code ?? [];
  const utcOffsetSeconds: number = json?.utc_offset_seconds ?? 0;

  if (times.length === 0) {
    return NextResponse.json({ error: "No weather data for this location/date" }, { status: 404 });
  }

  const index = nearestHourIndex(times, utcOffsetSeconds, epochMs);
  const weatherCode = codes[index] ?? null;

  const weather: RideWeather = {
    temperature: temps[index] ?? null,
    precipitation: precipitation[index] ?? null,
    windSpeed: windSpeeds[index] ?? null,
    weatherCode,
    label: weatherCodeLabel(weatherCode),
  };

  return NextResponse.json(weather);
}
