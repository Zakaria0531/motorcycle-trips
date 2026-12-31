/** Two switchbacks side by side: the ride, and the replay of it. */
export default function Logo({ size = 26 }: { size?: number }) {
  return (
    <svg viewBox="8 7 48 49" width={size} height={size} fill="none" strokeWidth={7} strokeLinecap="round" aria-hidden="true">
      <path d="M12 52 C12 38 30 42 32 31 C34 20 22 20 26 11" stroke="var(--headlight)" />
      <path d="M32 52 C32 42 50 42 51 30 C52 22 44 20 46 11" stroke="var(--accent)" />
    </svg>
  );
}
