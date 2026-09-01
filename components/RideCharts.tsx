"use client";

import { toPng } from "html-to-image";
import JSZip from "jszip";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  CHART_ACCENT as ACCENT,
  CHART_AXIS_COLOR as AXIS_COLOR,
  CHART_BG,
  CHART_GRID_COLOR as GRID_COLOR,
  CHART_TOOLTIP_BG as TOOLTIP_BG,
} from "@/lib/chartTheme";
import type { AppLocale } from "@/i18n/request";
import { intlLocaleFor } from "@/lib/locale-format";
import { formatRideDate } from "@/lib/stats";
import type { RideMetadata, RidePoint } from "@/lib/types";

const GRAVITY_MS2 = 9.81;

// 4x the on-screen CSS pixel size. At this chart size (a few hundred px)
// that's still only a few hundred KB per PNG — plenty of headroom before
// "unreasonably large", and crisp when viewed fullscreen.
const EXPORT_PIXEL_RATIO = 4;

// Charts render fine well past this, but a multi-hour ride at 1Hz can still
// be tens of thousands of points — downsample purely for chart rendering.
// The stat cards always compute from the full `points` array, never this.
const MAX_CHART_POINTS = 500;

interface ChartDatum {
  t: number;
  speedKmh: number;
  accelMag: number;
  gForce: number;
}

function downsample<T>(data: T[], maxPoints: number): T[] {
  if (data.length <= maxPoints) return data;
  const step = data.length / maxPoints;
  const out: T[] = [];
  for (let i = 0; i < maxPoints; i++) {
    out.push(data[Math.floor(i * step)]);
  }
  const last = data[data.length - 1];
  if (out[out.length - 1] !== last) out.push(last);
  return out;
}

function formatMmSs(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${m}:${sec.toString().padStart(2, "0")}`;
}

function sanitizeForFilename(s: string): string {
  return s.replace(/[^a-z0-9]+/gi, "-").replace(/^-+|-+$/g, "");
}

async function exportChartPng(el: HTMLElement): Promise<string> {
  return toPng(el, { backgroundColor: CHART_BG, pixelRatio: EXPORT_PIXEL_RATIO });
}

function dataUrlToBase64(dataUrl: string): string {
  return dataUrl.slice(dataUrl.indexOf(",") + 1);
}

function triggerDownload(href: string, filename: string) {
  const link = document.createElement("a");
  link.href = href;
  link.download = filename;
  link.click();
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  triggerDownload(url, filename);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

interface RideChartsProps {
  points: RidePoint[];
  metadata: RideMetadata;
}

type ChartKey = "speed" | "acceleration" | "gforce";

export default function RideCharts({ points, metadata }: RideChartsProps) {
  const t = useTranslations("rideCharts");
  const tUnits = useTranslations("units");
  const intlLocale = intlLocaleFor(useLocale() as AppLocale);
  const startT = points[0]?.t ?? 0;

  const speedRef = useRef<HTMLDivElement>(null);
  const accelRef = useRef<HTMLDivElement>(null);
  const gforceRef = useRef<HTMLDivElement>(null);

  // Which export is in flight, if any — shared across all four buttons so
  // an individual download and "Download All" never capture the same DOM
  // nodes at once.
  const [busy, setBusy] = useState<ChartKey | "all" | null>(null);

  const chartData = useMemo<ChartDatum[]>(() => {
    const full = points.map((p) => ({
      t: p.t - startT,
      speedKmh: p.speedKmh,
      accelMag: p.peakAccel,
      gForce: p.peakAccel / GRAVITY_MS2,
    }));
    return downsample(full, MAX_CHART_POINTS);
  }, [points, startT]);

  const handleDownloadOne = async (
    ref: React.RefObject<HTMLDivElement | null>,
    filename: string,
    key: ChartKey
  ) => {
    if (!ref.current) return;
    setBusy(key);
    try {
      const dataUrl = await exportChartPng(ref.current);
      triggerDownload(dataUrl, filename);
      toast.success(t("toastDownloaded"));
    } catch {
      // The busy-state progress UI already covers "in progress" — this
      // only needs to report the final outcome.
      toast.error(t("toastDownloadFailed"));
    } finally {
      setBusy(null);
    }
  };

  const handleDownloadAll = async () => {
    if (!speedRef.current || !accelRef.current || !gforceRef.current) return;
    setBusy("all");
    try {
      const [speedUrl, accelUrl, gforceUrl] = await Promise.all([
        exportChartPng(speedRef.current),
        exportChartPng(accelRef.current),
        exportChartPng(gforceRef.current),
      ]);

      const zip = new JSZip();
      zip.file("speed-chart.png", dataUrlToBase64(speedUrl), { base64: true });
      zip.file("acceleration-chart.png", dataUrlToBase64(accelUrl), { base64: true });
      zip.file("gforce-chart.png", dataUrlToBase64(gforceUrl), { base64: true });
      const blob = await zip.generateAsync({ type: "blob" });

      const dateLabel = sanitizeForFilename(
        formatRideDate(metadata.recordingEpochMs, metadata.recordingTimezone, intlLocale) ?? "ride"
      );
      triggerBlobDownload(blob, `ride-charts-${dateLabel}.zip`);
      toast.success(t("toastAllDownloaded"));
    } catch {
      toast.error(t("toastAllDownloadFailed"));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between px-1">
        <h2 className="text-sm font-medium text-neutral-300">{t("title")}</h2>
        <button
          type="button"
          onClick={handleDownloadAll}
          disabled={busy !== null}
          className="rounded-md border border-border-subtle bg-surface-raised px-2.5 py-1 text-[11px] font-medium text-neutral-300 transition hover:text-neutral-100 disabled:cursor-default disabled:opacity-50"
        >
          {busy === "all" ? t("exporting") : t("downloadAll")}
        </button>
      </div>
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
        <ChartCard
          containerRef={speedRef}
          title={t("speedTitle")}
          unit={tUnits("kmh")}
          dataKey="speedKmh"
          data={chartData}
          downloading={busy === "speed"}
          disabled={busy !== null}
          onDownload={() => handleDownloadOne(speedRef, "ride-speed-chart.png", "speed")}
        />
        <ChartCard
          containerRef={accelRef}
          title={t("accelTitle")}
          unit="m/s²"
          dataKey="accelMag"
          data={chartData}
          downloading={busy === "acceleration"}
          disabled={busy !== null}
          onDownload={() =>
            handleDownloadOne(accelRef, "ride-acceleration-chart.png", "acceleration")
          }
        />
        <ChartCard
          containerRef={gforceRef}
          title={t("gforceTitle")}
          unit="g"
          dataKey="gForce"
          data={chartData}
          decimals={2}
          downloading={busy === "gforce"}
          disabled={busy !== null}
          onDownload={() => handleDownloadOne(gforceRef, "ride-gforce-chart.png", "gforce")}
        />
      </div>
    </div>
  );
}

interface ChartCardProps {
  containerRef: React.RefObject<HTMLDivElement | null>;
  title: string;
  unit: string;
  dataKey: keyof ChartDatum;
  data: ChartDatum[];
  decimals?: number;
  downloading: boolean;
  disabled: boolean;
  onDownload: () => void;
}

function ChartCard({
  containerRef,
  title,
  unit,
  dataKey,
  data,
  decimals = 1,
  downloading,
  disabled,
  onDownload,
}: ChartCardProps) {
  const t = useTranslations("rideCharts");
  return (
    <div className="rounded-lg border border-border-subtle bg-surface p-4">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-xs uppercase tracking-wide text-neutral-500">{title}</span>
        {/* <button
          type="button"
          onClick={onDownload}
          disabled={disabled}
          className="rounded-md border border-border-subtle bg-surface-raised px-2 py-1 text-[11px] font-medium text-neutral-300 transition hover:text-neutral-100 disabled:cursor-default disabled:opacity-50"
        >
          {downloading ? "Exporting…" : "Download PNG"}
        </button> */}
      </div>

      <div ref={containerRef} style={{ background: CHART_BG }} className="rounded-lg p-1">
        <div className="h-48 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 4, right: 12, left: 16, bottom: 0 }}>
              <CartesianGrid stroke={GRID_COLOR} strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="t"
                tickFormatter={formatMmSs}
                tick={{ fill: AXIS_COLOR, fontSize: 11 }}
                axisLine={{ stroke: GRID_COLOR }}
                tickLine={false}
                minTickGap={30}
              />
              <YAxis
                tick={{ fill: AXIS_COLOR, fontSize: 11 }}
                axisLine={{ stroke: GRID_COLOR }}
                tickLine={false}
                width={44}
              />
              <Tooltip
                contentStyle={{
                  background: TOOLTIP_BG,
                  border: `1px solid ${GRID_COLOR}`,
                  borderRadius: 8,
                  fontSize: 12,
                }}
                labelStyle={{ color: "#e5e5e5" }}
                itemStyle={{ color: ACCENT }}
                labelFormatter={(label) => t("elapsed", { time: formatMmSs(Number(label)) })}
                formatter={(value) => [`${Number(value).toFixed(decimals)} ${unit}`, title]}
              />
              <Line
                type="monotone"
                dataKey={dataKey}
                stroke={ACCENT}
                strokeWidth={2}
                dot={false}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
