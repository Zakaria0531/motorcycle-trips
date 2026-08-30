"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { findStoredRideBySlug, getStoredRideLabel, type StoredRide } from "@/lib/storage";

const RideView = dynamic(() => import("@/components/RideView"), {
  ssr: false,
  loading: () => (
    <div className="mx-auto max-w-5xl py-24 text-center text-sm text-neutral-500">
      Loading map…
    </div>
  ),
});

// undefined = still checking localStorage, null = no match for this slug.
type LookupState = StoredRide | null | undefined;

export default function RidePage() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const [stored, setStored] = useState<LookupState>(undefined);

  // localStorage only exists client-side, so the lookup happens after mount
  // — the same pattern used elsewhere in this app to avoid a server/client
  // hydration mismatch (the server can't know what's in the visitor's
  // localStorage, so both first paint the same "checking" state).
  useEffect(() => {
    const slug = params?.slug;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setStored(typeof slug === "string" ? findStoredRideBySlug(slug) : null);
  }, [params]);

  if (stored === undefined) {
    return (
      <main className="flex-1 px-4 pb-10 sm:px-8">
        <div className="mx-auto max-w-5xl py-24 text-center text-sm text-neutral-500">
          Loading ride…
        </div>
      </main>
    );
  }

  if (stored === null) {
    return (
      <main className="flex-1 px-4 pb-10 sm:px-8">
        <div className="mx-auto max-w-md py-24 text-center">
          <h1 className="text-lg font-semibold text-neutral-100">Ride not found</h1>
          <p className="mt-2 text-sm text-neutral-500">
            This ride isn&apos;t saved in this browser. Saved rides are stored in{" "}
            <code>localStorage</code>, so they only exist in the browser that saved them.
          </p>
          <Link
            href="/"
            className="mt-6 inline-block rounded-lg border border-border-subtle bg-surface-raised px-4 py-2 text-sm font-medium text-neutral-200 transition hover:text-white"
          >
            &larr; Back to upload
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="flex-1 px-4 py-10 sm:px-8">
      <RideView
        ride={stored.ride}
        rideLabel={getStoredRideLabel(stored)}
        onReset={() => router.push("/")}
      />
    </main>
  );
}
