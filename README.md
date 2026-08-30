# Ride Replay

A Next.js app for turning a [Sensor Logger](https://www.tszheichoi.com/sensorlogger) (iOS) ZIP export from a motorcycle ride into cleaned ride stats, a real street map of the route, and an animated replay.

Live at [https://motologger.vercel.app](https://motologger.vercel.app)

## Overview

Upload a Sensor Logger ZIP export and the app parses and cleans the GPS, orientation, and accelerometer data client-side, then shows:

- A stats dashboard summarizing the ride
- A real street map with the route colored by speed or lean angle
- An animated replay: a marker moves along the actual route in sync with recorded speed, with play/pause/scrub/speed controls
- Speed, acceleration, and G-force charts, exportable as PNGs
- Saved rides, persisted in the browser between sessions

Everything runs client-side — no backend, no accounts, nothing uploaded anywhere.

## Features

- **Stats dashboard** — duration, distance, max speed, average moving speed, % time stopped, max lean left/right, max peak acceleration
- **Interactive map** (Leaflet + OpenStreetMap tiles) — route polyline colored by speed or lean angle (toggle), start/end markers, click a route segment for its speed/lean/elapsed-time at that point
- **Animated replay** — a marker interpolates smoothly between GPS fixes and rotates to face the direction of travel; play/pause, scrub bar, 1x–16x playback speed, map-follow toggle, live speed/lean readout
- **Charts** — speed, acceleration, and G-force over elapsed ride time; each chart has its own high-resolution "Download PNG" button, plus a "Download All" button that bundles all three into a single zip
- **Saved rides** — save a parsed ride to `localStorage`, revisit it later from a list on the upload screen, rename or delete saved entries

## Tech stack

- [Next.js](https://nextjs.org) (App Router) + TypeScript
- Tailwind CSS
- [react-leaflet](https://react-leaflet.js.org) / [Leaflet](https://leafletjs.com) with OpenStreetMap tiles
- [Recharts](https://recharts.org) for the charts
- [JSZip](https://stuk.github.io/jszip/) for reading the uploaded export and for the "Download All" chart zip
- [html-to-image](https://github.com/bubkoo/html-to-image) for chart PNG export

## Getting started

Or use the hosted version directly at [https://motologger.vercel.app](https://motologger.vercel.app), no setup required.

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) and upload a ride export.

## Expected input format

A `.zip` file exported from the Sensor Logger iOS app, containing at its root:

| File | Used for |
|---|---|
| `Location.csv` | `latitude`, `longitude`, `speed` (m/s), `horizontalAccuracy` — the route and speed. Fixes with `speed < 0` or `horizontalAccuracy > 15m` are filtered out as unreliable. |
| `Orientation.csv` | `roll` (radians) — smoothed and converted to degrees as an approximate lean angle. `pitch` is also read but not surfaced in the UI. |
| `Accelerometer.csv` | `x`, `y`, `z` (m/s²) — combined into an acceleration magnitude used for the peak-acceleration stat and the acceleration/G-force charts. |
| `Metadata.csv` | Device name and recording start time/timezone, used for the ride date/time header. Column names are matched loosely (e.g. anything containing "epoch" or "timezone"), not by exact header. |

## Notes and known limitations

- Lean angle is an approximation: it assumes the phone was mounted rigidly and level on the bike, and the left/right sign convention hasn't been verified against a known real-world corner
- Route replay interpolates linearly between GPS fixes (~1Hz) rather than snapping to roads
- All data processing happens client-side — nothing is sent to a server. Saved rides live in the browser's `localStorage` only (per-browser, not synced, and capped to the 10 most recent)

## Deployment

Deployed on [Vercel](https://vercel.com) at [https://motologger.vercel.app](https://motologger.vercel.app). No environment variables or backend are required, so re-deploying your own copy (to Vercel or any other Next.js host) works out of the box — everything runs client-side.
