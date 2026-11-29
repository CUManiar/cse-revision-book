/**
 * Map geometry: the visible frame (pan and zoom) and pin placement.
 * Everything here works in "map units", the output of projectSite().
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { projectSite } from "../../data/subcontinent";
import type { MapSite } from "../../lib/preparePage";

export type Point = [number, number];
/** The part of the map currently shown: top-left corner plus size. */
export type Frame = { x: number; y: number; w: number; h: number };

/** Width : height of the map canvas (matches the CSS aspect-ratio). */
export const ASPECT = 625 / 550;
/** Drawable area in map units (60°E–100°E, 5°N–38°N plus a margin). */
const WORLD = { minX: 0, maxX: 656, minY: 0, maxY: 546 };
const MAX_W = 640;
const MIN_W = 64;

/** Keeps a frame inside the world and within the zoom limits. */
export function clampFrame(frame: Frame): Frame {
  const w = Math.min(Math.max(frame.w, MIN_W), MAX_W);
  const h = w / ASPECT;
  const fit = (pos: number, size: number, min: number, max: number) =>
    size >= max - min
      ? min + (max - min - size) / 2
      : Math.min(Math.max(pos, min), max - size);
  return {
    x: fit(frame.x, w, WORLD.minX, WORLD.maxX),
    y: fit(frame.y, h, WORLD.minY, WORLD.maxY),
    w,
    h,
  };
}

/** The smallest frame that shows all the given sites with some padding. */
export function fitFrame(sites: MapSite[], minWidth = 300, pad = 46): Frame {
  if (sites.length === 0)
    return clampFrame({ x: 0, y: 0, w: MAX_W, h: MAX_W / ASPECT });
  const points = sites.map((site) =>
    projectSite(site.longitude, site.latitude),
  );
  const minX = Math.min(...points.map((p) => p[0])) - pad;
  const maxX = Math.max(...points.map((p) => p[0])) + pad;
  const minY = Math.min(...points.map((p) => p[1])) - pad;
  const maxY = Math.max(...points.map((p) => p[1])) + pad;
  const w = Math.max(maxX - minX, (maxY - minY) * ASPECT, minWidth);
  const h = w / ASPECT;
  return clampFrame({
    x: (minX + maxX) / 2 - w / 2,
    y: (minY + maxY) / 2 - h / 2,
    w,
    h,
  });
}

/** Zooms by `factor` (above 1 zooms in), keeping `focus` at the same screen spot. */
export function zoomFrame(frame: Frame, factor: number, focus?: Point): Frame {
  const w = Math.min(Math.max(frame.w / factor, MIN_W), MAX_W);
  const k = w / frame.w;
  const [fx, fy] = focus ?? [frame.x + frame.w / 2, frame.y + frame.h / 2];
  return clampFrame({
    x: fx - (fx - frame.x) * k,
    y: fy - (fy - frame.y) * k,
    w,
    h: w / ASPECT,
  });
}

/** Same zoom level, centred on a point. */
export function centerOn(frame: Frame, [px, py]: Point): Frame {
  return clampFrame({ ...frame, x: px - frame.w / 2, y: py - frame.h / 2 });
}

export function contains(frame: Frame, [px, py]: Point, margin = 0): boolean {
  return (
    px >= frame.x + margin &&
    px <= frame.x + frame.w - margin &&
    py >= frame.y + margin &&
    py <= frame.y + frame.h - margin
  );
}

/**
 * Places one pin per site. A pin that would sit on top of an earlier pin is
 * moved to the nearest free spot around its true location; the canvas then
 * draws a leader line back to that location. The result depends only on the
 * sites and the zoom level, so panning never makes pins jump.
 */
export function layoutPins(sites: MapSite[], separation: number): Point[] {
  const placed: Point[] = [];
  for (const site of sites) {
    const origin = projectSite(site.longitude, site.latitude);
    const isFree = (point: Point) =>
      placed.every(
        ([x, y]) => Math.hypot(x - point[0], y - point[1]) >= separation,
      );
    let position = origin;

    if (!isFree(origin)) {
      search: for (let ring = 1; ring <= 16; ring++) {
        const radius = separation * (0.45 + ring * 0.3);
        for (let step = 0; step < 20; step++) {
          const theta = (step / 20) * Math.PI * 2 + ring * 0.37;
          const candidate: Point = [
            origin[0] + radius * Math.cos(theta),
            origin[1] + radius * Math.sin(theta),
          ];
          if (isFree(candidate)) {
            position = candidate;
            break search;
          }
        }
      }
    }
    placed.push(position);
  }
  return placed;
}

/**
 * Frame state with a short glide for button zooms and an instant update for
 * dragging. `target` is where a glide will end; pin spacing uses it so the
 * pins do not reshuffle on every animation frame.
 */
export function useMapFrame(initial: Frame) {
  const [frame, setFrame] = useState(initial);
  const [target, setTarget] = useState(initial);
  const latest = useRef(initial);
  const animation = useRef(0);

  const apply = useCallback((next: Frame) => {
    latest.current = next;
    setFrame(next);
  }, []);

  const glide = useCallback(
    (next: Frame) => {
      cancelAnimationFrame(animation.current);
      setTarget(next);
      const reduceMotion = window.matchMedia?.(
        "(prefers-reduced-motion: reduce)",
      ).matches;
      if (reduceMotion) {
        apply(next);
        return;
      }
      const from = latest.current;
      const started = performance.now();
      const tick = (now: number) => {
        const t = Math.min(1, (now - started) / 260);
        const ease = 1 - Math.pow(1 - t, 3);
        apply({
          x: from.x + (next.x - from.x) * ease,
          y: from.y + (next.y - from.y) * ease,
          w: from.w + (next.w - from.w) * ease,
          h: from.h + (next.h - from.h) * ease,
        });
        if (t < 1) animation.current = requestAnimationFrame(tick);
      };
      animation.current = requestAnimationFrame(tick);
    },
    [apply],
  );

  /** Moves the map by a drag distance given in map units. */
  const shift = useCallback(
    (dx: number, dy: number) => {
      cancelAnimationFrame(animation.current);
      const next = clampFrame({
        ...latest.current,
        x: latest.current.x - dx,
        y: latest.current.y - dy,
      });
      setTarget(next);
      apply(next);
    },
    [apply],
  );

  useEffect(() => () => cancelAnimationFrame(animation.current), []);

  return { frame, target, glide, shift };
}
