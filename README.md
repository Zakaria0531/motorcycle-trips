# Ride Replay

A Next.js app for turning a [Sensor Logger](https://www.tszheichoi.com/sensorlogger) (iOS) ZIP export from a motorcycle ride into cleaned ride stats, a real street map of the route, and an animated replay.

Live at [https://ridereplay.vercel.app](https://ridereplay.vercel.app)

## Overview

Upload a Sensor Logger ZIP export and the app parses and cleans the GPS, orientation, and accelerometer data client-side, then shows:

- A stats dashboard summarizing the ride
- A real street map with the route colored by speed or lean angle
- An animated replay: a marker moves along the actual route in sync with recorded speed, with play/pause/scrub/speed controls
- Speed, acceleration, and G-force charts, exportable as PNGs
- Saved rides, either kept in the browser (guest mode) or synced across devices if you sign in

ZIP parsing and cleaning always happen client-side. No account is required — sign in with Google only if you want your saved rides to follow you across devices.

## Features

- **Stats dashboard** — duration, distance, max speed, average moving speed, % time stopped, max lean left/right, max peak acceleration
- **Interactive map** (Leaflet + OpenStreetMap tiles) — route polyline colored by speed or lean angle (toggle), start/end markers, click a route segment for its speed/lean/elapsed-time at that point
- **Animated replay** — a marker interpolates smoothly between GPS fixes and rotates to face the direction of travel; play/pause, scrub bar, 1x–16x playback speed, map-follow toggle, live speed/lean readout
- **Charts** — speed, acceleration, and G-force over elapsed ride time; each chart has its own high-resolution "Download PNG" button, plus a "Download All" button that bundles all three into a single zip
- **Saved rides** — signed out, rides save to `localStorage` (rename/delete supported); signed in, they save to your account instead and follow you across devices (delete only — cloud rides can't be renamed yet)
- **Google sign-in** — optional; on first sign-in, any rides already saved as a guest in that browser can be copied into your account

## Tech stack

- [Next.js](https://nextjs.org) (App Router) + TypeScript
- Tailwind CSS
- [react-leaflet](https://react-leaflet.js.org) / [Leaflet](https://leafletjs.com) with OpenStreetMap tiles
- [Recharts](https://recharts.org) for the charts
- [JSZip](https://stuk.github.io/jszip/) for reading the uploaded export and for the "Download All" chart zip
- [html-to-image](https://github.com/bubkoo/html-to-image) for chart PNG export
- [Supabase](https://supabase.com) (Postgres + Auth) for Google sign-in and cross-device ride sync — optional; guest mode works without it

## Getting started

Or use the hosted version directly at [https://ridereplay.vercel.app](https://ridereplay.vercel.app), no setup required.

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) and upload a ride export. Guest mode (localStorage-only saved rides) works with no further setup.

### Enabling Google sign-in / cloud sync (optional)

1. Create a project at [supabase.com](https://supabase.com).
2. In **Authentication → Providers**, enable Google, using an OAuth client id/secret from Google Cloud Console.
3. Run the SQL in `supabase/migrations/0001_create_rides.sql` against your project (SQL Editor, or the Supabase CLI) to create the `rides` table and its row-level-security policies.
4. Add these to a `.env.local` file at the repo root (gitignored):

   ```bash
   NEXT_PUBLIC_SUPABASE_URL=your-project-url
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
   ```

   Both values are in your Supabase project's **Settings → API**.
5. Restart `npm run dev`.

If these env vars are absent, the app still runs fine — the sign-in button just won't complete (guest/localStorage mode is unaffected either way).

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
- ZIP parsing and cleaning always happen client-side — the ride ZIP itself is never uploaded anywhere
- Guest-mode saved rides live in the browser's `localStorage` only (per-browser, not synced, capped to the 10 most recent). Signed-in saved rides sync via Supabase instead and aren't capped
- Cloud-saved rides can be deleted but not renamed yet (guest-mode rides support both)

## Deployment

Deployed on [Vercel](https://vercel.com) at [https://ridereplay.vercel.app](https://ridereplay.vercel.app).

Guest mode needs no environment variables — re-deploying your own copy (to Vercel or any other Next.js host) works out of the box with just `npm install && npm run build`. For Google sign-in / cloud sync to work on a deployed copy, set these in the host's project settings (e.g. Vercel → Project → Settings → Environment Variables), matching your `.env.local`:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`

Also add your deployed domain's `/auth/callback` URL (e.g. `https://your-app.vercel.app/auth/callback`) to the redirect URLs allow-list in Supabase's Auth settings, or Google sign-in will fail after the OAuth redirect.
