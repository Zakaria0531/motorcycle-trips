# Ride Replay

Ride Replay turns a [Sensor Logger](https://www.tszheichoi.com/sensorlogger) ZIP export of a motorcycle ride into a 3D road that you can ride again. It also shows a street map, statistics, and charts of the ride.

Live at [https://ridereplay.vercel.app](https://ridereplay.vercel.app)

## Overview

You upload a Sensor Logger ZIP export. The browser reads and cleans the GPS, orientation, and accelerometer data, then the app shows the ride. You do not need an account. If you want your saved rides on more than one device, sign in with Google.

To see the app without a recording, open `/ride/demo`.

## Features

- **3D ride**: the GPS route becomes a road, and a motorcycle rides it at the recorded speed and lean angle. There are three cameras (chase, front, and drone), and you can drag to look around. The landscape is decorative and does not show real terrain.
- **Street map** (MapLibre and OpenFreeMap): the route has the color of the speed or the lean angle. Click a part of the route to see its speed, lean angle, and elapsed time.
- **Replay controls**: play, pause, and playback from 1x to 16x. The scrub bar shows the speed or lean angle of the full ride.
- **Statistics**: distance, duration, maximum and average speed, time stopped, maximum lean angle to each side, peak acceleration, and the weather at the start.
- **Charts**: speed, acceleration, and G-force. Click a chart to move the replay to that moment. You can download each chart as a PNG, or all three in one ZIP.
- **Ride log**: signed out, rides stay in `localStorage`. Signed in, rides are in your account. You can rename and delete rides in both cases.
- **Map**: all saved rides on one map.
- **Insights**: totals, personal records, a calendar of ride days, and achievements.
- **My Bike**: a profile of your motorcycle, with details from the Dutch RDW vehicle register.
- **English and Dutch**

If the browser has no WebGL, the ride page shows the street map instead of the 3D ride. If the system asks for reduced motion, the replay does not start by itself and the pages do not move elements.

## Tech stack

- [Next.js](https://nextjs.org) (App Router) + TypeScript
- Tailwind CSS
- [three.js](https://threejs.org) for the 3D ride (`lib/scene`)
- [Framer Motion](https://motion.dev) for page animations
- [MapLibre GL JS](https://maplibre.org) with [OpenFreeMap](https://openfreemap.org) for the maps. The colors are in `lib/mapStyle.ts`
- [Leaflet](https://leafletjs.com) with OpenStreetMap tiles, as a backup map for browsers without WebGL 2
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

### Checks

```bash
npm test
npm run lint
npm run build
```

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
- The replay draws a smooth line between GPS fixes (about one per second). It does not snap the route to real roads.
- ZIP parsing and cleaning always happen client-side — the ride ZIP itself is never uploaded anywhere
- To get the weather, the app sends the start time and the start point of a ride, rounded to about 1 km. The `/privacy` page lists all data that the app uses.
- Guest-mode saved rides live in the browser's `localStorage` only (per-browser, not synced, capped to the 10 most recent). Signed-in saved rides sync via Supabase instead and aren't capped

## Deployment

Deployed on [Vercel](https://vercel.com) at [https://ridereplay.vercel.app](https://ridereplay.vercel.app).

Guest mode needs no environment variables — re-deploying your own copy (to Vercel or any other Next.js host) works out of the box with just `npm install && npm run build`. For Google sign-in / cloud sync to work on a deployed copy, set these in the host's project settings (e.g. Vercel → Project → Settings → Environment Variables), matching your `.env.local`:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`

Also add your deployed domain's `/auth/callback` URL (e.g. `https://your-app.vercel.app/auth/callback`) to the redirect URLs allow-list in Supabase's Auth settings, or Google sign-in will fail after the OAuth redirect.

## License

[MIT](LICENSE)
