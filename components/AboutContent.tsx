"use client";

import { ArrowUpRight } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import Reveal from "@/components/Reveal";

const IOS_PATH =
  "M318.7 268.7c-.2-36.7 16.4-64.4 50-84.8-18.8-26.9-47.2-41.7-84.7-44.6-35.5-2.8-74.3 20.7-88.5 20.7-15 0-49.4-19.7-76.4-19.7C63.3 141.2 4 184.8 4 273.5q0 39.3 14.4 81.2c12.8 36.7 59 126.7 107.2 125.2 25.2-.6 43-17.9 75.8-17.9 31.8 0 48.3 17.9 76.4 17.9 48.6-.7 90.4-82.5 102.6-119.3-65.2-30.7-61.7-90-61.7-91.9zm-56.6-164.2c27.3-32.4 24.8-61.9 24-72.5-24.1 1.4-52 16.4-67.9 34.9-17.5 19.8-27.8 44.3-25.6 71.9 26.1 2 49.9-11.4 69.5-34.3z";
const ANDROID_PATH =
  "M325.3 234.3L104.6 13l280.8 161.2-60.1 60.1zM47 0C34 6.8 25.3 19.2 25.3 35.3v441.3c0 16.1 8.7 28.5 21.7 35.3l256.6-256L47 0zm425.2 225.6l-58.9-34.1-65.7 64.5 65.7 64.5 60.1-34.1c17.4-11.7 17.4-45.4-1.2-60.8zM104.6 499l280.8-161.2-60.1-60.1L104.6 499z";

const STEPS = ["record", "export", "ride"] as const;

function External({ href, className, children }: { href: string; className: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
      {children}
    </a>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Reveal className="grid gap-x-10 gap-y-6 border-t border-border-subtle pt-8 lg:grid-cols-[22rem_1fr]">
      <h2 className="display text-4xl text-neutral-100">{title}</h2>
      <div>{children}</div>
    </Reveal>
  );
}

export default function AboutContent() {
  const t = useTranslations("about");
  const body = "max-w-[65ch] text-lg leading-relaxed text-neutral-300";

  return (
    <div className="mt-16 space-y-20">
      <Section title={t("howItWorksTitle")}>
        <ol className="space-y-9">
          {STEPS.map((step, i) => (
            <li key={step} className="grid grid-cols-[3.5rem_1fr] sm:grid-cols-[5rem_1fr]">
              <span className="display text-5xl text-accent" aria-hidden="true">
                {i + 1}
              </span>
              <div>
                <h3 className="text-xl font-semibold text-neutral-100">{t(`steps.${step}.title`)}</h3>
                <p className={`mt-1.5 ${body}`}>
                  {t.rich(`steps.${step}.body`, {
                    app: (chunks) => (
                      <External href="https://www.tszheichoi.com/sensorlogger" className="link">
                        {chunks}
                      </External>
                    ),
                  })}
                </p>
                {step === "record" && (
                  <div className="mt-4 flex flex-wrap gap-3">
                    <External href="https://apps.apple.com/app/id1531582925" className="btn btn-quiet">
                      <svg viewBox="0 0 384 512" className="h-4 w-4 fill-current" aria-hidden="true">
                        <path d={IOS_PATH} />
                      </svg>
                      {t("downloadIos")}
                    </External>
                    <External
                      href="https://play.google.com/store/apps/details?id=com.kelvin.sensorapp&pcampaignid=pcampaignidMKT-Other-global-all-co-prtnr-py-PartBadge-Mar2515-1"
                      className="btn btn-quiet"
                    >
                      <svg viewBox="0 0 512 512" className="h-4 w-4 fill-current" aria-hidden="true">
                        <path d={ANDROID_PATH} />
                      </svg>
                      {t("downloadAndroid")}
                    </External>
                  </div>
                )}
              </div>
            </li>
          ))}
        </ol>
      </Section>

      <Section title={t("creditsTitle")}>
        <p className={body}>{t("creditsBody")}</p>
        <p className={`mt-5 ${body}`}>{t("builtBy")}</p>
      </Section>

      <Section title={t("sourceTitle")}>
        <p className={body}>{t("sourceBody")}</p>
        <External href="https://github.com/Zakaria0531/motorcycle-trips" className="btn btn-quiet mt-5 max-w-full">
          <span className="truncate">Zakaria0531/motorcycle-trips</span>
          <ArrowUpRight size={17} className="shrink-0" />
        </External>
      </Section>
    </div>
  );
}
