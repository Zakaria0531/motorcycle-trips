import type { ReactNode } from "react";

/** A yellow Dutch number plate around a plate number or an input. */
export default function Plate({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <span className={`plate ${className}`}>
      <span className="plate-band" aria-hidden="true">
        NL
      </span>
      {children}
    </span>
  );
}
