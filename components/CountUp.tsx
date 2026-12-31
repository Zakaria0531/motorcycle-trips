"use client";

import { animate, useInView, useReducedMotion } from "framer-motion";
import { useEffect, useRef } from "react";

interface CountUpProps {
  value: number;
  format: (value: number) => string;
  className?: string;
}

/** Runs a number up from zero the first time it scrolls into view, like a
 * needle sweep at ignition. The final value is always in the markup, so
 * nothing depends on the animation running. */
export default function CountUp({ value, format, className }: CountUpProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const formatRef = useRef(format);
  const inView = useInView(ref, { once: true, margin: "0px 0px -8% 0px" });
  const reduce = useReducedMotion();

  useEffect(() => {
    formatRef.current = format;
  }, [format]);

  useEffect(() => {
    if (!inView || reduce) return;
    const controls = animate(0, value, {
      duration: 1.3,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (v) => {
        if (ref.current) ref.current.textContent = formatRef.current(v);
      },
    });
    return () => {
      controls.stop();
      // Leave the true value behind if this is interrupted.
      // eslint-disable-next-line react-hooks/exhaustive-deps
      if (ref.current) ref.current.textContent = formatRef.current(value);
    };
  }, [inView, reduce, value]);

  return (
    <span ref={ref} className={className}>
      {format(value)}
    </span>
  );
}
