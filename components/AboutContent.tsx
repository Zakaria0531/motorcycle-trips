"use client";

import { motion } from "framer-motion";

export default function AboutContent() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: "easeOut" }}
    >
      <h1 className="font-display text-3xl font-semibold tracking-tight text-neutral-100 sm:text-4xl">
        About this app
      </h1>
      <p className="mt-4 text-sm leading-relaxed text-neutral-400">
        Ride Replay turns a Sensor Logger export from a motorcycle ride into cleaned
        stats, a real street map of the route, and an animated replay synced to
        recorded speed.
      </p>
      <p className="mt-4 text-sm leading-relaxed text-neutral-400">
        Built by Zakaria Hader — a motorcycle rider who wanted a proper replay of his
        rides, not just a phone full of raw GPS points.
      </p>

      <section className="mt-10 border-t border-border-subtle pt-8">
        <h2 className="font-display text-xl font-semibold tracking-wide text-neutral-200">
          How it works
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-neutral-400">
          Sensor data is captured with{" "}
          <a
            href="https://www.tszheichoi.com/sensorlogger"
            target="_blank"
            rel="noopener noreferrer"
            className="text-accent hover:underline"
          >
            Sensor Logger
          </a>
          , a free phone app that records GPS location, orientation, and accelerometer
          readings while mounted on the bike. Upload the exported .zip and its
          Location, Orientation, Accelerometer, and Metadata CSVs are parsed and merged
          into a single per-second timeline — computing speed, lean angle, acceleration
          spikes, and moving/stopped state along the way. The result renders as a real
          street map of the route, a full stats dashboard, and a marker that retraces
          the ride in sync with recorded speed.
        </p>

        <div className="flex flex-col gap-3 mt-4 sm:flex-row">
          <a
            href="https://apps.apple.com/app/id1531582925"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 rounded-lg border border-border-subtle bg-surface px-4 py-2 text-sm font-medium text-neutral-200 transition hover:border-accent hover:text-accent"
          >
            <svg viewBox="0 0 384 512" className="h-4 w-4 fill-current" aria-hidden="true">
              <path d="M318.7 268.7c-.2-36.7 16.4-64.4 50-84.8-18.8-26.9-47.2-41.7-84.7-44.6-35.5-2.8-74.3 20.7-88.5 20.7-15 0-49.4-19.7-76.4-19.7C63.3 141.2 4 184.8 4 273.5q0 39.3 14.4 81.2c12.8 36.7 59 126.7 107.2 125.2 25.2-.6 43-17.9 75.8-17.9 31.8 0 48.3 17.9 76.4 17.9 48.6-.7 90.4-82.5 102.6-119.3-65.2-30.7-61.7-90-61.7-91.9zm-56.6-164.2c27.3-32.4 24.8-61.9 24-72.5-24.1 1.4-52 16.4-67.9 34.9-17.5 19.8-27.8 44.3-25.6 71.9 26.1 2 49.9-11.4 69.5-34.3z" />
            </svg>
            Download for iOS
          </a>
          <a
            href="https://play.google.com/store/apps/details?id=com.kelvin.sensorapp&pcampaignid=pcampaignidMKT-Other-global-all-co-prtnr-py-PartBadge-Mar2515-1"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 rounded-lg border border-border-subtle bg-surface px-4 py-2 text-sm font-medium text-neutral-200 transition hover:border-accent hover:text-accent"
          >
            <svg viewBox="0 0 512 512" className="h-4 w-4 fill-current" aria-hidden="true">
              <path d="M325.3 234.3L104.6 13l280.8 161.2-60.1 60.1zM47 0C34 6.8 25.3 19.2 25.3 35.3v441.3c0 16.1 8.7 28.5 21.7 35.3l256.6-256L47 0zm425.2 225.6l-58.9-34.1-65.7 64.5 65.7 64.5 60.1-34.1c17.4-11.7 17.4-45.4-1.2-60.8zM104.6 499l280.8-161.2-60.1-60.1L104.6 499z" />
            </svg>
            Download for Android
          </a>
        </div>
        
      </section>

      <section className="mt-10 border-t border-border-subtle pt-8">
        <h2 className="font-display text-xl font-semibold tracking-wide text-neutral-200">
          Credits &amp; tech stack
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-neutral-400">
          Built with Next.js, React, and TypeScript, styled with Tailwind CSS. Maps run
          on Leaflet and OpenStreetMap, with leaflet-gesture-handling keeping page
          scroll and map interaction from fighting each other on touch and trackpad.
          Charts are rendered with Recharts. Ride exports are parsed with PapaParse and
          unzipped with JSZip. Signed-in accounts and cloud ride storage are backed by
          Supabase; weather at each ride&apos;s start time comes from Open-Meteo.
        </p>
      </section>

      <section className="mt-10 border-t border-border-subtle pt-8">
        <h2 className="font-display text-xl font-semibold tracking-wide text-neutral-200">
          Source code
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-neutral-400">
          Ride Replay is open source. Browse the code, file issues, or contribute on
          GitHub.
        </p>
        <a
          href="https://github.com/Zakaria0531/motorcycle-trips"
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 inline-flex items-center gap-2 font-mono text-sm font-medium text-accent hover:underline"
        >
          github.com/Zakaria0531/motorcycle-trips
        </a>
      </section>
    </motion.div>
  );
}
