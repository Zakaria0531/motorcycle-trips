"use client";

import { useState } from "react";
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
  // Decided only once loading settles, so the page keeps its height while
  // the list reloads after a rename, delete or weather update.
  const [showTour, setShowTour] = useState(false);
  const noRides = rides.length === 0;
  if (!ridesLoading && showTour !== noRides) setShowTour(noRides);

  // A reload hands out new copies of the same rides. Hold on to the points
  // of the current one, or the 3D scene would restart each time.
  const latest = rides.find((r) => r.ride.points.length >= 2);
  const latestId = latest?.id ?? null;
  const [hero, setHero] = useState({ id: latestId, points: (latest?.ride ?? DEMO_RIDE).points });
  if (hero.id !== latestId) setHero({ id: latestId, points: (latest?.ride ?? DEMO_RIDE).points });

  return (
    <main className="flex-1">
      <DropTarget onFile={upload} disabled={loading} />
      <RideStory
        points={hero.points}
        chapters={showTour}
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
