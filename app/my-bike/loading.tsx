import { getTranslations } from "next-intl/server";
import BikeSkeleton from "@/components/BikeSkeleton";
import PageHeader from "@/components/PageHeader";

// Covers the moment this route is first opened. The page shows the same
// skeleton while it works out who is signed in and loads their bike.
export default async function MyBikeLoading() {
  const t = await getTranslations("myBike");
  return (
    <main className="flex-1">
      <div className="mx-auto max-w-[90rem] px-5 pb-24 sm:px-8">
        <PageHeader title={t("title")}>{t("subtitle")}</PageHeader>
        <BikeSkeleton />
      </div>
    </main>
  );
}
