"use client";

import { useCallback, useRef, useState } from "react";
import { toast } from "sonner";
import { cleanAndMergeRide } from "@/lib/clean";
import { parseRideZip } from "@/lib/parseZip";
import type { CleanedRide } from "@/lib/types";

interface UploadZoneProps {
  /** Awaited as part of the parse+save toast below — return its save
   * promise (don't fire-and-forget it) so a save failure surfaces as an
   * error toast, not a silent one. */
  onLoaded: (ride: CleanedRide, fileName: string) => void | Promise<void>;
}

export default function UploadZone({ onLoaded }: UploadZoneProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFile = useCallback(
    async (file: File) => {
      if (!file.name.toLowerCase().endsWith(".zip")) {
        setError("Please upload a .zip file exported from Sensor Logger.");
        return;
      }
      setLoading(true);
      setError(null);

      // One promise for the whole parse -> clean -> save flow, handed to
      // both toast.promise (for the loading/success/error toast) and our
      // own try/catch (for the existing inline dropzone error message) —
      // same promise, two independent .then/.catch consumers, so the work
      // itself only runs once.
      const flow = (async () => {
        const raw = await parseRideZip(file);
        const cleaned = cleanAndMergeRide(raw);
        if (cleaned.points.length === 0) {
          throw new Error(
            "No usable GPS fixes remained after cleaning (all fixes were low-accuracy or invalid). Check the export."
          );
        }
        await onLoaded(cleaned, file.name);
      })();

      toast.promise(flow, {
        loading: "Parsing and saving ride…",
        success: "Ride saved",
        error: (err) => (err instanceof Error ? err.message : "Failed to parse the ride export."),
      });

      try {
        await flow;
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to parse the ride export.");
      } finally {
        setLoading(false);
      }
    },
    [onLoaded]
  );

  return (
    <div className="mx-auto max-w-xl">
      <label
        onDragOver={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragActive(false);
          const file = e.dataTransfer.files?.[0];
          if (file) handleFile(file);
        }}
        className={`flex cursor-pointer flex-col items-center gap-3 rounded-xl border-2 border-dashed p-10 text-center transition ${
          dragActive
            ? "border-accent bg-accent/10"
            : "border-border-subtle bg-surface hover:border-neutral-600"
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".zip"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleFile(file);
            e.target.value = "";
          }}
        />

        <div className="text-4xl">🏍️</div>

        {loading ? (
          <>
            <div className="text-sm font-medium text-neutral-200">Parsing ride data…</div>
            <div className="text-xs text-neutral-500">
              Unzipping, cleaning GPS fixes, and merging sensor streams
            </div>
          </>
        ) : (
          <>
            <div className="text-sm font-medium text-neutral-200">
              Drop a Sensor Logger export here, or click to browse
            </div>
            <div className="text-xs text-neutral-500">
              Expects a .zip with Location.csv, Orientation.csv, Accelerometer.csv, Metadata.csv
            </div>
          </>
        )}
      </label>

      {error && (
        <div className="mt-3 rounded-lg border border-red-900/50 bg-red-950/40 px-4 py-3 text-sm text-red-300">
          {error}
        </div>
      )}
    </div>
  );
}
