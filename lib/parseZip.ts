import JSZip from "jszip";
import Papa from "papaparse";
import type {
  AccelerometerRow,
  LocationRow,
  MetadataRow,
  OrientationRow,
  RawRideData,
} from "./types";

function parseCsv<T>(text: string): T[] {
  const result = Papa.parse<T>(text, {
    header: true,
    dynamicTyping: true,
    skipEmptyLines: true,
  });
  return result.data;
}

/** Find a zip entry by filename, case-insensitively, ignoring any folder prefix. */
function findEntry(
  zip: JSZip,
  filename: string
): JSZip.JSZipObject | undefined {
  const target = filename.toLowerCase();
  return Object.values(zip.files).find(
    (f) => !f.dir && f.name.toLowerCase().split("/").pop() === target
  );
}

export async function parseRideZip(file: File | Blob): Promise<RawRideData> {
  const zip = await JSZip.loadAsync(file);

  const requiredEntries: Record<string, JSZip.JSZipObject | undefined> = {
    "Location.csv": findEntry(zip, "Location.csv"),
    "Orientation.csv": findEntry(zip, "Orientation.csv"),
    "Accelerometer.csv": findEntry(zip, "Accelerometer.csv"),
    "Metadata.csv": findEntry(zip, "Metadata.csv"),
  };

  const missing = Object.entries(requiredEntries)
    .filter(([, entry]) => !entry)
    .map(([name]) => name);
  if (missing.length > 0) {
    throw new Error(
      `ZIP is missing required file(s): ${missing.join(", ")}. Make sure this is a Sensor Logger export.`
    );
  }

  const [locationText, orientationText, accelerometerText, metadataText] =
    await Promise.all([
      requiredEntries["Location.csv"]!.async("text"),
      requiredEntries["Orientation.csv"]!.async("text"),
      requiredEntries["Accelerometer.csv"]!.async("text"),
      requiredEntries["Metadata.csv"]!.async("text"),
    ]);

  return {
    location: parseCsv<LocationRow>(locationText),
    orientation: parseCsv<OrientationRow>(orientationText),
    accelerometer: parseCsv<AccelerometerRow>(accelerometerText),
    metadata: parseCsv<MetadataRow>(metadataText),
  };
}
