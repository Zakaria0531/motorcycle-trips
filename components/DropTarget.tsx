"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

/** Makes the whole window accept a dropped export while mounted. */
export default function DropTarget({ onFile, disabled }: { onFile: (file: File) => void; disabled: boolean }) {
  const t = useTranslations("upload");
  const [active, setActive] = useState(false);
  // dragenter/dragleave also fire for every child element crossed, so count
  // them rather than trusting a single leave.
  const depthRef = useRef(0);

  useEffect(() => {
    const hasFiles = (e: DragEvent) => e.dataTransfer?.types.includes("Files") ?? false;
    const enter = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      depthRef.current += 1;
      if (!disabled) setActive(true);
    };
    const leave = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      depthRef.current = Math.max(0, depthRef.current - 1);
      if (depthRef.current === 0) setActive(false);
    };
    const over = (e: DragEvent) => {
      if (hasFiles(e)) e.preventDefault();
    };
    const drop = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depthRef.current = 0;
      setActive(false);
      const file = e.dataTransfer?.files?.[0];
      if (file && !disabled) onFile(file);
    };
    window.addEventListener("dragenter", enter);
    window.addEventListener("dragleave", leave);
    window.addEventListener("dragover", over);
    window.addEventListener("drop", drop);
    return () => {
      window.removeEventListener("dragenter", enter);
      window.removeEventListener("dragleave", leave);
      window.removeEventListener("dragover", over);
      window.removeEventListener("drop", drop);
    };
  }, [onFile, disabled]);

  return (
    <AnimatePresence>
      {active && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="pointer-events-none fixed inset-0 z-[2200] grid place-items-center bg-background/85 p-6 backdrop-blur-sm"
        >
          <motion.div
            initial={{ scale: 0.94 }}
            animate={{ scale: 1 }}
            transition={{ type: "spring", stiffness: 300, damping: 22 }}
            className="grid h-full w-full place-items-center rounded-3xl border-2 border-dashed border-headlight/70 text-center"
          >
            <div>
              <p className="display text-5xl text-headlight sm:text-7xl">{t("dropTitle")}</p>
              <p className="mt-4 text-neutral-300">{t("idleSubtext")}</p>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
