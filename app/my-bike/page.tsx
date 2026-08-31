"use client";

import { motion, useReducedMotion } from "framer-motion";
import { useRouter } from "next/navigation";
import { useEffect, useState, type SubmitEvent } from "react";
import BikeForm, { EMPTY_BIKE_FORM_VALUES, type BikeFormValues } from "@/components/BikeForm";
import BikeFunFacts from "@/components/BikeFunFacts";
import BikeSkeleton from "@/components/BikeSkeleton";
import StatTile from "@/components/StatTile";
import { useRides } from "@/hooks/useRides";
import { loadBike, saveBike, type Bike, type BikeInput } from "@/lib/bike-cloud";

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

function formatDateReadable(iso: string | null): string {
  if (!iso) return "—";
  const date = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(date);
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
  const [kenteken, setKenteken] = useState("");
  const [looking, setLooking] = useState(false);
  const [lookupResult, setLookupResult] = useState<LookupResult | null>(null);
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
      if (!res.ok) throw new Error(json.error || "Lookup failed");
      setLookupResult(json as LookupResult);
    } catch (err) {
      setLookupError(err instanceof Error ? err.message : "Lookup failed");
    } finally {
      setLooking(false);
    }
  };

  const handleSave = async (input: BikeInput) => {
    const bike = await saveBike(userId, input);
    onSaved(bike);
  };

  return (
    <section className="mt-8">
      <p className="text-sm leading-relaxed text-neutral-400">
        Enter your motorcycle&apos;s license plate to automatically pull its details from the
        Dutch RDW vehicle registry.
      </p>

      <form onSubmit={handleLookup} className="mt-4 flex flex-col gap-2 sm:flex-row">
        <input
          type="text"
          value={kenteken}
          disabled={looking}
          onChange={(e) => setKenteken(e.target.value)}
          placeholder="License plate (kenteken)"
          className="w-full max-w-xs rounded-lg border border-border-subtle bg-transparent px-3 py-2 text-sm uppercase tracking-wide text-neutral-200 transition focus:border-accent/50 focus:outline-none disabled:opacity-50"
        />
        <button
          type="submit"
          disabled={looking || !kenteken.trim()}
          className="shrink-0 rounded-lg border border-border-subtle bg-surface-raised px-4 py-2 text-sm font-medium text-neutral-200 transition hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
        >
          {looking ? "Looking up…" : "Look up"}
        </button>
      </form>
      {lookupError && <p className="mt-2 text-sm text-redline">{lookupError}</p>}

      {lookupResult && (
        <BikeForm
          // Remounts the form (fresh internal state) whenever a new
          // lookup result comes in — found vs. not-found need different
          // initial values, and a stale filled-in draft from a previous
          // attempt shouldn't linger.
          key={lookupResult.found ? "found" : "not-found"}
          initialValues={
            lookupResult.found
              ? lookupToFormValues(lookupResult)
              : { ...EMPTY_BIKE_FORM_VALUES, licensePlate: kenteken.replace(/[\s-]/g, "").toUpperCase() }
          }
          notice={
            lookupResult.found
              ? undefined
              : "Couldn't automatically retrieve vehicle information for this plate. Enter the details manually below."
          }
          submitLabel="Save bike"
          onSubmit={handleSave}
        />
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
  const [editing, setEditing] = useState(false);

  const heading = bike.nickname || [bike.brand, bike.model].filter(Boolean).join(" ") || "My bike";

  const handleSave = async (input: BikeInput) => {
    const updated = await saveBike(userId, input);
    onUpdated(updated);
    setEditing(false);
  };

  if (editing) {
    return (
      <section className="mt-8">
        <BikeForm
          initialValues={bikeToFormValues(bike)}
          submitLabel="Save changes"
          onCancel={() => setEditing(false)}
          onSubmit={handleSave}
        />
      </section>
    );
  }

  return (
    <>
      <section className="mt-8">
        <div className="flex items-baseline justify-between gap-3 border-b border-border-subtle pb-2">
          <h2 className="font-display text-lg font-semibold tracking-wide text-neutral-200">
            {heading}
          </h2>
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="shrink-0 text-xs font-medium text-neutral-400 transition hover:text-accent"
          >
            Edit
          </button>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
          <StatTile label="License plate" value={bike.licensePlate || "—"} />
          <StatTile label="Brand" value={bike.brand || "—"} />
          <StatTile label="Model" value={bike.model || "—"} />
          <StatTile label="Vehicle type" value={bike.vehicleType || "—"} />
          <StatTile label="Color" value={bike.color || "—"} />
          <StatTile
            label="Weight"
            value={bike.weightKg != null ? String(bike.weightKg) : "—"}
            unit={bike.weightKg != null ? "kg" : undefined}
          />
          <StatTile label="First registered" value={formatDateReadable(bike.firstRegistered)} />
        </div>
      </section>

      <BikeFunFacts
        brand={bike.brand}
        model={bike.model}
        vehicleType={bike.vehicleType}
        facts={bike.funFacts}
        onFactsUpdated={(funFacts) => onUpdated({ ...bike, funFacts })}
      />
    </>
  );
}

function MyBikeHeader() {
  return (
    <>
      <h1 className="font-display text-3xl font-semibold tracking-tight text-neutral-100 sm:text-4xl">
        My Bike
      </h1>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-neutral-400">
        A just-for-fun profile of your motorcycle — not tied to any of your saved rides.
      </p>
    </>
  );
}

export default function MyBikePage() {
  const { user, authLoading } = useRides();
  const router = useRouter();
  const shouldReduceMotion = useReducedMotion();
  // undefined = not loaded yet, null = loaded, no bike record exists.
  const [bike, setBike] = useState<Bike | null | undefined>(undefined);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && !user) router.replace("/");
  }, [authLoading, user, router]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    loadBike()
      .then((loaded) => {
        if (active) setBike(loaded);
      })
      .catch((err) => {
        if (active) setLoadError(err instanceof Error ? err.message : "Failed to load your bike");
      });
    return () => {
      active = false;
    };
  }, [user]);

  if (authLoading || !user || (bike === undefined && !loadError)) {
    return (
      <main className="flex-1 px-4 pb-16 pt-10 sm:px-8 md:pt-14">
        <div className="mx-auto max-w-2xl">
          <MyBikeHeader />
          <div className="mt-8">
            <BikeSkeleton />
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="flex-1 px-4 pb-16 pt-10 sm:px-8 md:pt-14">
      <div className="mx-auto max-w-2xl">
        <MyBikeHeader />

        {loadError && <p className="mt-4 text-sm text-redline">{loadError}</p>}

        {!loadError && (
          // One coordinated reveal for the page's primary content
          // (either the bike profile + fun facts, or the setup flow) —
          // mount-triggered, this is the page's own main content on
          // load, not something scrolled into view later.
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: "easeOut" }}
          >
            {bike ? (
              <BikeProfile userId={user.id} bike={bike} onUpdated={setBike} />
            ) : (
              <BikeSetupFlow userId={user.id} onSaved={setBike} />
            )}
          </motion.div>
        )}
      </div>
    </main>
  );
}
