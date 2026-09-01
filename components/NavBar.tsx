"use client";

import {
  BarChart3,
  Home,
  Info,
  Map as MapIcon,
  MoreHorizontal,
  Motorbike,
  X,
  type LucideIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type RefObject } from "react";
import LanguageToggle from "@/components/LanguageToggle";
import { useRides } from "@/hooks/useRides";
import { displayNameForUser } from "@/lib/userDisplay";

const NAV_ITEMS = [
  { href: "/", labelKey: "home", icon: Home },
  { href: "/map", labelKey: "map", icon: MapIcon },
  { href: "/insights", labelKey: "insights", icon: BarChart3 },
  { href: "/my-bike", labelKey: "myBike", icon: Motorbike },
  { href: "/about", labelKey: "about", icon: Info },
] as const;

// On the bottom mobile nav, only these stay inline (Home is the core
// loop; Insights is the most-visited secondary page) — the rest tuck
// into the "More" sheet so the bar doesn't get crowded. Desktop has more
// horizontal room and shows every item inline regardless.
const MOBILE_PRIMARY_HREFS = new Set<string>(["/", "/insights"]);

/** Exact match for "/", prefix match for everything else, so "/about" isn't
 * marked active by a stray "/" comparison and "/" isn't marked active for
 * every route (e.g. /ride/[slug], which has no nav item of its own). */
function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** `display` carries only the display-related utilities (e.g. "flex" or
 * "hidden md:flex") — kept separate so a caller never ends up stacking two
 * unprefixed display utilities (e.g. both `flex` and `hidden`), which is
 * ambiguous since class order in the attribute doesn't control the
 * cascade, only their order in Tailwind's generated stylesheet does.
 *
 * Padding/gap are tighter at the base (mobile) size and widen at md: —
 * on an actual iPhone (verified via WebKit, not just Chromium) the
 * mobile nav's total content doesn't fit at the old fixed px-3/gap-2.5
 * sizing, so flexbox's default shrink-to-fit was silently wrapping
 * "Sign in" onto two lines. shrink-0 + whitespace-nowrap turn that
 * silent wrap into a hard requirement that the content actually fits,
 * which the tighter mobile sizing now guarantees instead of merely
 * hoping for.
 *
 * Active state is a soft accent tint + accent text — not a solid fill
 * or a bright underline, either of which read as more emphasis than
 * "you are here" needs against this nav's restrained frosted-glass
 * treatment. */
function navLinkClassName(active: boolean, display = "flex"): string {
  return `${display} shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-2 py-2 text-xs font-medium transition md:gap-2.5 md:px-3 ${
    active ? "bg-accent/15 text-accent" : "text-neutral-300 hover:bg-white/10 hover:text-white"
  }`;
}

/** Icon + label for a nav item. Shared across all three nav surfaces
 * (top/bottom bar, "More" sheet) so the treatment can't drift between
 * them. */
function NavItemContent({ icon: Icon, label }: { icon: LucideIcon; label: string }) {
  return (
    <>
      <Icon size={16} strokeWidth={2} />
      <span>{label}</span>
    </>
  );
}

// lucide-react dropped brand/logo icons (no `Google` export in the
// installed version), so this is a plain inline SVG instead — not worth
// adding a second icon package just for one glyph.
function GoogleIcon({ size = 16 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47a5.6 5.6 0 0 1-2.4 3.65v3h3.86c2.26-2.09 3.56-5.17 3.56-8.89Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.9l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.3a7.2 7.2 0 0 1 0-4.6V6.61H1.29a12 12 0 0 0 0 10.78l3.98-3.09Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.94 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.61l3.98 3.09C6.22 6.86 8.87 4.75 12 4.75Z"
      />
    </svg>
  );
}

function AuthControl() {
  const { user, authLoading, signInWithGoogle } = useRides();
  const t = useTranslations("nav");
  const tToasts = useTranslations("toasts");

  if (authLoading) {
    return <div className="h-8 w-8 shrink-0 rounded-full bg-white/5" />;
  }

  if (!user) {
    return (
      <button
        type="button"
        onClick={signInWithGoogle}
        className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-2 py-2 text-xs font-medium text-neutral-300 transition hover:bg-white/10 hover:text-white md:px-3"
      >
        <GoogleIcon size={16} />
        <span>{t("signIn")}</span>
      </button>
    );
  }

  const label = displayNameForUser(user, tToasts("yourAccount"));
  const avatarUrl = user.user_metadata?.avatar_url as string | undefined;

  return (
    // Account management (rename, stats, sign out, delete account) now
    // lives on /account instead of inline here — this is just the entry
    // point into it.
    <Link
      href="/account"
      className="group flex shrink-0 items-center gap-1.5 rounded-xl pl-1 pr-3 py-1 transition hover:bg-white/10"
    >
      {avatarUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={avatarUrl}
          alt=""
          referrerPolicy="no-referrer"
          className="h-6 w-6 shrink-0 rounded-full"
        />
      ) : (
        <div className="h-6 w-6 shrink-0 rounded-full bg-accent/60" />
      )}
      {/* No longer hidden below sm: — AuthControl now only ever renders in
          roomy contexts (the desktop nav, or the full-width More sheet on
          mobile), never in the cramped mobile bottom bar, so there's no
          need to hide the name there anymore. */}
      <span className="max-w-[9rem] truncate text-xs font-medium text-neutral-300 transition group-hover:text-white">
        {label}
      </span>
    </Link>
  );
}

interface MoreSheetProps {
  open: boolean;
  items: Array<(typeof NAV_ITEMS)[number]>;
  pathname: string;
  onClose: () => void;
  triggerRef: RefObject<HTMLButtonElement | null>;
}

function MoreSheet({ open, items, pathname, onClose, triggerRef }: MoreSheetProps) {
  const t = useTranslations("nav");
  const sheetRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  // Move focus into the sheet when it opens, and back to the trigger when
  // it closes, so keyboard users never lose their place.
  useEffect(() => {
    if (open) {
      closeButtonRef.current?.focus();
    } else {
      triggerRef.current?.focus();
    }
    // triggerRef is a stable ref object — intentionally not a dependency.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Escape closes the sheet; Tab is trapped to the sheet's own focusable
  // elements while it's open (it sits on top of the rest of the page).
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key !== "Tab" || !sheetRef.current) return;
      const focusable = sheetRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled])'
      );
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  return (
    <>
      {/* Covers the full viewport (inset-0) so the blur is uniform behind
          the nav bar too, not just above it — the nav bar stays crisp and
          usable by sitting at a higher z-index (see the <nav> element)
          than this backdrop, not by carving a hole out of the backdrop
          itself, which previously left an unblurred strip at the bottom. */}
      <div
        aria-hidden="true"
        onClick={onClose}
        className={`fixed inset-0 z-1000001 bg-black/60 backdrop-blur-sm transition-opacity duration-200 motion-reduce:transition-none md:hidden ${
          open ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      />
      <div
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        aria-label={t("moreNavLabel")}
        inert={!open}
        className={`glass-panel fixed inset-x-4 bottom-24 z-1000003 rounded-2xl p-3 transition-transform duration-300 ease-out motion-reduce:transition-none md:hidden ${
          open ? "translate-y-0" : "translate-y-[calc(100%+6rem)]"
        }`}
      >
        <div className="mb-2 flex items-center justify-between px-1">
          <span className="text-xs font-medium uppercase tracking-wide text-neutral-500">
            {t("more")}
          </span>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label={t("close")}
            className="rounded-lg p-1.5 text-neutral-400 transition hover:bg-white/10 hover:text-white"
          >
            <X size={16} strokeWidth={2} />
          </button>
        </div>
        <div className="flex flex-col gap-1">
          {items.map(({ href, labelKey, icon: Icon }) => {
            const active = isActive(pathname, href);
            return (
              <Link
                key={href}
                href={href}
                onClick={onClose}
                aria-current={active ? "page" : undefined}
                className={navLinkClassName(active)}
              >
                <NavItemContent icon={Icon} label={t(labelKey)} />
              </Link>
            );
          })}
        </div>

        {/* Language toggle lives here on mobile alongside the other
            secondary links, not in the main always-visible bottom bar. */}
        <div className="my-2 h-px w-full bg-white/10" />
        <div className="flex items-center justify-between px-1">
          <span className="text-xs font-medium uppercase tracking-wide text-neutral-500">
            {t("language.label")}
          </span>
          <LanguageToggle />
        </div>

        {/* Account state lives here on mobile instead of the bottom bar —
            there's room to show the full name/email here, unlike the
            cramped pill nav. */}
        <div className="my-2 h-px w-full bg-white/10" />
        <AuthControl />
      </div>
    </>
  );
}

export default function NavBar() {
  const pathname = usePathname();
  const t = useTranslations("nav");
  const [moreOpen, setMoreOpen] = useState(false);
  const moreButtonRef = useRef<HTMLButtonElement>(null);

  const moreItems = NAV_ITEMS.filter((item) => !MOBILE_PRIMARY_HREFS.has(item.href));
  const isMoreActive = moreItems.some((item) => isActive(pathname, item.href));

  // If a route change happens out from under the sheet (a link inside it
  // was activated, or back/forward navigation), close it.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMoreOpen(false);
  }, [pathname]);

  return (
    <>
      <nav
        aria-label={t("primaryLabel")}
        // z-1000002: above the More sheet's backdrop (z-1000001) so the nav
        // stays crisp and clickable while the backdrop blurs everything
        // behind it, itself included — not below the sheet (z-1000003),
        // which they never overlap on screen anyway. glass-panel (see
        // globals.css) carries the frosted-glass background/blur/border/
        // shadow; only layout utilities live here.
        className="glass-panel fixed inset-x-0 bottom-4 z-1000002 mx-auto flex w-fit items-center gap-2 rounded-2xl p-2 md:gap-3 md:p-2.5 md:bottom-auto md:top-4"
      >
        {NAV_ITEMS.map(({ href, labelKey, icon: Icon }) => {
          const active = isActive(pathname, href);
          const isPrimary = MOBILE_PRIMARY_HREFS.has(href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={navLinkClassName(active, isPrimary ? "flex" : "hidden md:flex")}
            >
              <NavItemContent icon={Icon} label={t(labelKey)} />
            </Link>
          );
        })}

        <button
          ref={moreButtonRef}
          type="button"
          onClick={() => setMoreOpen(true)}
          aria-haspopup="dialog"
          aria-expanded={moreOpen}
          className={navLinkClassName(isMoreActive, "flex md:hidden")}
        >
          <NavItemContent icon={MoreHorizontal} label={t("more")} />
        </button>

        {/* Language toggle + account state are desktop-only inline —
            mobile gets both inside the More sheet instead (no room in the
            cramped bottom bar). */}
        <div className="hidden items-center gap-2 md:flex">
          <div className="mx-0.5 h-5 w-px shrink-0 bg-white/10" />
          <LanguageToggle />
          <div className="mx-0.5 h-5 w-px shrink-0 bg-white/10" />
          <AuthControl />
        </div>
      </nav>

      <MoreSheet
        open={moreOpen}
        items={moreItems}
        pathname={pathname}
        onClose={() => setMoreOpen(false)}
        triggerRef={moreButtonRef}
      />
    </>
  );
}
