"use client";

import { MotionConfig } from "framer-motion";
import type { ReactNode } from "react";

/** Drops movement (fades stay) from every animation for people whose system
 * asks for reduced motion. */
export default function MotionProvider({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
