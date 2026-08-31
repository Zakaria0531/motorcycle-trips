// Raw row shapes as they come out of PapaParse (header: true, dynamicTyping: true)

export interface LocationRow {
  time: number;
  seconds_elapsed: number;
  altitude: number;
  speedAccuracy: number;
  bearingAccuracy: number;
  latitude: number;
  altitudeAboveMeanSeaLevel: number;
  bearing: number;
  horizontalAccuracy: number;
  verticalAccuracy: number;
  longitude: number;
  speed: number;
}

export interface OrientationRow {
  time: number;
  seconds_elapsed: number;
  yaw: number;
  qx: number;
  qz: number;
  roll: number;
  qw: number;
  qy: number;
  pitch: number;
}

export interface AccelerometerRow {
  time: number;
  seconds_elapsed: number;
  z: number;
  y: number;
  x: number;
}

export type MetadataRow = Record<string, string | number | null | undefined>;

export interface RawRideData {
  location: LocationRow[];
  orientation: OrientationRow[];
  accelerometer: AccelerometerRow[];
  metadata: MetadataRow[];
}

// A single cleaned, merged GPS fix ready for stats/map/replay use.
export interface RidePoint {
  lat: number;
  lon: number;
  t: number; // seconds_elapsed, relative to recording start
  speedKmh: number;
  rollSmooth: number; // degrees, smoothed
  pitchDeg: number; // degrees
  peakAccel: number; // m/s^2, peak magnitude in a +/-0.5s window
  moving: boolean;
  bearing: number; // degrees 0-360, direction of travel to the *next* point
}

export interface RideMetadata {
  deviceName: string | null;
  recordingEpochMs: number | null;
  recordingTimezone: string | null;
}

export interface CleanedRide {
  points: RidePoint[];
  totalDistanceKm: number;
  metadata: RideMetadata;
}

// Weather at the ride's start time/location, fetched once from
// Open-Meteo's historical archive and cached alongside the ride (see
// lib/storage.ts / lib/rides-cloud.ts) — never re-fetched once set.
export interface RideWeather {
  temperature: number | null; // °C
  precipitation: number | null; // mm, for the fix's hour
  windSpeed: number | null; // km/h
  weatherCode: number | null; // WMO weather code
  label: string; // short human label, e.g. "Light rain"
}

// A saved ride as shown in the UI, regardless of whether it's backed by
// localStorage (guest mode) or the Supabase `rides` table (signed in).
export interface RideEntry {
  id: string;
  slug: string;
  fileName: string | null;
  customName: string | null;
  /** Legacy pre-fileName label, only ever set for guest-mode entries saved
   * before fileName tracking existed. Null for every cloud entry. */
  legacyName: string | null;
  savedAt: number;
  ride: CleanedRide;
  /** Null until fetched (or if the fetch failed/was never attempted). */
  weather: RideWeather | null;
}

export interface RideStats {
  durationSec: number;
  distanceKm: number;
  maxSpeedKmh: number;
  avgMovingSpeedKmh: number;
  pctTimeStopped: number;
  maxLeanLeftDeg: number;
  maxLeanRightDeg: number;
  maxPeakAccel: number;
  rideDate: string | null;
}
