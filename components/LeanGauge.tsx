/** A lean-angle dial seen from behind the bike: the needle is the bike. */
export default function LeanGauge({
  lean,
  maxLeft,
  maxRight,
  className = "",
}: {
  /** Degrees, positive to the right. */
  lean?: number;
  maxLeft?: number;
  maxRight?: number;
  className?: string;
}) {
  const point = (deg: number, r: number) => {
    const a = (deg * Math.PI) / 180;
    return `${(100 + Math.sin(a) * r).toFixed(2)} ${(100 - Math.cos(a) * r).toFixed(2)}`;
  };
  const arc = (from: number, to: number, r: number) =>
    `M${point(from, r)} A${r} ${r} 0 0 ${to > from ? 1 : 0} ${point(to, r)}`;
  const needle = (deg: number, color: string, width: number) => (
    <path d={`M100 100 L${point(deg, 66)}`} stroke={color} strokeWidth={width} strokeLinecap="round" />
  );
  return (
    <svg viewBox="0 0 200 112" fill="none" className={className} aria-hidden="true">
      <path d={arc(-70, 70, 84)} stroke="var(--border-subtle)" strokeWidth={6} strokeLinecap="round" />
      {[-60, -45, -30, -15, 0, 15, 30, 45, 60].map((d) => (
        <path key={d} d={`M${point(d, 74)} L${point(d, d % 30 === 0 ? 68 : 71)}`} stroke="var(--color-neutral-500)" strokeWidth={2} />
      ))}
      {maxLeft !== undefined && maxLeft > 0.5 && (
        <>
          <path d={arc(0, -Math.min(70, maxLeft), 84)} stroke="var(--slow)" strokeWidth={6} strokeLinecap="round" />
          {needle(-Math.min(70, maxLeft), "var(--slow)", 6)}
        </>
      )}
      {maxRight !== undefined && maxRight > 0.5 && (
        <>
          <path d={arc(0, Math.min(70, maxRight), 84)} stroke="var(--accent)" strokeWidth={6} strokeLinecap="round" />
          {needle(Math.min(70, maxRight), "var(--accent)", 6)}
        </>
      )}
      {lean !== undefined && (
        <>
          {Math.abs(lean) > 0.5 && (
            <path d={arc(0, Math.max(-70, Math.min(70, lean)), 84)} stroke="var(--accent)" strokeWidth={6} strokeLinecap="round" />
          )}
          {needle(Math.max(-70, Math.min(70, lean)), "var(--headlight)", 7)}
        </>
      )}
      <circle cx={100} cy={100} r={8} fill="var(--headlight)" />
    </svg>
  );
}
