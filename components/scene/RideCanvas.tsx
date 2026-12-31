"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { RideScene, type SceneFrame } from "@/lib/scene/RideScene";
import { buildRidePath, type RidePath } from "@/lib/scene/ridePath";
import type { RidePoint } from "@/lib/types";

/** How long a lost WebGL context gets to come back. */
const CONTEXT_RESTORE_MS = 4000;

interface RideCanvasProps {
  points: RidePoint[];
  /** Called once per frame; answers where the bike is and how to film it. */
  onFrame: (dt: number, path: RidePath) => SceneFrame;
  colorMode?: "speed" | "lean";
  /** Lets the visitor drag to look around the bike. */
  draggable?: boolean;
  /** Changing this puts a dragged camera back in place. */
  cameraKey?: string;
  /** Shown when WebGL is missing or the ride has no usable shape. */
  fallback?: ReactNode;
  /** Called when the fallback replaces the scene. Pass a stable function. */
  onUnavailable?: () => void;
  className?: string;
}

/** Hosts a RideScene: sizes it, pauses it off-screen, and cleans it up.
 * Import with next/dynamic and ssr: false, as three.js needs a browser. */
export default function RideCanvas({
  points,
  onFrame,
  colorMode = "speed",
  draggable = false,
  cameraKey,
  fallback = null,
  onUnavailable,
  className = "",
}: RideCanvasProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<RideScene | null>(null);
  const onFrameRef = useRef(onFrame);
  const [failed, setFailed] = useState(false);
  const path = useMemo(() => buildRidePath(points), [points]);

  useEffect(() => {
    onFrameRef.current = onFrame;
  }, [onFrame]);

  const unavailable = failed || !path;
  useEffect(() => {
    if (unavailable) onUnavailable?.();
  }, [unavailable, onUnavailable]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host || !path) return;
    // A fresh canvas per scene: a disposed WebGL context can't be reused,
    // and React's development double-mount would otherwise try to.
    const canvas = document.createElement("canvas");
    canvas.className = "block h-full w-full";
    canvas.setAttribute("aria-hidden", "true");
    host.appendChild(canvas);

    let scene: RideScene;
    try {
      scene = new RideScene(canvas, path, (dt) => onFrameRef.current(dt, path), {
        reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
      });
    } catch (err) {
      console.warn("3D view unavailable:", err);
      canvas.remove();
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setFailed(true);
      return;
    }
    sceneRef.current = scene;

    const resize = new ResizeObserver(() => scene.resize(host.clientWidth, host.clientHeight));
    resize.observe(host);
    scene.resize(host.clientWidth, host.clientHeight);

    const visible = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) scene.start();
      else scene.stop();
    });
    visible.observe(host);

    // three.js rebuilds its own state after a lost context, but a paused
    // scene has to be told to draw again.
    let lost = false;
    let giveUp: ReturnType<typeof setTimeout> | undefined;
    // A browser may hold the context back until its tab is visible again, so
    // only count down while it is.
    const countDown = () => {
      clearTimeout(giveUp);
      if (!lost || document.visibilityState !== "visible") return;
      giveUp = setTimeout(() => setFailed(true), CONTEXT_RESTORE_MS);
    };
    const onLost = () => {
      lost = true;
      countDown();
    };
    const onRestored = () => {
      lost = false;
      countDown();
      scene.invalidate();
    };
    document.addEventListener("visibilitychange", countDown);
    canvas.addEventListener("webglcontextlost", onLost);
    canvas.addEventListener("webglcontextrestored", onRestored);

    return () => {
      clearTimeout(giveUp);
      document.removeEventListener("visibilitychange", countDown);
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onRestored);
      visible.disconnect();
      resize.disconnect();
      scene.dispose();
      canvas.remove();
      sceneRef.current = null;
    };
  }, [path, failed]);

  useEffect(() => {
    sceneRef.current?.setColorMode(colorMode);
  }, [colorMode, path]);

  useEffect(() => {
    sceneRef.current?.resetOrbit();
  }, [cameraKey]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host || !draggable) return;
    let last: { x: number; y: number } | null = null;
    const down = (e: PointerEvent) => {
      last = { x: e.clientX, y: e.clientY };
      host.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      if (!last) return;
      sceneRef.current?.orbitBy((last.x - e.clientX) * 0.006, (e.clientY - last.y) * 0.004);
      last = { x: e.clientX, y: e.clientY };
    };
    const up = () => {
      last = null;
    };
    host.addEventListener("pointerdown", down);
    host.addEventListener("pointermove", move);
    host.addEventListener("pointerup", up);
    host.addEventListener("pointercancel", up);
    return () => {
      host.removeEventListener("pointerdown", down);
      host.removeEventListener("pointermove", move);
      host.removeEventListener("pointerup", up);
      host.removeEventListener("pointercancel", up);
    };
  }, [draggable]);

  if (unavailable) return <>{fallback}</>;

  return (
    <div
      ref={hostRef}
      // pan-y keeps vertical page scrolling on touch; sideways drags orbit.
      className={`${draggable ? "cursor-grab touch-pan-y active:cursor-grabbing" : ""} ${className}`}
    />
  );
}
