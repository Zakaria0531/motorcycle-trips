import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import AboutContent from "@/components/AboutContent";
import PageHeader from "@/components/PageHeader";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("about");
  return { title: t("metaTitle") };
}

export default async function AboutPage() {
  const t = await getTranslations("about");
  return (
    <main className="flex-1">
      <div className="mx-auto max-w-[90rem] px-5 pb-24 sm:px-8">
        <PageHeader title={t("title")}>{t("intro")}</PageHeader>
        <AboutContent />
      </div>
    </main>
  );
}
