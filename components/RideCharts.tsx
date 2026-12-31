"use client";

import { toPng } from "html-to-image";
import JSZip from "jszip";
import { useLocale, useTranslations } from "next-intl";
import { Download, LoaderCircle } from "lucide-react";
import { memo, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  Area,
  AreaChart,
  CartesianGrid,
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
  CHART_CURSOR,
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
  /** Clicking a chart moves the replay to that moment. */
  onSeek: (t: number) => void;
}

type ChartKey = "speed" | "acceleration" | "gforce";

// Memoised: the replay re-renders its parent many times a second, and three
// full charts can't keep up with that. The playhead moves through a CSS
// variable (--playhead, 0 to 1) set on an ancestor instead.
export default memo(function RideCharts({ points, metadata, onSeek }: RideChartsProps) {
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

  const seek = (elapsed: number) => onSeek(startT + elapsed);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="display text-4xl text-neutral-100">{t("title")}</h2>
        <button type="button" onClick={handleDownloadAll} disabled={busy !== null} className="btn btn-quiet">
          {busy === "all" ? <LoaderCircle size={17} className="animate-spin" /> : <Download size={17} />}
          {busy === "all" ? t("exporting") : t("downloadAll")}
        </button>
      </div>
      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <ChartCard
          containerRef={speedRef}
          title={t("speedTitle")}
          unit={tUnits("kmh")}
          dataKey="speedKmh"
          data={chartData}
          tall
          downloading={busy === "speed"}
          disabled={busy !== null}
          onSeek={seek}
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
          onSeek={seek}
          onDownload={() => handleDownloadOne(accelRef, "ride-acceleration-chart.png", "acceleration")}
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
          onSeek={seek}
          onDownload={() => handleDownloadOne(gforceRef, "ride-gforce-chart.png", "gforce")}
        />
      </div>
    </div>
  );
});

interface ChartCardProps {
  containerRef: React.RefObject<HTMLDivElement | null>;
  title: string;
  unit: string;
  dataKey: keyof ChartDatum;
  data: ChartDatum[];
  decimals?: number;
  tall?: boolean;
  downloading: boolean;
  disabled: boolean;
  onSeek: (elapsed: number) => void;
  onDownload: () => void;
}

const AXIS_WIDTH = 44;
const MARGIN_RIGHT = 14;

function ChartCard({
  containerRef,
  title,
  unit,
  dataKey,
  data,
  decimals = 1,
  tall = false,
  downloading,
  disabled,
  onSeek,
  onDownload,
}: ChartCardProps) {
  const t = useTranslations("rideCharts");
  const gradientId = `fill-${dataKey}`;
  return (
    <div className={`rounded-2xl bg-surface p-4 sm:p-5 ${tall ? "lg:col-span-2" : ""}`}>
      <div className="mb-3 flex items-center justify-between gap-3">
        <h3 className="font-semibold text-neutral-200">{title}</h3>
        <button
          type="button"
          onClick={onDownload}
          disabled={disabled}
          aria-label={t("downloadOne", { title })}
          title={t("downloadOne", { title })}
          className="grid h-10 w-10 place-items-center rounded-lg text-neutral-400 transition hover:bg-white/8 hover:text-white disabled:opacity-50"
        >
          {downloading ? <LoaderCircle size={17} className="animate-spin" /> : <Download size={17} />}
        </button>
      </div>

      <div className="relative">
        <div ref={containerRef} style={{ background: CHART_BG }}>
          <div className={`w-full cursor-pointer ${tall ? "h-64" : "h-48"}`}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={data}
                margin={{ top: 6, right: MARGIN_RIGHT, left: 0, bottom: 0 }}
                onClick={(state) => {
                  const at = Number(state?.activeLabel);
                  if (Number.isFinite(at)) onSeek(at);
                }}
              >
                <defs>
                  <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor={ACCENT} stopOpacity={0.3} />
                    <stop offset="1" stopColor={ACCENT} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke={GRID_COLOR} vertical={false} />
                {/* A true time axis: evenly spaced samples would drift
                    away from the playhead wherever fixes are missing. */}
                <XAxis
                  dataKey="t"
                  type="number"
                  domain={["dataMin", "dataMax"]}
                  tickFormatter={formatMmSs}
                  tick={{ fill: AXIS_COLOR, fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  minTickGap={40}
                />
                <YAxis
                  tick={{ fill: AXIS_COLOR, fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  width={AXIS_WIDTH}
                />
                <Tooltip
                  cursor={{ stroke: AXIS_COLOR, strokeWidth: 1 }}
                  contentStyle={{ background: TOOLTIP_BG, border: "none", borderRadius: 10, fontSize: 13 }}
                  labelStyle={{ color: "#c6d5db" }}
                  itemStyle={{ color: ACCENT }}
                  labelFormatter={(label) => t("elapsed", { time: formatMmSs(Number(label)) })}
                  formatter={(value) => [`${Number(value).toFixed(decimals)} ${unit}`, title]}
                />
                <Area
                  type="monotone"
                  dataKey={dataKey}
                  stroke={ACCENT}
                  strokeWidth={2}
                  fill={`url(#${gradientId})`}
                  dot={false}
                  activeDot={{ r: 4, fill: CHART_CURSOR, stroke: "none" }}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
        {/* Outside the exported element, so it never ends up in a PNG. */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-[30px] top-1.5 w-0.5 -translate-x-1/2 rounded-full bg-accent shadow-[0_0_10px_var(--accent)]"
          style={{
            left: `calc(${AXIS_WIDTH}px + (100% - ${AXIS_WIDTH + MARGIN_RIGHT}px) * var(--playhead, 0))`,
          }}
        />
      </div>
    </div>
  );
}
