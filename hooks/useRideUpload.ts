"use client";

import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { toast } from "sonner";
import { useRides } from "@/hooks/useRides";
import type { AppLocale } from "@/i18n/request";
import { cleanAndMergeRide } from "@/lib/clean";
import { intlLocaleFor } from "@/lib/locale-format";
import { parseRideZip } from "@/lib/parseZip";
import { formatRideDate } from "@/lib/stats";
import { stripZipExtension } from "@/lib/storage";

/** Parse, clean, save, then open the ride. Shared by the upload button and
 * the page-wide drop target so both show the same progress and errors. */
export function useRideUpload() {
  const router = useRouter();
  const { saveRide } = useRides();
  const t = useTranslations("upload");
  const tStats = useTranslations("statsDashboard");
  const intlLocale = intlLocaleFor(useLocale() as AppLocale);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const upload = useCallback(
    async (file: File) => {
      if (!file.name.toLowerCase().endsWith(".zip")) {
        setError(t("notAZip"));
        // The inline message sits in the hero, which may be off-screen.
        toast.error(t("notAZip"));
        return;
      }
      setLoading(true);
      setError(null);

      const flow = (async () => {
        const cleaned = cleanAndMergeRide(await parseRideZip(file));
        if (cleaned.points.length === 0) throw new Error(t("noUsableFixes"));
        const { recordingEpochMs, recordingTimezone, deviceName } = cleaned.metadata;
        const date =
          formatRideDate(recordingEpochMs, recordingTimezone, intlLocale) ?? tStats("rideFallback");
        const entry = await saveRide(
          cleaned,
          stripZipExtension(file.name),
          deviceName ? `${date} — ${deviceName}` : date
        );
        router.push(`/ride/${entry.slug}`);
      })();

      toast.promise(flow, {
        loading: t("toastLoading"),
        success: t("toastSuccess"),
        error: (err) => (err instanceof Error ? err.message : t("toastErrorFallback")),
      });

      try {
        await flow;
      } catch (err) {
        setError(err instanceof Error ? err.message : t("toastErrorFallback"));
      } finally {
        setLoading(false);
      }
    },
    [router, saveRide, intlLocale, t, tStats]
  );

  return { upload, loading, error };
}
