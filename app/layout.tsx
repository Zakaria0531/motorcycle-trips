import type { Metadata } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans, Rajdhani } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages } from "next-intl/server";
import { Toaster } from "sonner";
import MigratePrompt from "@/components/MigratePrompt";
import NavBar from "@/components/NavBar";
import { RidesProvider } from "@/hooks/useRides";
import "leaflet/dist/leaflet.css";
import "./globals.css";

// Body/UI text — a technical, engineering-brief sans rather than a
// default grotesque.
const bodyFont = IBM_Plex_Sans({
  variable: "--font-body",
  weight: ["400", "500", "600"],
  subsets: ["latin"],
});

// Stat values, timestamps, chart axes — tabular figures for an
// LCD-readout feel. Same type family as the body face by design.
const dataFont = IBM_Plex_Mono({
  variable: "--font-data",
  weight: ["400", "500", "600"],
  subsets: ["latin"],
});

// Headline/display face only — a condensed, technical-HUD-adjacent face
// used with restraint (H1s and section titles, nowhere else).
const displayFont = Rajdhani({
  variable: "--font-display-face",
  weight: ["600", "700"],
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Ride Replay",
  description: "Motorcycle ride replay and analysis from Sensor Logger exports",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const locale = await getLocale();
  const messages = await getMessages();

  return (
    <html
      lang={locale}
      className={`${bodyFont.variable} ${dataFont.variable} ${displayFont.variable} h-full dark`}
    >
      <body className="min-h-full flex flex-col bg-neutral-950 text-neutral-100 antialiased pb-24 md:pb-0 md:pt-20">
        <NextIntlClientProvider locale={locale} messages={messages}>
          <RidesProvider>
            <NavBar />
            <MigratePrompt />
            {children}
          </RidesProvider>
        </NextIntlClientProvider>
        {/* top-center on every breakpoint — the bottom nav is fixed to
            the bottom on mobile (bottom-4) and the top on desktop
            (md:top-4), so top-center is the one position that never
            sits under it; the offset below clears the desktop nav
            pill's own height. richColors is required for sonner to
            apply the success/error CSS variables set in globals.css at
            all — without it every toast type renders with the same
            neutral border and background, ignoring those overrides. */}
        <Toaster theme="dark" position="top-center" offset={{ top: 88 }} richColors />
      </body>
    </html>
  );
}
