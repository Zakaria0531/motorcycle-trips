import type { ReactNode } from "react";

/** The opening of every inner page: clears the fixed navigation, then the
 * page's name in the fairing lettering. */
export default function PageHeader({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <header className="pt-[calc(var(--nav-height)+clamp(2.5rem,8vh,5.5rem))]">
      <h1 className="display text-[clamp(3rem,9vw,7.5rem)] text-neutral-100">{title}</h1>
      {children && <p className="mt-6 max-w-[52ch] text-lg leading-relaxed text-neutral-300">{children}</p>}
    </header>
  );
}
