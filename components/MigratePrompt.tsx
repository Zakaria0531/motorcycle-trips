"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { useRides } from "@/hooks/useRides";

export default function MigratePrompt() {
  const { pendingMigration, migrateGuestRides, dismissMigration } = useRides();
  const [migrating, setMigrating] = useState(false);
  const t = useTranslations("migratePrompt");

  if (!pendingMigration) return null;

  const count = pendingMigration.length;

  return (
    <div className="fixed inset-x-4 top-4 z-1000001 mx-auto max-w-md rounded-lg border border-border-subtle bg-surface-raised p-4 shadow-lg shadow-black/40 md:inset-x-auto md:right-4">
      <p className="text-sm text-neutral-200">{t("message", { count })}</p>
      <div className="mt-3 flex justify-end gap-2">
        <button
          type="button"
          onClick={dismissMigration}
          disabled={migrating}
          className="rounded-lg px-3 py-1.5 text-xs font-medium text-neutral-400 transition hover:text-neutral-200 disabled:opacity-50"
        >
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
          className="rounded-lg bg-accent px-3 py-1.5 text-xs font-medium text-white transition disabled:opacity-50"
        >
          {migrating ? t("adding") : t("addToAccount")}
        </button>
      </div>
    </div>
  );
}
