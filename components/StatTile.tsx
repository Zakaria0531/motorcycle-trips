import Link from "next/link";

interface StatTileProps {
  label: string;
  value: string;
  unit?: string;
  /** Static caveat/disclaimer text (e.g. StatsDashboard's lean-angle
   * accuracy note) — wraps, doesn't react to hover. */
  note?: string;
  /** Supplementary attribution (e.g. the insights page's "which ride
   * set this record") — truncates to one line and dims further on
   * hover, matching the record cards' existing behavior. */
  caption?: string;
  /** Makes the tile a link (used by the insights page's record cards) —
   * same hover treatment either way, just an anchor instead of a div. */
  href?: string;
}

// Shared by every stat card in the app (StatsDashboard, WeatherCard's
// sibling layout aside, and the insights page's "Lifetime totals" and
// "Personal records" tiles) so the hover treatment — border and value
// fade to the accent color — only exists in one place. `group`/
// `group-hover:` is what lets the value span react to hovering
// anywhere on the card, not just the span itself. Exported so
// components whose layout doesn't fit this tile's props (WeatherCard's
// icon + wind/precip rows) can still apply the identical hover
// treatment to their own markup instead of redefining it.
export const STAT_CARD_CLASS =
  "group block min-w-0 rounded-lg border border-border-subtle bg-surface p-4 transition hover:border-accent/40";
export const STAT_VALUE_CLASS =
  "font-mono text-2xl font-medium tabular-nums text-neutral-100 transition group-hover:text-accent";

export default function StatTile({ label, value, unit, note, caption, href }: StatTileProps) {
  const content = (
    <>
      <div className="font-mono text-[11px] uppercase tracking-wider text-neutral-500">{label}</div>
      <div className="mt-1.5 flex items-baseline gap-1">
        <span className={STAT_VALUE_CLASS}>{value}</span>
        {unit && <span className="font-mono text-sm text-neutral-500">{unit}</span>}
      </div>
      {note && <div className="mt-1 text-[11px] text-neutral-500">{note}</div>}
      {caption && (
        <div className="mt-1 truncate text-[11px] text-neutral-500 transition group-hover:text-neutral-400">
          {caption}
        </div>
      )}
    </>
  );

  if (href) {
    return (
      <Link href={href} className={STAT_CARD_CLASS}>
        {content}
      </Link>
    );
  }

  return <div className={STAT_CARD_CLASS}>{content}</div>;
}
