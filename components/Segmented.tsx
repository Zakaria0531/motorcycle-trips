"use client";

import { motion } from "framer-motion";
import { useId, type ReactNode } from "react";

interface SegmentedProps<T extends string | number> {
  label: string;
  options: ReadonlyArray<{ value: T; label: ReactNode; title?: string }>;
  value: T;
  onChange: (value: T) => void;
  className?: string;
}

/** A small set of either/or choices with a highlight that slides between
 * them. */
export default function Segmented<T extends string | number>({
  label,
  options,
  value,
  onChange,
  className = "",
}: SegmentedProps<T>) {
  const id = useId();
  return (
    <div role="group" aria-label={label} className={`glass inline-flex rounded-[0.6rem] p-1 ${className}`}>
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            title={option.title}
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={`relative h-9 rounded-md px-3 text-sm font-medium transition-colors ${
              active ? "text-[#1a1710]" : "text-neutral-300 hover:text-white"
            }`}
          >
            {active && (
              <motion.span
                layoutId={id}
                className="absolute inset-0 rounded-md bg-headlight"
                transition={{ type: "spring", stiffness: 480, damping: 38 }}
              />
            )}
            <span className="relative">{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}
