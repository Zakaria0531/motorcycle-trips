"use client";

import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { DEMO_ROUTE_PATH } from "@/lib/demoRoute";

// Mobile-only atmospheric backdrop: the same route line as the desktop
// illustration, rendered full-bleed and faded behind the headline instead
// of boxed beside it. Kept as its own component (rather than a RouteHero
// prop) because it deliberately skips RouteHero's marker/draw-in
// animation — a moving dot would compete with the headline for attention
// as background texture.
export default function HeroRouteBackground() {
  const shouldReduceMotion = useReducedMotion();
  const { scrollY } = useScroll();
  // 25% parallax lag, capped so drift stays subtle over a long scroll.
  // Always renders the same `style={{ y }}` shape (never swaps in
  // `undefined`) and both branches resolve to 0 at scrollY 0, so the
  // server-rendered markup matches the client's first paint even though
  // `shouldReduceMotion` itself resolves differently between them (no
  // `window` on the server vs. an immediate matchMedia read on the
  // client) — branching the prop shape on that value caused a hydration
  // mismatch.
  const y = useTransform(scrollY, (v) => (shouldReduceMotion ? 0 : Math.max(v * -0.25, -160)));

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute left-1/2 top-0 -z-10 aspect-[400/260] w-screen -translate-x-1/2 md:hidden"
    >
      <motion.div className="h-full w-full" style={{ y }}>
        <svg
          viewBox="0 0 400 260"
          preserveAspectRatio="xMidYMid meet"
          className="block h-full w-full opacity-[0.12]"
        >
          <path d={DEMO_ROUTE_PATH} fill="none" stroke="var(--foreground)" strokeWidth={13} strokeLinecap="round" />
        </svg>
      </motion.div>
    </div>
  );
}
