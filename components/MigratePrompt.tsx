"use client";

import { useState } from "react";
import { toast } from "sonner";
import { useRides } from "@/hooks/useRides";

export default function MigratePrompt() {
  const { pendingMigration, migrateGuestRides, dismissMigration } = useRides();
  const [migrating, setMigrating] = useState(false);

  if (!pendingMigration) return null;

  const count = pendingMigration.length;

  return (
    <div className="fixed inset-x-4 top-4 z-1000001 mx-auto max-w-md rounded-lg border border-border-subtle bg-surface-raised p-4 shadow-lg shadow-black/40 md:inset-x-auto md:right-4">
      <p className="text-sm text-neutral-200">
        You have {count} ride{count === 1 ? "" : "s"} saved in this browser. Add{" "}
        {count === 1 ? "it" : "them"} to your account so they sync across devices?
      </p>
      <div className="mt-3 flex justify-end gap-2">
        <button
          type="button"
          onClick={dismissMigration}
          disabled={migrating}
          className="rounded-lg px-3 py-1.5 text-xs font-medium text-neutral-400 transition hover:text-neutral-200 disabled:opacity-50"
        >
          Not now
        </button>
        <button
          type="button"
          onClick={() => {
            setMigrating(true);
            toast.promise(migrateGuestRides(), {
              loading: `Adding ${count} ride${count === 1 ? "" : "s"} to your account…`,
              success: `Added ${count} ride${count === 1 ? "" : "s"} to your account`,
              error: (err) =>
                err instanceof Error ? err.message : "Failed to add rides to your account",
              finally: () => setMigrating(false),
            });
          }}
          disabled={migrating}
          className="rounded-lg bg-accent px-3 py-1.5 text-xs font-medium text-white transition disabled:opacity-50"
        >
          {migrating ? "Adding…" : "Add to my account"}
        </button>
      </div>
    </div>
  );
}
