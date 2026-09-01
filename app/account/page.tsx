"use client";

import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import StatTile from "@/components/StatTile";
import { useRides } from "@/hooks/useRides";
import type { AppLocale } from "@/i18n/request";
import { intlLocaleFor } from "@/lib/locale-format";
import { formatRideDate } from "@/lib/stats";
import { displayNameForUser } from "@/lib/userDisplay";

const INPUT_CLASS =
  "w-full rounded-lg border border-border-subtle bg-transparent px-3 py-2 text-sm text-neutral-200 transition focus:border-accent/50 focus:outline-none disabled:opacity-50";

function ProfileSection() {
  const { user, updateDisplayName } = useRides();
  const t = useTranslations("account.profile");
  const tToasts = useTranslations("toasts");
  const [draft, setDraft] = useState(() => (user ? displayNameForUser(user, tToasts("yourAccount")) : ""));
  const [saving, setSaving] = useState(false);

  // Keep the field in sync if `user` changes out from under it (e.g. a
  // save from another tab comes back through getSession on refocus).
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (user) setDraft(displayNameForUser(user, tToasts("yourAccount")));
  }, [user, tToasts]);

  if (!user) return null;

  const currentName = displayNameForUser(user, tToasts("yourAccount"));
  const googleName =
    (user.user_metadata?.full_name as string | undefined) ??
    (user.user_metadata?.name as string | undefined) ??
    null;
  const trimmedDraft = draft.trim();
  const unchanged = trimmedDraft === currentName || (trimmedDraft === "" && !user.user_metadata?.display_name);

  const handleSave = async () => {
    setSaving(true);
    await updateDisplayName(draft);
    setSaving(false);
  };

  return (
    <section>
      <h2 className="font-display text-lg font-semibold tracking-wide text-neutral-200">
        {t("title")}
      </h2>

      <div className="mt-4 flex items-center gap-3">
        {user.user_metadata?.avatar_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={user.user_metadata.avatar_url as string}
            alt=""
            referrerPolicy="no-referrer"
            className="h-14 w-14 shrink-0 rounded-full"
          />
        ) : (
          <div className="h-14 w-14 shrink-0 rounded-full bg-accent/60" />
        )}
        <div className="min-w-0">
          <div className="truncate text-sm font-medium text-neutral-200">{currentName}</div>
          <div className="truncate text-xs text-neutral-500">{user.email}</div>
        </div>
      </div>

      <div className="mt-5">
        <label htmlFor="display-name" className="block text-xs font-medium text-neutral-400">
          {t("displayName")}
        </label>
        <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
          <input
            id="display-name"
            type="text"
            value={draft}
            disabled={saving}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={googleName ?? t("namePlaceholder")}
            className={INPUT_CLASS}
          />
          <button
            type="button"
            onClick={handleSave}
            disabled={saving || unchanged}
            className="shrink-0 rounded-lg border border-border-subtle bg-surface-raised px-4 py-2 text-sm font-medium text-neutral-200 transition hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? t("saving") : t("save")}
          </button>
        </div>
        {googleName && (
          <p className="mt-1.5 text-xs text-neutral-500">{t("googleNameNote", { name: googleName })}</p>
        )}
      </div>
    </section>
  );
}

function StatsSection() {
  const { rides, ridesLoading, user } = useRides();
  const t = useTranslations("account.stats");
  const intlLocale = intlLocaleFor(useLocale() as AppLocale);
  if (!user) return null;

  const memberSince = formatRideDate(new Date(user.created_at).getTime(), null, intlLocale) ?? "—";

  return (
    <section className="mt-10 border-t border-border-subtle pt-8">
      <h2 className="font-display text-lg font-semibold tracking-wide text-neutral-200">
        {t("title")}
      </h2>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <StatTile label={t("ridesSaved")} value={ridesLoading ? "…" : String(rides.length)} />
        <StatTile label={t("memberSince")} value={memberSince} />
      </div>
    </section>
  );
}

function SignOutSection() {
  const { signOut } = useRides();
  const router = useRouter();
  const t = useTranslations("account.signOut");
  const [signingOut, setSigningOut] = useState(false);

  const handleSignOut = async () => {
    setSigningOut(true);
    await signOut();
    router.push("/");
  };

  return (
    <section className="mt-10 border-t border-border-subtle pt-8">
      <h2 className="font-display text-lg font-semibold tracking-wide text-neutral-200">
        {t("title")}
      </h2>
      <p className="mt-2 text-sm text-neutral-400">{t("description")}</p>
      <button
        type="button"
        onClick={handleSignOut}
        disabled={signingOut}
        className="mt-3 rounded-lg border border-border-subtle bg-surface-raised px-4 py-2 text-sm font-medium text-neutral-200 transition hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
      >
        {signingOut ? t("signingOut") : t("button")}
      </button>
    </section>
  );
}

function DangerZoneSection() {
  const t = useTranslations("account.dangerZone");
  const confirmPhrase = t("confirmPhrase");
  const [expanded, setExpanded] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { signOut } = useRides();
  const router = useRouter();

  const canDelete = confirmText === confirmPhrase && !deleting;

  const handleDelete = async () => {
    if (!canDelete) return;
    setDeleting(true);
    setError(null);
    try {
      const res = await fetch("/api/account/delete", { method: "POST" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || t("errorFallback"));
      // The account is already gone server-side by this point — this
      // call just clears the now-invalid local session, best-effort.
      // Awaiting it first means the auth listener's SIGNED_OUT update to
      // `user` has already landed by the time we navigate, so "/" never
      // flashes stale signed-in state.
      try {
        await signOut();
      } catch {
        // ignore
      }
      router.push("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : t("errorFallback"));
      setDeleting(false);
    }
  };

  return (
    <section className="mt-10 border-t border-redline/30 pt-8">
      <h2 className="font-display text-lg font-semibold tracking-wide text-redline">
        {t("title")}
      </h2>
      <p className="mt-2 text-sm text-neutral-400">{t("description")}</p>

      {!expanded ? (
        <button
          type="button"
          onClick={() => setExpanded(true)}
          className="mt-3 rounded-lg border border-redline/40 bg-redline/10 px-4 py-2 text-sm font-medium text-redline transition hover:bg-redline/20"
        >
          {t("deleteAccount")}
        </button>
      ) : (
        <div className="mt-3 rounded-lg border border-redline/40 bg-redline/5 p-4">
          <p className="text-sm text-neutral-300">
            {t.rich("confirmPrompt", {
              phrase: confirmPhrase,
              styled: (chunks) => <span className="font-mono text-redline">{chunks}</span>,
            })}
          </p>
          <input
            type="text"
            value={confirmText}
            disabled={deleting}
            onChange={(e) => setConfirmText(e.target.value)}
            placeholder={confirmPhrase}
            className={`${INPUT_CLASS} mt-3 max-w-xs font-mono`}
          />
          {error && <p className="mt-2 text-xs text-redline">{error}</p>}
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={handleDelete}
              disabled={!canDelete}
              className="rounded-lg bg-redline px-4 py-2 text-sm font-medium text-white transition hover:bg-redline/90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {deleting ? t("deleting") : t("confirmButton")}
            </button>
            <button
              type="button"
              onClick={() => {
                setExpanded(false);
                setConfirmText("");
                setError(null);
              }}
              disabled={deleting}
              className="rounded-lg border border-border-subtle px-4 py-2 text-sm font-medium text-neutral-300 transition hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              {t("cancel")}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

export default function AccountPage() {
  const { user, authLoading } = useRides();
  const router = useRouter();
  const t = useTranslations("account");

  useEffect(() => {
    if (!authLoading && !user) router.replace("/");
  }, [authLoading, user, router]);

  if (authLoading || !user) {
    return (
      <main className="flex-1 px-4 pb-16 pt-10 sm:px-8 md:pt-14">
        <div className="mx-auto max-w-2xl py-24 text-center font-mono text-sm text-neutral-500">
          {t("loading")}
        </div>
      </main>
    );
  }

  return (
    <main className="flex-1 px-4 pb-16 pt-10 sm:px-8 md:pt-14">
      <div className="mx-auto max-w-2xl">
        <h1 className="font-display text-3xl font-semibold tracking-tight text-neutral-100 sm:text-4xl">
          {t("title")}
        </h1>

        <div className="mt-8">
          <ProfileSection />
        </div>
        <StatsSection />
        <SignOutSection />
        <DangerZoneSection />
      </div>
    </main>
  );
}
