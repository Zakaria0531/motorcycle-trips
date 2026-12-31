import type { ReactNode } from "react";
import Reveal from "@/components/Reveal";

/** A titled block on a text page: heading beside the copy on wide screens. */
export default function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Reveal className="grid gap-x-10 gap-y-6 border-t border-border-subtle pt-8 lg:grid-cols-[22rem_1fr]">
      <h2 className="display text-4xl text-neutral-100">{title}</h2>
      <div>{children}</div>
    </Reveal>
  );
}
