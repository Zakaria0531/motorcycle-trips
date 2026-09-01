import { getTranslations } from "next-intl/server";
import BikeSkeleton from "@/components/BikeSkeleton";

// Next.js's automatic route-level loading UI — covers the moment this
// segment is first navigated to. The page itself ("use client", auth +
// bike record fetched client-side after mount) shows this exact same
// skeleton for the longer stretch after that, via its own loading
// state, so the two hand off with no visible seam.
export default async function MyBikeLoading() {
  const t = await getTranslations("myBike");
  return (
    <main className="flex-1 px-4 pb-16 pt-10 sm:px-8 md:pt-14">
      <div className="mx-auto max-w-2xl">
        <h1 className="font-display text-3xl font-semibold tracking-tight text-neutral-100 sm:text-4xl">
          {t("title")}
        </h1>
        <p className="mt-2 max-w-md text-sm leading-relaxed text-neutral-400">{t("subtitle")}</p>
        <div className="mt-8">
          <BikeSkeleton />
        </div>
      </div>
    </main>
  );
}
