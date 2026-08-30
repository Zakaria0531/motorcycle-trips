import type { Metadata } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans, Rajdhani } from "next/font/google";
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

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${bodyFont.variable} ${dataFont.variable} ${displayFont.variable} h-full dark`}
    >
      <body className="min-h-full flex flex-col bg-neutral-950 text-neutral-100 antialiased pb-24 md:pb-0 md:pt-20">
        <RidesProvider>
          <NavBar />
          <MigratePrompt />
          {children}
        </RidesProvider>
      </body>
    </html>
  );
}
