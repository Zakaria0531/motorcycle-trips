import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import AboutContent from "@/components/AboutContent";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("about");
  return { title: t("metaTitle") };
}

export default function AboutPage() {
  return (
    <main className="flex-1 px-4 pb-16 pt-10 sm:px-8 md:pt-14">
      <div className="mx-auto max-w-2xl">
        <AboutContent />
      </div>
    </main>
  );
}
