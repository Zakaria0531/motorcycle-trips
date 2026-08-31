"use client";

import { useEffect, useState } from "react";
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
 * persistence failing doesn't affect what's already on screen. */
export function useRideWeather(
  rideId: string,
  ride: CleanedRide,
  cached: RideWeather | null
): WeatherState {
  const { setRideWeather } = useRides();
  const [state, setState] = useState<WeatherState>(() =>
    cached ? { status: "ready", weather: cached } : { status: "loading", weather: null }
  );

  useEffect(() => {
    if (cached) return;

    const start = ride.points[0];
    const epochMs = ride.metadata.recordingEpochMs;
    if (!start || epochMs == null) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setState({ status: "unavailable", weather: null });
      return;
    }

    let active = true;
    const params = new URLSearchParams({
      lat: String(start.lat),
      lon: String(start.lon),
      epochMs: String(epochMs),
    });
    if (ride.metadata.recordingTimezone) {
      params.set("timezone", ride.metadata.recordingTimezone);
    }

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

    return () => {
      active = false;
    };
  }, [rideId, cached, ride, setRideWeather]);

  return state;
}
