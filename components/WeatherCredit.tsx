import { useTranslations } from "next-intl";

/** Open-Meteo's licence asks for this link next to the data itself. */
export default function WeatherCredit({ className = "" }: { className?: string }) {
  const t = useTranslations("weather");
  return (
    <a
      href="https://open-meteo.com/"
      target="_blank"
      rel="noopener"
      className={`text-sm text-neutral-400 underline decoration-border-subtle underline-offset-4 transition hover:text-white ${className}`}
    >
      {t("credit")}
    </a>
  );
}
