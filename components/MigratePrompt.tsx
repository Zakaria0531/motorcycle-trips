"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { useRides } from "@/hooks/useRides";

export default function MigratePrompt() {
  const { pendingMigration, migrateGuestRides, dismissMigration } = useRides();
  const [migrating, setMigrating] = useState(false);
  const t = useTranslations("migratePrompt");
  const count = pendingMigration?.length ?? 0;

  return (
    <AnimatePresence>
      {pendingMigration && (
        <motion.section
          key="migrate"
          aria-label={t("addToAccount")}
          initial={{ opacity: 0, y: -24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -24 }}
          transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          className="fixed inset-x-4 top-[calc(var(--nav-height)+0.5rem)] z-[1900] rounded-2xl bg-surface-raised p-5 shadow-2xl shadow-black/50 sm:left-auto sm:right-8 sm:max-w-md"
        >
          <p className="leading-relaxed text-neutral-100">{t("message", { count })}</p>
          <div className="mt-4 flex flex-wrap justify-end gap-2">
            <button type="button" onClick={dismissMigration} disabled={migrating} className="btn btn-quiet">
              {t("notNow")}
            </button>
            <button
              type="button"
              onClick={() => {
                setMigrating(true);
                toast.promise(migrateGuestRides(), {
                  loading: t("toastLoading", { count }),
                  success: t("toastSuccess", { count }),
                  error: (err) => (err instanceof Error ? err.message : t("toastErrorFallback")),
                  finally: () => setMigrating(false),
                });
              }}
              disabled={migrating}
              className="btn btn-primary"
            >
              {migrating ? t("adding") : t("addToAccount")}
            </button>
          </div>
        </motion.section>
      )}
    </AnimatePresence>
  );
}
