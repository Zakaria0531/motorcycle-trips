"use client";

import { motion, useReducedMotion } from "framer-motion";
import { LoaderCircle, Pencil, Search } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState, type ReactNode, type SubmitEvent } from "react";
import BikeForm, { EMPTY_BIKE_FORM_VALUES, type BikeFormValues } from "@/components/BikeForm";
import BikeFunFacts from "@/components/BikeFunFacts";
import BikeSkeleton from "@/components/BikeSkeleton";
import GoogleIcon from "@/components/GoogleIcon";
import PageHeader from "@/components/PageHeader";
import Plate from "@/components/Plate";
import StatTile from "@/components/StatTile";
import { useRides } from "@/hooks/useRides";
import type { AppLocale } from "@/i18n/request";
import { loadBike, saveBike, type Bike, type BikeInput } from "@/lib/bike-cloud";
import { intlLocaleFor } from "@/lib/locale-format";
import { formatPlate } from "@/lib/plate";

interface LookupResult {
  found: boolean;
  licensePlate?: string;
  brand?: string | null;
  model?: string | null;
  vehicleType?: string | null;
  color?: string | null;
  weightKg?: number | null;
  firstRegistered?: string | null;
}

function formatDateReadable(iso: string | null, intlLocale: string): string {
  if (!iso) return "—";
  const date = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat(intlLocale, { dateStyle: "medium" }).format(date);
}

function bikeToFormValues(bike: Bike): BikeFormValues {
  return {
    licensePlate: bike.licensePlate ?? "",
    brand: bike.brand ?? "",
    model: bike.model ?? "",
    vehicleType: bike.vehicleType ?? "",
    color: bike.color ?? "",
    weightKg: bike.weightKg != null ? String(bike.weightKg) : "",
    firstRegistered: bike.firstRegistered ?? "",
    nickname: bike.nickname ?? "",
  };
}

function lookupToFormValues(result: LookupResult): BikeFormValues {
  return {
    licensePlate: result.licensePlate ?? "",
    brand: result.brand ?? "",
    model: result.model ?? "",
    vehicleType: result.vehicleType ?? "",
    color: result.color ?? "",
    weightKg: result.weightKg != null ? String(result.weightKg) : "",
    firstRegistered: result.firstRegistered ?? "",
    nickname: "",
  };
}

function BikeSetupFlow({
  userId,
  onSaved,
}: {
  userId: string;
  onSaved: (bike: Bike) => void;
}) {
  const t = useTranslations("myBike");
  const tBikeForm = useTranslations("bikeForm");
  const [kenteken, setKenteken] = useState("");
  const [looking, setLooking] = useState(false);
  const [lookupResult, setLookupResult] = useState<LookupResult | null>(null);
  const [lookupCount, setLookupCount] = useState(0);
  const [lookupError, setLookupError] = useState<string | null>(null);

  const handleLookup = async (e: SubmitEvent) => {
    e.preventDefault();
    if (!kenteken.trim()) return;
    setLooking(true);
    setLookupError(null);
    setLookupResult(null);
    try {
      const res = await fetch(`/api/bike/lookup?kenteken=${encodeURIComponent(kenteken)}`);
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || t("lookupErrorFallback"));
      setLookupResult(json as LookupResult);
      setLookupCount((n) => n + 1);
    } catch (err) {
      setLookupError(err instanceof Error ? err.message : t("lookupErrorFallback"));
    } finally {
      setLooking(false);
    }
  };

  const handleSave = async (input: BikeInput) => {
    const bike = await saveBike(userId, input);
    onSaved(bike);
  };

  return (
    <section className="mt-14">
      <form onSubmit={handleLookup}>
        <label htmlFor="kenteken" className="block max-w-[52ch] text-neutral-300">
          {t("lookupIntro")}
        </label>
        <div className="mt-6 flex flex-wrap items-center gap-5">
          <Plate className="text-[clamp(2.25rem,9vw,4.25rem)]">
            <input
              id="kenteken"
              type="text"
              value={kenteken}
              disabled={looking}
              onChange={(e) => setKenteken(e.target.value)}
              onBlur={() => setKenteken(formatPlate(kenteken))}
              placeholder="MB-12-34"
              maxLength={11}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              className="plate-text w-[6.4em] bg-transparent px-[0.3em] py-[0.12em] text-center placeholder:text-[#14110a]/30 focus:outline-none"
            />
          </Plate>
          <button type="submit" disabled={looking || !kenteken.trim()} className="btn btn-primary">
            {looking ? <LoaderCircle size={18} className="animate-spin" /> : <Search size={18} />}
            {looking ? t("lookingUp") : t("lookUp")}
          </button>
        </div>
      </form>
      {lookupError && (
        <p role="alert" className="mt-4 text-redline">
          {lookupError}
        </p>
      )}

      {lookupResult && (
        <motion.div
          // A fresh form for every lookup: a half-edited draft from the
          // previous plate must not linger.
          key={lookupCount}
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
        >
          <BikeForm
            initialValues={
              lookupResult.found
                ? lookupToFormValues(lookupResult)
                : { ...EMPTY_BIKE_FORM_VALUES, licensePlate: kenteken.replace(/[\s-]/g, "").toUpperCase() }
            }
            notice={lookupResult.found ? undefined : t("notFoundNotice")}
            submitLabel={tBikeForm("saveBike")}
            onSubmit={handleSave}
          />
        </motion.div>
      )}
    </section>
  );
}

function BikeProfile({
  userId,
  bike,
  onUpdated,
}: {
  userId: string;
  bike: Bike;
  onUpdated: (bike: Bike) => void;
}) {
  const t = useTranslations("myBike");
  const tBikeForm = useTranslations("bikeForm");
  const intlLocale = intlLocaleFor(useLocale() as AppLocale);
  const [editing, setEditing] = useState(false);

  const heading = bike.nickname || [bike.brand, bike.model].filter(Boolean).join(" ") || t("defaultHeading");

  const handleSave = async (input: BikeInput) => {
    const updated = await saveBike(userId, input);
    onUpdated(updated);
    setEditing(false);
  };

  if (editing) {
    return (
      <BikeForm
        initialValues={bikeToFormValues(bike)}
        submitLabel={tBikeForm("saveChanges")}
        onCancel={() => setEditing(false)}
        onSubmit={handleSave}
      />
    );
  }

  return (
    <div className="mt-14 space-y-24">
      <section>
        {bike.licensePlate && (
          <Plate className="text-[clamp(2.25rem,9vw,4.25rem)]">
            <span className="plate-text px-[0.45em] py-[0.12em]">{formatPlate(bike.licensePlate)}</span>
          </Plate>
        )}
        <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
          <h2 className="display text-4xl text-neutral-100 sm:text-6xl">{heading}</h2>
          <button type="button" onClick={() => setEditing(true)} className="btn btn-quiet">
            <Pencil size={17} />
            {t("edit")}
          </button>
        </div>
        <div className="mt-10 grid grid-cols-2 gap-x-8 gap-y-10 lg:grid-cols-3">
          <StatTile label={tBikeForm("brand")} value={bike.brand || "—"} />
          <StatTile label={tBikeForm("model")} value={bike.model || "—"} />
          <StatTile label={tBikeForm("vehicleType")} value={bike.vehicleType || "—"} />
          <StatTile label={tBikeForm("color")} value={bike.color || "—"} />
          <StatTile
            label={tBikeForm("weight").replace(/\s*\(kg\)$/, "")}
            value={bike.weightKg ?? "—"}
            unit={bike.weightKg != null ? t("weightUnit") : undefined}
            format={(v) => v.toFixed(0)}
          />
          <StatTile label={tBikeForm("firstRegistered")} value={formatDateReadable(bike.firstRegistered, intlLocale)} />
        </div>
      </section>

      <BikeFunFacts
        brand={bike.brand}
        model={bike.model}
        vehicleType={bike.vehicleType}
        facts={bike.funFacts}
        onFactsUpdated={(funFacts) => onUpdated({ ...bike, funFacts })}
      />
    </div>
  );
}

function PageBody({ children }: { children: ReactNode }) {
  const t = useTranslations("myBike");
  return (
    <main className="flex-1">
      <div className="mx-auto max-w-[90rem] px-5 pb-24 sm:px-8">
        <PageHeader title={t("title")}>{t("subtitle")}</PageHeader>
        {children}
      </div>
    </main>
  );
}

function SignInPrompt() {
  const { signInWithGoogle } = useRides();
  const t = useTranslations("myBike");

  return (
    <div className="mt-14">
      <Plate className="text-[clamp(2.25rem,9vw,4.25rem)]">
        <span aria-hidden="true" className="plate-text px-[0.45em] py-[0.12em] text-[#14110a]/35">
          MB-12-34
        </span>
      </Plate>
      <p className="mt-8 text-lg text-neutral-300">{t("signIn.message")}</p>
      <button type="button" onClick={signInWithGoogle} className="btn btn-primary mt-5">
        <GoogleIcon size={18} />
        {t("signIn.button")}
      </button>
    </div>
  );
}

export default function MyBikePage() {
  const { user, authLoading } = useRides();
  const t = useTranslations("myBike");
  const shouldReduceMotion = useReducedMotion();
  // undefined = not loaded yet, null = loaded, no bike record exists.
  const [bike, setBike] = useState<Bike | null | undefined>(undefined);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    let active = true;
    loadBike()
      .then((loaded) => {
        if (active) setBike(loaded);
      })
      .catch((err) => {
        if (active) setLoadError(err instanceof Error ? err.message : t("loadErrorFallback"));
      });
    return () => {
      active = false;
    };
  }, [user, t]);

  if (authLoading) {
    return (
      <PageBody>
        <BikeSkeleton />
      </PageBody>
    );
  }

  // Signed out, this page explains itself instead of redirecting. Signing in
  // flips `user`, which re-renders straight into the loading effect above.
  if (!user) {
    return (
      <PageBody>
        <SignInPrompt />
      </PageBody>
    );
  }

  if (loadError) {
    return (
      <PageBody>
        <p role="alert" className="mt-10 text-redline">
          {loadError}
        </p>
      </PageBody>
    );
  }

  if (bike === undefined) {
    return (
      <PageBody>
        <BikeSkeleton />
      </PageBody>
    );
  }

  return (
    <PageBody>
      <motion.div
        initial={shouldReduceMotion ? false : { opacity: 0, y: 28 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
      >
        {bike ? (
          <BikeProfile userId={user.id} bike={bike} onUpdated={setBike} />
        ) : (
          <BikeSetupFlow userId={user.id} onSaved={setBike} />
        )}
      </motion.div>
    </PageBody>
  );
}
