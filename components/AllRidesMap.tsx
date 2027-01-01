"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import type { RideEntry } from "@/lib/types";
import VectorAllRidesMap from "./VectorAllRidesMap";

// Only for browsers that can't draw the vector map.
const TileAllRidesMap = dynamic(() => import("./TileAllRidesMap"), { ssr: false });

interface AllRidesMapProps {
  rides: RideEntry[];
  hiddenIds: Set<string>;
  activeId: string | null;
  onActiveChange: (id: string | null) => void;
}

export default function AllRidesMap(props: AllRidesMapProps) {
  const [canDraw, setCanDraw] = useState(true);
  return canDraw ? (
    <VectorAllRidesMap {...props} onUnavailable={() => setCanDraw(false)} />
  ) : (
    <TileAllRidesMap {...props} />
  );
}
