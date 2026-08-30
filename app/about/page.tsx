import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "About — Ride Replay",
};

export default function AboutPage() {
  return (
    <main className="flex-1 px-4 pb-10 sm:px-8">
      <div className="mx-auto max-w-2xl space-y-10">
        <div>
          <h1 className="text-2xl font-semibold text-neutral-100">About this app</h1>
          <p className="mt-3 text-sm leading-relaxed text-neutral-400">
            [Placeholder] Ride Replay turns a Sensor Logger export from a motorcycle ride
            into cleaned stats, a real street map of the route, and an animated replay
            synced to recorded speed. This paragraph is filler copy and will be replaced
            with the real product description.
          </p>
        </div>

        <section>
          <h2 className="text-lg font-semibold text-neutral-100">How it works</h2>
          <p className="mt-3 text-sm leading-relaxed text-neutral-400">
            [Placeholder] Explain the upload → clean → replay pipeline here: what file
            format is expected, what gets computed from it (speed, lean angle,
            acceleration), and what the user sees at each step. Replace with real
            explanatory content.
          </p>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-neutral-100">Credits &amp; tech stack</h2>
          <p className="mt-3 text-sm leading-relaxed text-neutral-400">
            [Placeholder] List the libraries and tools this app is built on (Next.js,
            Leaflet, Recharts, and so on) and any acknowledgements. Replace with the real
            list.
          </p>
        </section>
      </div>
    </main>
  );
}
