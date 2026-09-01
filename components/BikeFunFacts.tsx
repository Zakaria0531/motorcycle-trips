"use client";

import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";

interface BikeFunFactsProps {
  brand: string | null;
  model: string | null;
  vehicleType: string | null;
  facts: string[] | null;
  onFactsUpdated: (facts: string[]) => void;
}

/** Displays cached `bikes.fun_facts` as-is with no API call. Only calls
 * app/api/bike/fun-facts on two triggers: once, automatically, the first
 * time this mounts with no cached facts yet (guarded by
 * `autoTriggeredRef` so it can never double-fire), or on an explicit
 * Regenerate click. A routine page load/refresh with facts already
 * cached hits neither path. */
export default function BikeFunFacts({
  brand,
  model,
  vehicleType,
  facts,
  onFactsUpdated,
}: BikeFunFactsProps) {
  const t = useTranslations("bikeFunFacts");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const autoTriggeredRef = useRef(false);

  const hasFacts = !!facts && facts.length > 0;
  const canGenerate = !!(brand || model || vehicleType);

  const generate = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/bike/fun-facts", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ brand, model, vehicleType }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || t("errorFallback"));
      onFactsUpdated(json.funFacts as string[]);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("errorFallback"));
    } finally {
      setLoading(false);
    }
  }, [brand, model, vehicleType, onFactsUpdated, t]);

  useEffect(() => {
    if (autoTriggeredRef.current || hasFacts || !canGenerate) return;
    autoTriggeredRef.current = true;
    generate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasFacts, canGenerate]);

  return (
    <section className="mt-10 border-t border-border-subtle pt-8">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-lg font-semibold tracking-wide text-neutral-200">
          {t("title")}
        </h2>
        {hasFacts && (
          <button
            type="button"
            onClick={generate}
            disabled={loading}
            className="shrink-0 text-xs font-medium text-neutral-400 transition hover:text-accent disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? t("regenerating") : t("regenerate")}
          </button>
        )}
      </div>

      {loading && !hasFacts && <p className="mt-3 text-sm text-neutral-500">{t("generating")}</p>}
      {!loading && !hasFacts && !canGenerate && (
        <p className="mt-3 text-sm text-neutral-500">{t("needsBrandOrModel")}</p>
      )}
      {error && <p className="mt-3 text-sm text-redline">{error}</p>}
      {hasFacts && (
        <ol className="mt-4 divide-y divide-border-subtle border-t border-border-subtle">
          {facts!.map((fact, i) => (
            <li key={i} className="flex gap-4 py-4">
              <span className="shrink-0 font-mono text-2xl font-medium tabular-nums text-accent">
                {String(i + 1).padStart(2, "0")}
              </span>
              <p className="text-sm leading-relaxed text-neutral-300">{fact}</p>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
