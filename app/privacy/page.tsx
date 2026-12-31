import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import PageHeader from "@/components/PageHeader";
import Section from "@/components/Section";
import { CONTACT_EMAIL } from "@/lib/contact";

interface PrivacySection {
  title: string;
  body: string[];
  list: string[];
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("privacy");
  return { title: t("metaTitle") };
}

export default async function PrivacyPage() {
  const t = await getTranslations("privacy");
  const sections = t.raw("sections") as PrivacySection[];
  return (
    <main className="flex-1">
      <div className="mx-auto max-w-[90rem] px-5 pb-24 sm:px-8">
        <PageHeader title={t("title")}>{t("intro")}</PageHeader>
        <div className="mt-16 space-y-16">
          {sections.map(({ title, body, list }) => (
            <Section key={title} title={title}>
              <div className="max-w-[65ch] space-y-4 text-lg leading-relaxed text-neutral-300">
                {body.map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
                {list.length > 0 && (
                  <ul className="list-disc space-y-2 pl-5 marker:text-accent">
                    {list.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                )}
              </div>
            </Section>
          ))}
          <Section title={t("contactTitle")}>
            <p className="max-w-[65ch] text-lg leading-relaxed text-neutral-300">
              {t.rich("contactBody", {
                mail: (chunks) => (
                  <a href={`mailto:${CONTACT_EMAIL}`} className="link">
                    {chunks}
                  </a>
                ),
              })}
            </p>
            <p className="mt-6 text-neutral-400">{t("updated")}</p>
          </Section>
        </div>
      </div>
    </main>
  );
}
