"use client";

import { LogOut } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import PageHeader from "@/components/PageHeader";
import PageStatus from "@/components/PageStatus";
import StatTile from "@/components/StatTile";
import { useRides } from "@/hooks/useRides";
import type { AppLocale } from "@/i18n/request";
import { intlLocaleFor } from "@/lib/locale-format";
import { displayNameForUser } from "@/lib/userDisplay";

function Section({
  title,
  description,
  danger = false,
  children,
}: {
  title: string;
  description?: string;
  danger?: boolean;
  children: ReactNode;
}) {
  return (
    <section
      className={`grid gap-x-10 gap-y-6 border-t py-10 lg:grid-cols-[22rem_1fr] ${danger ? "border-redline/40" : "border-border-subtle"}`}
    >
      <div>
        <h2 className={`display-sm text-2xl ${danger ? "text-redline" : "text-neutral-100"}`}>{title}</h2>
        {description && <p className="mt-2 max-w-[44ch] text-neutral-400">{description}</p>}
      </div>
      <div className="max-w-2xl">{children}</div>
    </section>
  );
}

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
    <Section title={t("title")}>
      <div className="flex items-center gap-4">
        {user.user_metadata?.avatar_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={user.user_metadata.avatar_url as string}
            alt=""
            referrerPolicy="no-referrer"
            className="h-16 w-16 shrink-0 rounded-full"
          />
        ) : (
          <div className="h-16 w-16 shrink-0 rounded-full bg-accent" />
        )}
        <div className="min-w-0">
          <div className="truncate text-xl font-semibold text-neutral-100">{currentName}</div>
          <div className="truncate text-neutral-400">{user.email}</div>
        </div>
      </div>

      <div className="mt-7">
        <label htmlFor="display-name" className="block text-sm font-medium text-neutral-300">
          {t("displayName")}
        </label>
        <div className="mt-1.5 flex flex-col gap-3 sm:flex-row">
          <input
            id="display-name"
            type="text"
            value={draft}
            disabled={saving}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={googleName ?? t("namePlaceholder")}
            className="field"
          />
          <button
            type="button"
            onClick={handleSave}
            disabled={saving || unchanged}
            className="btn btn-primary shrink-0"
          >
            {saving ? t("saving") : t("save")}
          </button>
        </div>
        {googleName && (
          <p className="mt-2 text-sm text-neutral-400">{t("googleNameNote", { name: googleName })}</p>
        )}
      </div>
    </Section>
  );
}

function StatsSection() {
  const { rides, ridesLoading, user } = useRides();
  const t = useTranslations("account.stats");
  const intlLocale = intlLocaleFor(useLocale() as AppLocale);
  if (!user) return null;

  const memberSince = new Date(user.created_at).toLocaleDateString(intlLocale, { dateStyle: "medium" });

  return (
    <Section title={t("title")}>
      <div className="grid gap-8 sm:grid-cols-2">
        <StatTile label={t("ridesSaved")} value={ridesLoading ? "…" : rides.length} format={(v) => v.toFixed(0)} />
        <StatTile label={t("memberSince")} value={memberSince} />
      </div>
    </Section>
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
    <Section title={t("title")} description={t("description")}>
      <button
        type="button"
        onClick={handleSignOut}
        disabled={signingOut}
        className="btn btn-quiet"
      >
        <LogOut size={17} />
        {signingOut ? t("signingOut") : t("button")}
      </button>
    </Section>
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
    <Section title={t("title")} description={t("description")} danger>
      {!expanded ? (
        <button
          type="button"
          onClick={() => setExpanded(true)}
          className="btn btn-danger"
        >
          {t("deleteAccount")}
        </button>
      ) : (
        <div>
          <label htmlFor="confirm-delete" className="block text-neutral-200">
            {t.rich("confirmPrompt", {
              phrase: confirmPhrase,
              styled: (chunks) => <strong className="text-redline">{chunks}</strong>,
            })}
          </label>
          <input
            id="confirm-delete"
            type="text"
            autoComplete="off"
            value={confirmText}
            disabled={deleting}
            onChange={(e) => setConfirmText(e.target.value)}
            placeholder={confirmPhrase}
            className="field mt-3 max-w-xs"
          />
          {error && <p role="alert" className="mt-3 text-redline">{error}</p>}
          <div className="mt-5 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handleDelete}
              disabled={!canDelete}
              className="btn bg-redline text-[#1c0803]"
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
              className="btn btn-quiet"
            >
              {t("cancel")}
            </button>
          </div>
        </div>
      )}
    </Section>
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
      <main className="flex-1">
        <PageStatus>{t("loading")}</PageStatus>
      </main>
    );
  }

  return (
    <main className="flex-1">
      <div className="mx-auto max-w-[90rem] px-5 pb-24 sm:px-8">
        <PageHeader title={t("title")} />
        <div className="mt-14">
          <ProfileSection />
        </div>
        <StatsSection />
        <SignOutSection />
        <DangerZoneSection />
      </div>
    </main>
  );
}
