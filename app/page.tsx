"use client";

import DropTarget from "@/components/DropTarget";
import HomeSignInCard from "@/components/HomeSignInCard";
import RidesLibrary from "@/components/RidesLibrary";
import RideStory from "@/components/home/RideStory";
import { useRideUpload } from "@/hooks/useRideUpload";
import { useRides } from "@/hooks/useRides";
import { DEMO_RIDE } from "@/lib/demoRoute";

export default function Home() {
  const { rides, ridesLoading, user, authLoading } = useRides();
  const { upload, loading, error } = useRideUpload();

  // Someone with rides came for their rides: open on the latest one and put
  // the log right below, instead of walking them through the tour again.
  const latest = rides.find((r) => r.ride.points.length >= 2);
  const hasRides = !ridesLoading && rides.length > 0;

  return (
    <main className="flex-1">
      <DropTarget onFile={upload} disabled={loading} />
      <RideStory
        points={(latest?.ride ?? DEMO_RIDE).points}
        chapters={!hasRides}
        uploading={loading}
        uploadError={error}
        onFile={upload}
      />
      <div className="mx-auto max-w-[90rem] space-y-16 px-5 py-16 empty:hidden sm:px-8">
        <RidesLibrary />
        {!authLoading && !user && <HomeSignInCard />}
      </div>
    </main>
  );
}
