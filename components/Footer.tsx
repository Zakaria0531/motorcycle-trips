import { ArrowUpRight } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Logo from "@/components/Logo";

const LINK =
  "inline-flex min-h-11 items-center gap-1 rounded-md text-neutral-300 transition-colors hover:text-white";

export default async function Footer() {
  const t = await getTranslations("footer");
  return (
    <footer className="border-t border-border-subtle">
      <div className="mx-auto flex max-w-[90rem] flex-col gap-x-10 gap-y-1 px-5 py-8 sm:flex-row sm:items-center sm:px-8">
        <p className="flex items-center gap-2.5 sm:mr-auto">
          <Logo size={22} />
          <span className="display-sm text-neutral-100">Ride Replay</span>
        </p>
        <a
          href="https://github.com/Zakaria0531/motorcycle-trips"
          target="_blank"
          rel="noopener noreferrer"
          className={LINK}
        >
          {t("source")}
          <ArrowUpRight size={16} aria-hidden="true" />
        </a>
        <a href="https://www.zhdsolutions.nl" target="_blank" rel="noopener" className={LINK}>
          {t("madeBy")}
          <ArrowUpRight size={16} aria-hidden="true" />
        </a>
      </div>
    </footer>
  );
}
