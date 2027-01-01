import { ArrowUpRight } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import type { ReactNode } from "react";
import Logo from "@/components/Logo";
import { CONTACT_EMAIL } from "@/lib/contact";

const LINK =
  "inline-flex min-h-11 items-center gap-1 rounded-md text-neutral-300 transition-colors hover:text-white";

function External({ href, className, children }: { href: string; className: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener" className={className}>
      {children}
    </a>
  );
}

function source(href: string) {
  return function Source(chunks: ReactNode) {
    return (
      <External href={href} className="link">
        {chunks}
      </External>
    );
  };
}

export default async function Footer() {
  const t = await getTranslations("footer");
  return (
    <footer className="border-t border-border-subtle">
      <div className="mx-auto max-w-[90rem] px-5 py-8 sm:px-8">
        <div className="flex flex-col gap-x-8 gap-y-3 lg:flex-row lg:items-center">
          <p className="flex items-center gap-2.5 lg:mr-auto">
            <Logo size={22} />
            <span className="display-sm text-neutral-100">Ride Replay</span>
          </p>
          <div className="flex flex-wrap gap-x-8">
            <Link href="/privacy" className={LINK}>
              {t("privacy")}
            </Link>
            <a href={`mailto:${CONTACT_EMAIL}`} className={LINK}>
              {t("contact")}
            </a>
            <External href="https://github.com/Zakaria0531/motorcycle-trips" className={LINK}>
              {t("source")}
              <ArrowUpRight size={16} aria-hidden="true" />
            </External>
            <External href="https://www.zhdsolutions.nl" className={LINK}>
              {t("madeBy")}
              <ArrowUpRight size={16} aria-hidden="true" />
            </External>
          </div>
        </div>
        {/* OpenMapTiles, OpenStreetMap and Open-Meteo require this credit. */}
        <p className="mt-4 text-sm leading-relaxed text-neutral-400">
          {t.rich("dataCredits", {
            ofm: source("https://openfreemap.org/"),
            omt: source("https://www.openmaptiles.org/"),
            osm: source("https://www.openstreetmap.org/copyright"),
            meteo: source("https://open-meteo.com/"),
            cc: source("https://creativecommons.org/licenses/by/4.0/"),
            rdw: source("https://opendata.rdw.nl/"),
          })}
        </p>
      </div>
    </footer>
  );
}
