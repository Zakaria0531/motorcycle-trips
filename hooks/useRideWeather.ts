"use client";

import { useEffect, useState } from "react";
import { coarseCoordinate } from "@/lib/coarseLocation";
import type { CleanedRide, RideWeather } from "@/lib/types";
import { useRides } from "./useRides";

export type WeatherStatus = "loading" | "ready" | "error" | "unavailable";

export interface WeatherState {
  status: WeatherStatus;
  weather: RideWeather | null;
}

/** Fetches (once) and caches the weather at a ride's start time/location.
 * If `cached` is already set (from the ride's stored record), it's used
 * immediately and no request is made — this is what keeps a ride from
 * re-fetching weather on every visit. On a fresh fetch, the result is
 * shown right away and persisted in the background via setRideWeather;
 * persistence failing doesn't affect what's already on screen.
 *
 * `delayMs` (default 0) delays *starting* the request — used when this
 * hook is mounted once per row in a list (the ride log), so that many
 * rows missing cached weather at once don't all fire their first
 * request in the same tick. The ride detail page (a single ride) has no
 * reason to delay and leaves this at 0. */
export function useRideWeather(
  rideId: string,
  ride: CleanedRide,
  cached: RideWeather | null,
  delayMs = 0
): WeatherState {
  const { setRideWeather } = useRides();
  const [state, setState] = useState<WeatherState>(() =>
    cached ? { status: "ready", weather: cached } : { status: "loading", weather: null }
  );

  // Extracted to plain primitives on purpose, rather than depending on
  // `ride` itself below: setRideWeather's cache write replaces the whole
  // rides array (new object references for every entry, including
  // siblings still mid-fetch), so a whole-object dependency here would
  // re-trigger this effect — and restart an in-flight fetch — every time
  // any *other* row in a list finished fetching, not just when this
  // ride's own data actually changes.
  const startLat = ride.points[0]?.lat;
  const startLon = ride.points[0]?.lon;
  const epochMs = ride.metadata.recordingEpochMs;
  const timezone = ride.metadata.recordingTimezone;

  useEffect(() => {
    if (cached) return;

    if (startLat == null || startLon == null || epochMs == null) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setState({ status: "unavailable", weather: null });
      return;
    }

    let active = true;
    const params = new URLSearchParams({
      lat: String(coarseCoordinate(startLat)),
      lon: String(coarseCoordinate(startLon)),
      epochMs: String(epochMs),
    });
    if (timezone) {
      params.set("timezone", timezone);
    }

    const run = () => {
      fetch(`/api/weather?${params.toString()}`)
        .then((res) => (res.ok ? res.json() : Promise.reject(new Error("weather request failed"))))
        .then((data: RideWeather) => {
          if (!active) return;
          setState({ status: "ready", weather: data });
          // Best-effort cache write — a failure here just means the next
          // visit fetches again, not a user-facing error.
          setRideWeather(rideId, data).catch(() => {});
        })
        .catch(() => {
          if (active) setState({ status: "error", weather: null });
        });
    };

    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    if (delayMs > 0) {
      timeoutId = setTimeout(run, delayMs);
    } else {
      run();
    }

    return () => {
      active = false;
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, [rideId, cached, startLat, startLon, epochMs, timezone, setRideWeather, delayMs]);

  return state;
}
