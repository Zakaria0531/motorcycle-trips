import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "About — Ride Replay",
};

export default function AboutPage() {
  return (
    <main className="flex-1 px-4 pb-16 pt-10 sm:px-8 md:pt-14">
      <div className="mx-auto max-w-2xl">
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
      </div>
    </main>
  );
}
