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
          [Placeholder] Ride Replay turns a Sensor Logger export from a motorcycle ride
          into cleaned stats, a real street map of the route, and an animated replay
          synced to recorded speed. This paragraph is filler copy and will be replaced
          with the real product description.
        </p>

        <section className="mt-10 border-t border-border-subtle pt-8">
          <h2 className="font-display text-xl font-semibold tracking-wide text-neutral-200">
            How it works
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-neutral-400">
            [Placeholder] Explain the upload → clean → replay pipeline here: what file
            format is expected, what gets computed from it (speed, lean angle,
            acceleration), and what the user sees at each step. Replace with real
            explanatory content.
          </p>
        </section>

        <section className="mt-10 border-t border-border-subtle pt-8">
          <h2 className="font-display text-xl font-semibold tracking-wide text-neutral-200">
            Credits &amp; tech stack
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-neutral-400">
            [Placeholder] List the libraries and tools this app is built on (Next.js,
            Leaflet, Recharts, and so on) and any acknowledgements. Replace with the real
            list.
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
