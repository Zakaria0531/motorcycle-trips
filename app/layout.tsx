import type { Metadata, Viewport } from "next";
import { Archivo } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages } from "next-intl/server";
import { Toaster } from "sonner";
import Footer from "@/components/Footer";
import MigratePrompt from "@/components/MigratePrompt";
import MotionProvider from "@/components/MotionProvider";
import NavBar from "@/components/NavBar";
import { RidesProvider } from "@/hooks/useRides";
import "leaflet/dist/leaflet.css";
import "./globals.css";

// One variable family does everything. Its width axis separates the roles:
// expanded and italic for headlines, normal width for reading.
const archivo = Archivo({
  variable: "--font-archivo",
  axes: ["wdth"],
  style: ["normal", "italic"],
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Ride Replay",
  description: "Motorcycle ride replay and analysis from Sensor Logger exports",
};

export const viewport: Viewport = {
  themeColor: "#0d1a23",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const locale = await getLocale();
  const messages = await getMessages();

  return (
    <html lang={locale} className={`${archivo.variable} dark h-full`}>
      <body className="flex min-h-full flex-col font-sans antialiased">
        <NextIntlClientProvider locale={locale} messages={messages}>
          <MotionProvider>
            <RidesProvider>
              <NavBar />
              <MigratePrompt />
              {children}
              <Footer />
            </RidesProvider>
          </MotionProvider>
        </NextIntlClientProvider>
        {/* richColors is what makes sonner read the success/error variables
            set in globals.css. The offset clears the navigation bar. */}
        <Toaster theme="dark" position="top-center" offset={{ top: 84 }} richColors />
      </body>
    </html>
  );
}
