import demoRideData from "./demo-ride.json";
import type { CleanedRide } from "./types";

// One fixed ride bundled with the app, so a first-time visitor has something
// to ride before uploading anything. It's a twisty stretch of Mulholland
// Highway, and it opens at /ride/demo like any saved ride.
export const DEMO_RIDE = demoRideData as CleanedRide;
export const DEMO_SLUG = "demo";
