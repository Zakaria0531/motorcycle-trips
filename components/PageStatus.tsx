import type { ReactNode } from "react";

/** One quiet line in the middle of the screen, for a page that's loading. */
export default function PageStatus({ children }: { children: ReactNode }) {
  return (
    <div role="status" className="grid min-h-svh place-items-center px-5 text-neutral-400">
      {children}
    </div>
  );
}
