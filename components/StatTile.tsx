import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import CountUp from "@/components/CountUp";

interface StatTileProps {
  label: string;
  /** A number counts up on first view; a string is shown as it is. */
  value: number | string;
  /** How to print a numeric value. */
  format?: (value: number) => string;
  unit?: string;
  /** A caveat about how the number was measured. */
  note?: string;
  /** Where the number comes from, e.g. which ride set a record. */
  caption?: string;
  href?: string;
  size?: "md" | "lg";
}

export default function StatTile({
  label,
  value,
  format = String,
  unit,
  note,
  caption,
  href,
  size = "md",
}: StatTileProps) {
  const body = (
    <>
      <div className="flex items-start justify-between gap-2 text-sm text-neutral-400">
        {label}
        {href && (
          <ArrowUpRight
            size={18}
            aria-hidden="true"
            className="shrink-0 transition duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-headlight"
          />
        )}
      </div>
      <div className={`readout mt-2 break-words text-neutral-100 ${size === "lg" ? "text-5xl sm:text-6xl" : "text-2xl sm:text-3xl"}`}>
        {typeof value === "number" ? <CountUp value={value} format={format} /> : value}
        {unit && <span className="ml-1.5 text-[0.45em] font-medium tracking-normal text-neutral-400">{unit}</span>}
      </div>
      {caption && <div className="mt-1.5 truncate text-sm text-neutral-400">{caption}</div>}
      {note && <div className="mt-2 max-w-[34ch] text-sm leading-snug text-neutral-500">{note}</div>}
    </>
  );
  const shape = "block min-w-0 border-t border-border-subtle pt-4";
  if (!href) return <div className={shape}>{body}</div>;
  return (
    <Link href={href} className={`group transition-colors duration-300 hover:border-headlight ${shape}`}>
      {body}
    </Link>
  );
}
