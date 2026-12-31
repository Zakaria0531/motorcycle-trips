"use client";

import { AnimatePresence, motion, useMotionValueEvent, useScroll } from "framer-motion";
import { Menu, X } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import GoogleIcon from "@/components/GoogleIcon";
import LanguageToggle from "@/components/LanguageToggle";
import Logo from "@/components/Logo";
import { useRides } from "@/hooks/useRides";
import { displayNameForUser } from "@/lib/userDisplay";

const NAV_ITEMS = [
  { href: "/", labelKey: "home" },
  { href: "/map", labelKey: "map" },
  { href: "/insights", labelKey: "insights" },
  { href: "/my-bike", labelKey: "myBike" },
  { href: "/about", labelKey: "about" },
] as const;

const EASE_OUT: [number, number, number, number] = [0.16, 1, 0.3, 1];

/** Exact match for "/", prefix match for everything else, so "/" isn't
 * marked active on every route. */
function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

function AuthControl({ onNavigate }: { onNavigate?: () => void }) {
  const { user, authLoading, signInWithGoogle } = useRides();
  const t = useTranslations("nav");
  const tToasts = useTranslations("toasts");

  if (authLoading) return <div className="h-10 w-10 shrink-0 rounded-full bg-white/5" />;

  if (!user) {
    return (
      <button type="button" onClick={signInWithGoogle} className="btn btn-quiet !min-h-10 !px-3.5 !text-sm">
        <GoogleIcon size={16} />
        {t("signIn")}
      </button>
    );
  }

  const avatarUrl = user.user_metadata?.avatar_url as string | undefined;
  return (
    <Link href="/account" onClick={onNavigate} className="btn btn-quiet !min-h-10 !py-1 !pl-1.5 !pr-3.5 !text-sm">
      {avatarUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={avatarUrl} alt="" referrerPolicy="no-referrer" className="h-7 w-7 shrink-0 rounded-md" />
      ) : (
        <span className="h-7 w-7 shrink-0 rounded-md bg-headlight/50" />
      )}
      <span className="max-w-[10rem] truncate">{displayNameForUser(user, tToasts("yourAccount"))}</span>
    </Link>
  );
}

interface MobileMenuProps {
  pathname: string;
  onClose: () => void;
  triggerRef: RefObject<HTMLButtonElement | null>;
}

function MobileMenu({ pathname, onClose, triggerRef }: MobileMenuProps) {
  const t = useTranslations("nav");
  const sheetRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  // Focus moves in on open and back to the menu button on close; the page
  // behind stays put; Escape closes and Tab stays inside.
  useEffect(() => {
    const trigger = triggerRef.current;
    closeRef.current?.focus();
    document.documentElement.style.overflow = "hidden";
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key !== "Tab" || !sheetRef.current) return;
      const focusable = sheetRef.current.querySelectorAll<HTMLElement>("a[href], button:not([disabled])");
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
    // From this width on the menu is hidden, so it must not keep the page
    // locked, for example after turning a phone sideways.
    const wide = window.matchMedia("(min-width: 768px)");
    wide.addEventListener("change", onClose);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.documentElement.style.overflow = "";
      wide.removeEventListener("change", onClose);
      document.removeEventListener("keydown", handleKeyDown);
      trigger?.focus();
    };
  }, [onClose, triggerRef]);

  return (
    <motion.div
      ref={sheetRef}
      role="dialog"
      aria-modal="true"
      aria-label={t("moreNavLabel")}
      initial={{ clipPath: "circle(0% at calc(100% - 2.6rem) 2.25rem)" }}
      animate={{ clipPath: "circle(150% at calc(100% - 2.6rem) 2.25rem)" }}
      exit={{ clipPath: "circle(0% at calc(100% - 2.6rem) 2.25rem)" }}
      transition={{ duration: 0.55, ease: EASE_OUT }}
      className="fixed inset-0 z-[2100] flex flex-col overflow-y-auto bg-surface px-5 pb-8 md:hidden"
    >
      <div className="flex h-[var(--nav-height)] shrink-0 items-center justify-between">
        <Logo />
        <button ref={closeRef} type="button" onClick={onClose} aria-label={t("close")} className="btn btn-quiet !h-11 !w-11 !p-0">
          <X size={20} />
        </button>
      </div>
      <div className="flex flex-1 flex-col justify-center gap-1 py-6">
        {NAV_ITEMS.map(({ href, labelKey }, i) => {
          const active = isActive(pathname, href);
          return (
            <motion.div
              key={href}
              initial={{ opacity: 0, x: 48 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.6, delay: 0.08 + i * 0.05, ease: EASE_OUT }}
            >
              <Link
                href={href}
                onClick={onClose}
                aria-current={active ? "page" : undefined}
                className={`display block py-2.5 text-[2.75rem] ${active ? "text-accent" : "text-neutral-100"}`}
              >
                {t(labelKey)}
              </Link>
            </motion.div>
          );
        })}
      </div>
      <div className="flex items-center justify-between gap-3">
        <LanguageToggle />
        <AuthControl onNavigate={onClose} />
      </div>
    </motion.div>
  );
}

export default function NavBar() {
  const pathname = usePathname();
  const t = useTranslations("nav");
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeMenu = useCallback(() => setMenuOpen(false), []);
  // Also closes on navigation the menu didn't start, like the back button.
  const [menuPath, setMenuPath] = useState(pathname);
  if (menuPath !== pathname) {
    setMenuPath(pathname);
    setMenuOpen(false);
  }

  const { scrollY } = useScroll();
  useMotionValueEvent(scrollY, "change", (y) => setScrolled(y > 24));

  return (
    <>
      <header
        className={`fixed inset-x-0 top-0 z-[2000] transition-colors duration-300 ${scrolled ? "glass" : ""}`}
      >
        <nav
          aria-label={t("primaryLabel")}
          className="mx-auto flex h-[var(--nav-height)] max-w-[90rem] items-center justify-between gap-4 px-5 sm:px-8"
        >
          <Link href="/" className="flex items-center gap-2.5 rounded-md">
            <Logo />
            <span className="display-sm text-lg text-neutral-100">Ride Replay</span>
          </Link>

          <div className="hidden items-center md:flex">
            {NAV_ITEMS.map(({ href, labelKey }) => {
              const active = isActive(pathname, href);
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={`relative rounded-md px-3.5 py-2.5 text-[0.9375rem] font-medium transition-colors ${
                    active ? "text-white" : "text-neutral-300 hover:text-white"
                  }`}
                >
                  {t(labelKey)}
                  {active && (
                    <motion.span
                      layoutId="nav-active"
                      className="absolute inset-x-3.5 bottom-1 h-[3px] rounded-full bg-accent shadow-[0_0_14px_1px_var(--accent)]"
                      transition={{ type: "spring", stiffness: 420, damping: 34 }}
                    />
                  )}
                </Link>
              );
            })}
          </div>

          <div className="hidden items-center gap-2.5 md:flex">
            <LanguageToggle />
            <AuthControl />
          </div>

          <button
            ref={triggerRef}
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-haspopup="dialog"
            aria-expanded={menuOpen}
            aria-label={t("openMenu")}
            className="btn btn-quiet !h-11 !w-11 !p-0 md:hidden"
          >
            <Menu size={20} />
          </button>
        </nav>
      </header>

      <AnimatePresence>
        {menuOpen && <MobileMenu pathname={pathname} onClose={closeMenu} triggerRef={triggerRef} />}
      </AnimatePresence>
    </>
  );
}
