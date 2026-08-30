"use client";

import { Home, Info, LogOut } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRides } from "@/hooks/useRides";

const GITHUB_URL = "https://github.com/Zakaria0531/motorcycle-trips";

const NAV_ITEMS = [
  { href: "/", label: "Home", icon: Home },
  { href: "/about", label: "About", icon: Info },
] as const;

/** Exact match for "/", prefix match for everything else, so "/about" isn't
 * marked active by a stray "/" comparison and "/" isn't marked active for
 * every route (e.g. /ride/[slug], which has no nav item of its own). */
function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

// lucide-react dropped brand/logo icons (no `Github` export in the
// installed version), so this is a plain inline SVG instead — not worth
// adding a second icon package just for one glyph.
function GithubIcon({ size = 16 }: { size?: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M12 .5C5.73.5.5 5.73.5 12c0 5.08 3.29 9.39 7.86 10.91.57.1.78-.25.78-.55 0-.27-.01-1.17-.02-2.12-3.2.7-3.88-1.36-3.88-1.36-.52-1.33-1.28-1.69-1.28-1.69-1.04-.71.08-.7.08-.7 1.15.08 1.76 1.18 1.76 1.18 1.03 1.75 2.69 1.25 3.34.96.1-.75.4-1.25.73-1.54-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.29 1.18-3.09-.12-.29-.51-1.46.11-3.05 0 0 .96-.31 3.15 1.18a10.9 10.9 0 0 1 5.74 0c2.18-1.49 3.15-1.18 3.15-1.18.62 1.59.23 2.76.11 3.05.73.8 1.18 1.83 1.18 3.09 0 4.42-2.69 5.39-5.25 5.68.41.36.78 1.07.78 2.15 0 1.55-.01 2.8-.01 3.18 0 .3.2.66.79.55A10.5 10.5 0 0 0 23.5 12C23.5 5.73 18.27.5 12 .5Z" />
    </svg>
  );
}

// lucide-react dropped brand/logo icons here too — same rationale as
// GithubIcon above.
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
  const { user, authLoading, signInWithGoogle, signOut } = useRides();

  if (authLoading) {
    return <div className="h-8 w-8 shrink-0 rounded-full bg-white/5" />;
  }

  if (!user) {
    return (
      <button
        type="button"
        onClick={signInWithGoogle}
        className="flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium text-neutral-300 transition hover:bg-white/10 hover:text-white"
      >
        <GoogleIcon size={16} />
        <span>Sign in</span>
      </button>
    );
  }

  const label =
    (user.user_metadata?.full_name as string | undefined) ?? user.email ?? "Account";
  const avatarUrl = user.user_metadata?.avatar_url as string | undefined;

  return (
    <div className="flex items-center gap-1.5 rounded-xl pl-1 pr-2 py-1">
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
      <span className="hidden max-w-[9rem] truncate text-xs font-medium text-neutral-300 sm:inline">
        {label}
      </span>
      <button
        type="button"
        onClick={signOut}
        aria-label="Sign out"
        title="Sign out"
        className="ml-1 flex items-center rounded-lg p-1 text-neutral-400 transition hover:bg-white/10 hover:text-white"
      >
        <LogOut size={14} strokeWidth={2} />
      </button>
    </div>
  );
}

export default function NavBar() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-0 bottom-4 z-1000000 mx-auto flex w-fit items-center gap-2 rounded-2xl border border-white/10 bg-black/40 p-2.5 shadow-lg shadow-black/40 backdrop-blur-lg md:bottom-auto md:top-4"
    >
      {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
        const active = isActive(pathname, href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium transition ${
              active
                ? "bg-accent text-white"
                : "text-neutral-300 hover:bg-white/10 hover:text-white"
            }`}
          >
            <Icon size={16} strokeWidth={2} />
            <span>{label}</span>
          </Link>
        );
      })}

      <a
        href={GITHUB_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium text-neutral-300 transition hover:bg-white/10 hover:text-white"
      >
        <GithubIcon size={16} />
        <span>GitHub</span>
      </a>

      <div className="mx-0.5 h-5 w-px bg-white/10" />

      <AuthControl />
    </nav>
  );
}
