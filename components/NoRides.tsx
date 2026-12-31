"use client";

import Link from "next/link";
import RouteTrace from "@/components/RouteTrace";
import { DEMO_RIDE } from "@/lib/demoRoute";

/** Shown where a page has nothing to work with until a ride is uploaded. */
export default function NoRides({ title, body, action }: { title: string; body: string; action: string }) {
  return (
    <div className="relative isolate flex min-h-[78svh] items-center overflow-hidden pt-[var(--nav-height)]">
      <RouteTrace
        points={DEMO_RIDE.points}
        className="absolute right-[-12%] top-1/2 -z-10 h-[115%] max-w-none -translate-y-1/2 opacity-25 md:right-0 md:opacity-60"
      />
      <div className="max-w-xl py-16">
        <h1 className="display text-[clamp(3rem,9vw,7rem)] text-neutral-100">{title}</h1>
        <p className="mt-6 max-w-[42ch] text-lg leading-relaxed text-neutral-300">{body}</p>
        <Link href="/" className="btn btn-primary mt-8">
          {action}
        </Link>
      </div>
    </div>
  );
}
