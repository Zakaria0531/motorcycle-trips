"use client";

import {
  motion,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useTransform,
  type MotionValue,
} from "framer-motion";
import { ChevronDown, Play } from "lucide-react";
import { useTranslations } from "next-intl";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useMemo, useRef, type ReactNode } from "react";
import RouteTrace from "@/components/RouteTrace";
import UploadButton from "@/components/UploadButton";
import { DEMO_SLUG } from "@/lib/demoRoute";
import type { SceneFrame } from "@/lib/scene/RideScene";
import type { RidePath } from "@/lib/scene/ridePath";
import { CAMERAS, mixShots, wideShot, type Shot } from "@/lib/scene/shots";
import type { RidePoint } from "@/lib/types";

const RideCanvas = dynamic(() => import("@/components/scene/RideCanvas"), { ssr: false });

// Scroll positions (0 to 1 over the whole track) where each camera holds.
// Between two holds the shots blend, so the camera is never cut.
const HOLDS = { hero: [0, 0.06], speed: [0.19, 0.4], lean: [0.51, 0.66], route: [0.79, 1] } as const;
const IDLE_SPEED = 13; // scene units per second, for the self-riding hero

const lerp = (a: number, b: number, f: number) => a + (b - a) * f;
const smooth = (p: number, from: number, to: number) => {
  const f = Math.min(1, Math.max(0, (p - from) / (to - from)));
  return f * f * (3 - 2 * f);
};

/** Where on the road the bike is for a scroll position. Mostly even, but it
 * crawls through the deepest corner while the lean chapter is up. */
function storyDistance(p: number, path: RidePath): number {
  let corner = path.length * 0.55;
  let deepest = 0;
  for (let i = 0; i < path.count; i++) {
    const share = path.s[i] / path.length;
    if (share > 0.4 && share < 0.75 && Math.abs(path.lean[i]) > deepest) {
      deepest = Math.abs(path.lean[i]);
      corner = path.s[i];
    }
  }
  const half = Math.min(9, path.length * 0.02);
  const stops: Array<[number, number]> = [
    [0, path.length * 0.015],
    [0.5, corner - half],
    [0.67, corner + half],
    [0.94, path.length * 0.985],
  ];
  for (let i = 0; i < stops.length - 1; i++) {
    const [p0, s0] = stops[i];
    const [p1, s1] = stops[i + 1];
    if (p <= p1) return lerp(s0, s1, (p - p0) / (p1 - p0));
  }
  return stops[stops.length - 1][1];
}

function storyShot(p: number, path: RidePath, desktop: boolean): Shot {
  // Copy sits left on wide screens and at the bottom on phones; the bike
  // takes the other part of the frame.
  const aside = desktop ? { shiftX: -0.17, shiftY: 0 } : { shiftX: 0, shiftY: 0.17 };
  const wide = wideShot(path.radius);
  const hero: Shot = { ...wide, shiftX: desktop ? -0.16 : 0, shiftY: desktop ? 0.02 : 0.19 };
  const speed: Shot = { ...CAMERAS.chase, ...aside };
  const lean: Shot = { ...CAMERAS.side, ...aside, dist: desktop ? 3.4 : 4.2 };
  const route: Shot = { ...wide, ...aside, az: wide.az + 1.5, el: 1.0, dist: wide.dist * 1.3, ghost: 0.3 };

  if (p < HOLDS.speed[0]) return mixShots(hero, speed, smooth(p, HOLDS.hero[1], HOLDS.speed[0]));
  if (p < HOLDS.lean[0]) return mixShots(speed, lean, smooth(p, HOLDS.speed[1], HOLDS.lean[0]));
  return mixShots(lean, route, smooth(p, HOLDS.lean[1], HOLDS.route[0]));
}

function Chapter({
  progress,
  range,
  last = false,
  children,
}: {
  progress: MotionValue<number>;
  /** [starts appearing, fully in, starts leaving, gone] */
  range: [number, number, number, number];
  /** The final chapter stays on screen. */
  last?: boolean;
  children: ReactNode;
}) {
  const reduce = useReducedMotion();
  const opacity = useTransform(progress, range, [0, 1, 1, last ? 1 : 0]);
  const y = useTransform(progress, range, reduce ? [0, 0, 0, 0] : [70, 0, 0, last ? 0 : -70]);
  const visibility = useTransform(opacity, (v) => (v < 0.02 ? "hidden" : "visible"));
  return (
    <motion.div
      style={{ opacity, y, visibility }}
      className="absolute inset-x-5 bottom-10 max-w-xl sm:inset-x-8 md:bottom-auto md:top-1/2 md:w-[26rem] md:-translate-y-1/2 lg:w-[32rem]"
    >
      {children}
    </motion.div>
  );
}

interface RideStoryProps {
  points: RidePoint[];
  /** With chapters, scrolling rides the bike down the road. Without, the
   * scene is a single screen and the bike rides by itself. */
  chapters: boolean;
  uploading: boolean;
  uploadError: string | null;
  onFile: (file: File) => void;
}

export default function RideStory({ points, chapters, uploading, uploadError, onFile }: RideStoryProps) {
  const t = useTranslations("home");
  const tUnits = useTranslations("units");
  const reduce = useReducedMotion();
  const trackRef = useRef<HTMLElement>(null);
  const speedRef = useRef<HTMLSpanElement>(null);
  const leanRef = useRef<HTMLSpanElement>(null);
  const leanBarRef = useRef<SVGGElement>(null);
  const ridden = useRef<number | null>(null);
  const clock = useRef(0);

  const { scrollYProgress } = useScroll({ target: trackRef, offset: ["start start", "end end"] });
  const still = useMotionValue(0);
  const progress = chapters ? scrollYProgress : still;
  const heroOpacity = useTransform(progress, [0, 0.05, 0.11], [1, 1, 0]);
  const heroY = useTransform(progress, [0, 0.11], [0, reduce ? 0 : -90]);
  const heroVisibility = useTransform(heroOpacity, (v) => (v < 0.02 ? "hidden" : "visible"));

  const onFrame = useCallback(
    (dt: number, path: RidePath): SceneFrame => {
      const p = progress.get();
      if (!reduce) clock.current += dt;

      let target: number;
      if (chapters) target = storyDistance(p, path);
      else target = (path.length * 0.1 + clock.current * IDLE_SPEED) % path.length;
      // Ease towards the scroll position: a wheel moves in steps, a bike
      // doesn't. The idle ride restarts with a jump, so don't ease that.
      const from = ridden.current;
      const s =
        from === null || reduce || !chapters ? target : from + (target - from) * (1 - Math.exp(-4.5 * dt));
      ridden.current = s;

      const state = path.atDistance(s);
      if (speedRef.current) speedRef.current.textContent = state.speedKmh.toFixed(0);
      if (leanRef.current) leanRef.current.textContent = Math.abs(state.lean).toFixed(0);
      leanBarRef.current?.setAttribute("transform", `rotate(${state.lean.toFixed(1)} 100 100)`);

      const shot = storyShot(p, path, window.innerWidth >= 768);
      // The opening view turns slowly until the visitor takes over.
      shot.az += Math.sin(clock.current * 0.07) * 0.7 * (1 - smooth(p, 0, 0.16));
      shot.ease = chapters && p > 0.02 ? 7 : 2.2;
      return { state, shot };
    },
    [chapters, progress, reduce]
  );

  const fallback = useMemo(
    () => <RouteTrace points={points} className="mx-auto h-full w-full max-w-3xl opacity-60 md:ml-auto md:mr-0" />,
    [points]
  );

  return (
    <section ref={trackRef} className={chapters ? "relative h-[620svh]" : "relative h-[92svh]"}>
      <div className={`overflow-hidden ${chapters ? "sticky top-0 h-svh" : "h-full"}`}>
        <RideCanvas points={points} onFrame={onFrame} fallback={fallback} className="absolute inset-0" />
        {/* Quiet the picture behind the copy: left on desktop, below on phones. */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-background via-background/60 via-35% to-transparent to-65% md:bg-gradient-to-r md:from-background/90 md:via-background/45 md:via-35%"
        />

        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-background/75 to-transparent" />

        <div className="relative mx-auto h-full max-w-[90rem]">
          <motion.div
            style={{ opacity: heroOpacity, y: heroY, visibility: heroVisibility }}
            className="absolute inset-x-5 bottom-12 sm:inset-x-8 md:bottom-[12svh]"
          >
            <h1
              // Split into words to animate them; read out as one sentence.
              aria-label={t("hero.headline")}
              className="display text-[clamp(3.4rem,10.5vw,9.5rem)] text-neutral-100"
            >
              {t("hero.headline")
                .split(" ")
                .map((word, i) => (
                  <span key={i} className="inline-block overflow-hidden pb-[0.14em] pr-[0.26em] align-bottom">
                    <motion.span
                      className="inline-block"
                      initial={reduce ? false : { y: "115%", skewX: -14 }}
                      animate={{ y: 0, skewX: 0 }}
                      transition={{ duration: 1.1, delay: 0.15 + i * 0.09, ease: [0.16, 1, 0.3, 1] }}
                    >
                      {word}
                    </motion.span>
                  </span>
                ))}
            </h1>
            <motion.div
              initial={reduce ? false : { opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.9, delay: 0.55, ease: [0.16, 1, 0.3, 1] }}
            >
              <p className="mt-3 max-w-[34rem] text-base leading-relaxed text-neutral-300 sm:text-lg">
                {t("hero.subtext")}
              </p>
              <div className="mt-6 flex flex-wrap items-center gap-3">
                <UploadButton loading={uploading} onFile={onFile} />
                <Link href={`/ride/${DEMO_SLUG}`} className="btn btn-quiet !min-h-12 !px-5 !text-base">
                  <Play size={17} fill="currentColor" />
                  {t("hero.demo")}
                </Link>
              </div>
              <p role={uploadError ? "alert" : undefined} className={`mt-3 text-sm ${uploadError ? "text-redline" : "text-neutral-400"}`}>
                {uploadError ?? t("hero.dropHint")}
              </p>
            </motion.div>
            {chapters && (
              <ChevronDown
                aria-hidden="true"
                size={26}
                className="absolute bottom-1 right-0 hidden animate-bounce text-neutral-300 md:block"
              />
            )}
          </motion.div>

          {chapters && (
            <>
              <Chapter progress={progress} range={[0.17, 0.22, 0.37, 0.42]}>
                <p className="readout text-headlight">
                  <span ref={speedRef} className="text-[clamp(6rem,15vw,12rem)] leading-[0.85]">
                    0
                  </span>
                  <span className="ml-3 text-2xl text-neutral-300">{tUnits("kmh")}</span>
                </p>
                <h2 className="display mt-5 text-4xl text-neutral-100 lg:text-5xl">{t("story.speedTitle")}</h2>
                <p className="mt-4 leading-relaxed text-neutral-300 lg:text-lg">{t("story.speedBody")}</p>
              </Chapter>

              <Chapter progress={progress} range={[0.47, 0.52, 0.65, 0.7]}>
                <div className="flex items-center gap-6">
                  <p className="readout text-headlight">
                    <span ref={leanRef} className="text-[clamp(6rem,15vw,12rem)] leading-[0.85]">
                      0
                    </span>
                    <span className="text-6xl">°</span>
                  </p>
                  <svg viewBox="0 0 200 200" className="h-24 w-24 shrink-0 lg:h-32 lg:w-32" aria-hidden="true">
                    <path d="M20 100 A80 80 0 0 1 180 100" fill="none" stroke="var(--border-subtle)" strokeWidth={8} strokeLinecap="round" />
                    <g ref={leanBarRef}>
                      <path d="M100 118 V28" stroke="var(--accent)" strokeWidth={10} strokeLinecap="round" />
                    </g>
                    <circle cx={100} cy={118} r={11} fill="var(--headlight)" />
                  </svg>
                </div>
                <h2 className="display mt-5 text-4xl text-neutral-100 lg:text-5xl">{t("story.leanTitle")}</h2>
                <p className="mt-4 leading-relaxed text-neutral-300 lg:text-lg">{t("story.leanBody")}</p>
              </Chapter>

              <Chapter progress={progress} range={[0.8, 0.88, 0.99, 1]} last>
                <h2 className="display text-5xl text-neutral-100 lg:text-7xl">{t("story.endTitle")}</h2>
                <p className="mt-4 leading-relaxed text-neutral-300 lg:text-lg">
                  {t.rich("story.endBody", {
                    app: (chunks) => (
                      <a href="https://www.tszheichoi.com/sensorlogger" target="_blank" rel="noopener noreferrer" className="link">
                        {chunks}
                      </a>
                    ),
                    privacy: (chunks) => (
                      <Link href="/privacy" className="link">
                        {chunks}
                      </Link>
                    ),
                  })}
                </p>
                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <UploadButton loading={uploading} onFile={onFile} />
                  <Link href={`/ride/${DEMO_SLUG}`} className="btn btn-quiet !min-h-12 !px-5 !text-base">
                    <Play size={17} fill="currentColor" />
                    {t("hero.demo")}
                  </Link>
                </div>
              </Chapter>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
