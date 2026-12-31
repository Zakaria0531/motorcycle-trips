// The shape of the loaded page (plate and name, details, fun facts), shared
// by app/my-bike/loading.tsx and the page's own loading state, so the two
// hand over without a jump.
const BLOCK = "rounded-lg bg-surface motion-safe:animate-pulse";

export default function BikeSkeleton() {
  return (
    <div aria-hidden="true" className="mt-14">
      <div className={`h-16 w-64 ${BLOCK}`} />
      <div className={`mt-6 h-14 w-full max-w-lg ${BLOCK}`} />
      <div className="mt-12 grid grid-cols-2 gap-x-8 gap-y-10 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="border-t border-border-subtle pt-4">
            <div className={`h-4 w-20 ${BLOCK}`} />
            <div className={`mt-3 h-8 w-32 ${BLOCK}`} />
          </div>
        ))}
      </div>
    </div>
  );
}
