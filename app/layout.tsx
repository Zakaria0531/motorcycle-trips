import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import MigratePrompt from "@/components/MigratePrompt";
import NavBar from "@/components/NavBar";
import { RidesProvider } from "@/hooks/useRides";
import "leaflet/dist/leaflet.css";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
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
      className={`${geistSans.variable} ${geistMono.variable} h-full dark`}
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
