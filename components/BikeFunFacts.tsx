"use client";

import { motion } from "framer-motion";
import { RefreshCw } from "lucide-react";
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
    <section>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="display text-4xl text-neutral-100 sm:text-5xl">{t("title")}</h2>
        {hasFacts && (
          <button type="button" onClick={generate} disabled={loading} className="btn btn-quiet">
            <RefreshCw size={17} className={loading ? "animate-spin" : ""} />
            {loading ? t("regenerating") : t("regenerate")}
          </button>
        )}
      </div>

      {loading && !hasFacts && (
        <p role="status" className="mt-5 text-neutral-400">
          {t("generating")}
        </p>
      )}
      {!loading && !hasFacts && !canGenerate && <p className="mt-5 text-neutral-400">{t("needsBrandOrModel")}</p>}
      {error && (
        <p role="alert" className="mt-5 text-redline">
          {error}
        </p>
      )}
      {hasFacts && (
        <ul className={`mt-8 grid gap-x-10 gap-y-9 transition-opacity md:grid-cols-2 ${loading ? "opacity-40" : ""}`}>
          {facts!.map((fact, i) => (
            <motion.li
              key={fact}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.7, delay: (i % 2) * 0.08, ease: [0.16, 1, 0.3, 1] }}
              className="max-w-[54ch] border-t border-border-subtle pt-5 text-lg leading-relaxed text-neutral-200"
            >
              {fact}
            </motion.li>
          ))}
        </ul>
      )}
    </section>
  );
}
