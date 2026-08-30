interface StatTileProps {
  label: string;
  value: string;
  unit?: string;
  note?: string;
}

export default function StatTile({ label, value, unit, note }: StatTileProps) {
  return (
    <div className="rounded-lg border border-border-subtle bg-surface p-4">
      <div className="font-mono text-[11px] uppercase tracking-wider text-neutral-500">
        {label}
      </div>
      <div className="mt-1.5 flex items-baseline gap-1">
        <span className="font-mono text-2xl font-medium tabular-nums text-neutral-100">
          {value}
        </span>
        {unit && <span className="font-mono text-sm text-neutral-500">{unit}</span>}
      </div>
      {note && <div className="mt-1 text-[11px] text-neutral-500">{note}</div>}
    </div>
  );
}
