"use client";

import type { User } from "@supabase/supabase-js";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  deleteCloudRide,
  findCloudRideBySlug,
  loadCloudRides,
  migrateGuestRidesToCloud,
  renameCloudRide,
  saveCloudRide,
  setCloudRideWeather,
} from "@/lib/rides-cloud";
import {
  deleteStoredRide,
  findStoredRideBySlug,
  loadStoredRides,
  renameStoredRide,
  saveStoredRide,
  setStoredRideWeather,
  toRideEntry,
  type StoredRide,
} from "@/lib/storage";
import { createClient } from "@/lib/supabase/client";
import type { CleanedRide, RideEntry, RideWeather } from "@/lib/types";

const MIGRATION_PROMPTED_KEY = "moto-ride-replay:migration-prompted:v1";

function readPromptedIds(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(MIGRATION_PROMPTED_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function markPromptedForUser(userId: string): void {
  if (typeof window === "undefined") return;
  try {
    const ids = readPromptedIds();
    if (!ids.includes(userId)) {
      window.localStorage.setItem(
        MIGRATION_PROMPTED_KEY,
        JSON.stringify([...ids, userId])
      );
    }
  } catch {
    // best-effort; worst case the migration prompt is offered again
  }
}

interface RidesContextValue {
  user: User | null;
  authLoading: boolean;
  rides: RideEntry[];
  ridesLoading: boolean;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  saveRide: (
    ride: CleanedRide,
    fileName: string | null,
    fallbackName: string
  ) => Promise<RideEntry>;
  deleteRide: (id: string) => Promise<void>;
  renameRide: (id: string, name: string) => Promise<void>;
  /** Caches a fetched ride-weather result — see hooks/useRideWeather.ts,
   * the only caller. Not awaited there (a failed cache write just means
   * the next visit re-fetches; it never blocks showing the weather that
   * was already fetched this visit). */
  setRideWeather: (id: string, weather: RideWeather) => Promise<void>;
  findRideBySlug: (slug: string) => Promise<RideEntry | null>;
  pendingMigration: StoredRide[] | null;
  migrateGuestRides: () => Promise<void>;
  dismissMigration: () => void;
}

const RidesContext = createContext<RidesContextValue | null>(null);

export function RidesProvider({ children }: { children: ReactNode }) {
  const supabase = useMemo(() => createClient(), []);
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [rides, setRides] = useState<RideEntry[]>([]);
  const [ridesLoading, setRidesLoading] = useState(true);
  const [pendingMigration, setPendingMigration] = useState<StoredRide[] | null>(null);

  useEffect(() => {
    // Supabase isn't configured (no env vars) — stay permanently
    // signed-out, guest/localStorage mode only.
    if (!supabase) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setAuthLoading(false);
      return;
    }
    let active = true;
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!active) return;
      setUser(session?.user ?? null);
      setAuthLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      setAuthLoading(false);
    });
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [supabase]);

  const reloadRides = useCallback(async () => {
    setRidesLoading(true);
    try {
      if (user) {
        setRides(await loadCloudRides());
      } else {
        setRides(loadStoredRides().map(toRideEntry));
      }
    } finally {
      setRidesLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (authLoading) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    reloadRides();
  }, [authLoading, reloadRides]);

  // First sign-in: offer to migrate any guest rides sitting in localStorage
  // into this account.
  useEffect(() => {
    if (!user || ridesLoading) return;
    if (readPromptedIds().includes(user.id)) return;
    const guestRides = loadStoredRides();
    if (guestRides.length === 0) {
      markPromptedForUser(user.id);
      return;
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPendingMigration(guestRides);
  }, [user, ridesLoading]);

  const migrateGuestRides = useCallback(async () => {
    if (!user || !pendingMigration) return;
    await migrateGuestRidesToCloud(user.id, pendingMigration, rides);
    markPromptedForUser(user.id);
    setPendingMigration(null);
    await reloadRides();
  }, [user, pendingMigration, rides, reloadRides]);

  const dismissMigration = useCallback(() => {
    if (user) markPromptedForUser(user.id);
    setPendingMigration(null);
  }, [user]);

  const signInWithGoogle = useCallback(async () => {
    if (!supabase) {
      console.warn("Sign-in unavailable: Supabase env vars are not configured.");
      return;
    }
    await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
  }, [supabase]);

  const signOut = useCallback(async () => {
    await supabase?.auth.signOut();
  }, [supabase]);

  const saveRide = useCallback(
    async (ride: CleanedRide, fileName: string | null, fallbackName: string) => {
      if (user) {
        const entry = await saveCloudRide(user.id, ride, fileName, fallbackName, rides);
        await reloadRides();
        return entry;
      }
      const stored = saveStoredRide(ride, fileName, fallbackName);
      setRides(loadStoredRides().map(toRideEntry));
      return toRideEntry(stored);
    },
    [user, rides, reloadRides]
  );

  const deleteRide = useCallback(
    async (id: string) => {
      if (user) {
        await deleteCloudRide(id);
        await reloadRides();
        return;
      }
      setRides(deleteStoredRide(id).map(toRideEntry));
    },
    [user, reloadRides]
  );

  const renameRide = useCallback(
    async (id: string, name: string) => {
      if (user) {
        await renameCloudRide(id, name);
        await reloadRides();
        return;
      }
      setRides(renameStoredRide(id, name).map(toRideEntry));
    },
    [user, reloadRides]
  );

  const setRideWeather = useCallback(
    async (id: string, weather: RideWeather) => {
      if (user) {
        await setCloudRideWeather(id, weather);
        await reloadRides();
        return;
      }
      setRides(setStoredRideWeather(id, weather).map(toRideEntry));
    },
    [user, reloadRides]
  );

  const findRideBySlug = useCallback(
    async (slug: string): Promise<RideEntry | null> => {
      if (user) return findCloudRideBySlug(slug);
      const stored = findStoredRideBySlug(slug);
      return stored ? toRideEntry(stored) : null;
    },
    [user]
  );

  const value: RidesContextValue = {
    user,
    authLoading,
    rides,
    ridesLoading,
    signInWithGoogle,
    signOut,
    saveRide,
    deleteRide,
    renameRide,
    setRideWeather,
    findRideBySlug,
    pendingMigration,
    migrateGuestRides,
    dismissMigration,
  };

  return <RidesContext.Provider value={value}>{children}</RidesContext.Provider>;
}

export function useRides(): RidesContextValue {
  const ctx = useContext(RidesContext);
  if (!ctx) throw new Error("useRides must be used within a RidesProvider");
  return ctx;
}
