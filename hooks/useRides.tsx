"use client";

import type { User } from "@supabase/supabase-js";
import { useTranslations } from "next-intl";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { toast } from "sonner";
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
import { displayNameForUser } from "@/lib/userDisplay";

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
  /** Sets (or, given a blank string, clears) the user's custom display
   * name override — see lib/userDisplay.ts. Resolves to whether it
   * succeeded; fires its own error toast on failure, same convention as
   * deleteRide/renameRide. */
  updateDisplayName: (displayName: string) => Promise<boolean>;
  saveRide: (
    ride: CleanedRide,
    fileName: string | null,
    fallbackName: string
  ) => Promise<RideEntry>;
  /** Resolves to whether the delete succeeded — RidesLibrary uses this to
   * revert a row's pending "Deleting…" state on failure (the error toast
   * itself is already fired in here, this is just the outcome signal). */
  deleteRide: (id: string) => Promise<boolean>;
  /** Same success/failure signal as deleteRide, for the same reason. */
  renameRide: (id: string, name: string) => Promise<boolean>;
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
  const t = useTranslations("toasts");
  const supabase = useMemo(() => createClient(), []);
  const [user, setUser] = useState<User | null>(null);
  // Mirrors `user`'s id outside React state so the auth listener can tell
  // whether an event actually changed who's signed in — see the comment
  // above the listener for why this can't just read `user` from the
  // effect's closure (stale) or compare inside setUser's updater (side
  // effects there can double-fire under StrictMode's updater re-invoke).
  const lastKnownUserIdRef = useRef<string | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [rides, setRides] = useState<RideEntry[]>([]);
  const [ridesLoading, setRidesLoading] = useState(true);
  // Tied to the account it was offered to, so it never shows for someone else.
  const [migrationOffer, setMigrationOffer] = useState<{ userId: string; rides: StoredRide[] } | null>(
    null
  );
  const pendingMigration = user && migrationOffer?.userId === user.id ? migrationOffer.rides : null;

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
    // onAuthStateChange fires for housekeeping events too — not just
    // genuine sign-in/sign-out. Reassigning `user` to a fresh object on
    // those events, even though the signed-in user hasn't changed, would
    // change reloadRides' identity (it depends on `user`) and re-trigger
    // the reload effect below, causing a visible reload/flash of the ride
    // log every time the tab regains focus. Comparing ids and returning
    // the *same* `prev` reference when nothing actually changed makes
    // React bail out of the state update entirely (Object.is on the
    // returned value), so only a real user change propagates further.
    //
    // The toasts need the *same* id comparison, not just an event-name
    // check — checking only `event === "SIGNED_IN"` looked sufficient
    // (and was assumed so by an earlier version of this fix) but isn't:
    // Supabase's GoTrueClient re-validates the session on tab focus via
    // `_recoverAndRefresh`, and when the existing session is still valid
    // (the common case — nowhere near expiry) it re-notifies subscribers
    // with a literal "SIGNED_IN" event for the *same* user, not
    // "TOKEN_REFRESHED". An event-name-only filter can't tell that apart
    // from an actual sign-in, since both fire the identical event string.
    // `lastKnownUserIdRef` (updated here, read fresh on every event —
    // unlike `user` from this effect's closure, which would be frozen at
    // whatever it was when the effect first ran) is what actually
    // distinguishes "the id changed" from "Supabase re-confirmed the id
    // that was already current".
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      const nextUserId = session?.user?.id ?? null;
      const idChanged = lastKnownUserIdRef.current !== nextUserId;
      lastKnownUserIdRef.current = nextUserId;

      setUser((prev) => (prev?.id === nextUserId ? prev : (session?.user ?? null)));
      setAuthLoading(false);

      if (!idChanged) return;

      if (event === "SIGNED_IN" && session?.user) {
        toast.success(t("signedInAs", { name: displayNameForUser(session.user, t("yourAccount")) }));
      } else if (event === "SIGNED_OUT") {
        toast.success(t("signedOut"));
      }
    });
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [supabase, t]);

  // Someone else's rides (or a guest's) must not stay on screen while this
  // account's rides load.
  const ownerId = user?.id ?? null;
  const [ridesOwner, setRidesOwner] = useState(ownerId);
  if (ridesOwner !== ownerId) {
    setRidesOwner(ownerId);
    setRides([]);
    setRidesLoading(true);
  }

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
    setMigrationOffer({ userId: user.id, rides: guestRides });
  }, [user, ridesLoading]);

  const migrateGuestRides = useCallback(async () => {
    if (!user || !pendingMigration) return;
    try {
      await migrateGuestRidesToCloud(
        user.id,
        pendingMigration.map((r) => r.id),
        rides
      );
      markPromptedForUser(user.id);
      setMigrationOffer(null);
    } catch (err) {
      // Offer only what's left.
      const left = loadStoredRides();
      setMigrationOffer(left.length > 0 ? { userId: user.id, rides: left } : null);
      throw err;
    } finally {
      // A failed refresh doesn't undo the copy, and after a sign-out these
      // are no longer the rides to show.
      if (lastKnownUserIdRef.current === user.id) await reloadRides().catch(() => {});
    }
  }, [user, pendingMigration, rides, reloadRides]);

  const dismissMigration = useCallback(() => {
    if (user) markPromptedForUser(user.id);
    setMigrationOffer(null);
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

  // Updates local `user` state directly from updateUser's response,
  // rather than relying on the onAuthStateChange listener above — that
  // listener deliberately bails out on same-id events (see the comment
  // on it) to avoid an unrelated reload/flash, which would otherwise
  // also swallow this genuine metadata change.
  const updateDisplayName = useCallback(
    async (displayName: string): Promise<boolean> => {
      if (!supabase) return false;
      const trimmed = displayName.trim();
      const { data, error } = await supabase.auth.updateUser({
        data: { display_name: trimmed || null },
      });
      if (error) {
        toast.error(error.message || t("displayNameErrorFallback"));
        return false;
      }
      if (data.user) setUser(data.user);
      toast.success(t("displayNameUpdated"));
      return true;
    },
    [supabase, t]
  );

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
      try {
        if (user) {
          await deleteCloudRide(id);
          await reloadRides();
        } else {
          setRides(deleteStoredRide(id).map(toRideEntry));
        }
        toast.success(t("rideDeleted"));
        return true;
      } catch (err) {
        toast.error(err instanceof Error ? err.message : t("rideDeleteErrorFallback"));
        return false;
      }
    },
    [user, reloadRides, t]
  );

  const renameRide = useCallback(
    async (id: string, name: string) => {
      try {
        if (user) {
          await renameCloudRide(id, name);
          await reloadRides();
        } else {
          setRides(renameStoredRide(id, name).map(toRideEntry));
        }
        toast.success(t("rideRenamed", { name }));
        return true;
      } catch (err) {
        toast.error(err instanceof Error ? err.message : t("rideRenameErrorFallback"));
        return false;
      }
    },
    [user, reloadRides, t]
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
    updateDisplayName,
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
