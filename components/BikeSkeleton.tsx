// Mirrors the real "My Bike" page layout at rest (heading row + 7-tile
// stat grid + numbered fun-facts list) so nothing jumps around once real
// data lands. Shared between app/my-bike/loading.tsx (the route-level
// Suspense fallback) and the page's own client-side loading state (auth
// resolving / bike record fetching), so the two hand off seamlessly.
// motion-safe: only, same convention as RidesLibrary's RideRowSkeleton —
// prefers-reduced-motion gets a static, dimmed placeholder instead of a
// pulsing one.
const PULSE_CLASS = "rounded bg-surface-raised opacity-60 motion-safe:animate-pulse";

export default function BikeSkeleton() {
  return (
    <div aria-hidden="true">
      <div className="flex items-baseline justify-between gap-3 border-b border-border-subtle pb-2">
        <div className={`h-5 w-32 ${PULSE_CLASS}`} />
        <div className={`h-3 w-8 ${PULSE_CLASS}`} />
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {Array.from({ length: 7 }).map((_, i) => (
          <div key={i} className="rounded-lg border border-border-subtle bg-surface p-4">
            <div className={`h-2.5 w-14 ${PULSE_CLASS}`} />
            <div className={`mt-2.5 h-6 w-12 ${PULSE_CLASS}`} />
          </div>
        ))}
      </div>

      <div className="mt-10 border-t border-border-subtle pt-8">
        <div className={`h-5 w-20 ${PULSE_CLASS}`} />
        <div className="mt-4 divide-y divide-border-subtle border-t border-border-subtle">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="flex gap-4 py-4">
              <div className={`h-7 w-8 shrink-0 ${PULSE_CLASS}`} />
              <div className="flex-1 space-y-2 py-1">
                <div className={`h-3.5 w-full ${PULSE_CLASS}`} />
                <div className={`h-3.5 w-2/3 ${PULSE_CLASS}`} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
