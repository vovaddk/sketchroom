import type { Point, Rect } from './types';

/**
 * Viewport over the infinite board. `x`/`y` is the world point shown at the
 * screen's top-left corner; `zoom` is screen pixels per world unit.
 * screen = (world - camera) * zoom
 */
export interface Camera {
  x: number;
  y: number;
  zoom: number;
}

export const MIN_ZOOM = 0.1;
export const MAX_ZOOM = 8;
export const DEFAULT_CAMERA: Camera = { x: 0, y: 0, zoom: 1 };

export const clampZoom = (zoom: number): number => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));

export function screenToWorld(p: Point, c: Camera): Point {
  return { x: p.x / c.zoom + c.x, y: p.y / c.zoom + c.y };
}

export function worldToScreen(p: Point, c: Camera): Point {
  return { x: (p.x - c.x) * c.zoom, y: (p.y - c.y) * c.zoom };
}

/** Pan by a screen-space delta (content follows the pointer). */
export function panBy(c: Camera, dx: number, dy: number): Camera {
  return { ...c, x: c.x - dx / c.zoom, y: c.y - dy / c.zoom };
}

/** Zoom by `factor` while keeping the world point under `anchor` (screen space) fixed. */
export function zoomAt(c: Camera, anchor: Point, factor: number): Camera {
  const zoom = clampZoom(c.zoom * factor);
  const world = screenToWorld(anchor, c);
  return { x: world.x - anchor.x / zoom, y: world.y - anchor.y / zoom, zoom };
}

/**
 * Two-finger gesture: the world point that was under the starting midpoint ends
 * up under the current midpoint, scaled by the change in finger distance.
 */
export function pinch(start: Camera, from: [Point, Point], to: [Point, Point]): Camera {
  const mid = (a: Point, b: Point): Point => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  const dist = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y) || 1;
  const anchorWorld = screenToWorld(mid(...from), start);
  const zoom = clampZoom(start.zoom * (dist(...to) / dist(...from)));
  const m = mid(...to);
  return { x: anchorWorld.x - m.x / zoom, y: anchorWorld.y - m.y / zoom, zoom };
}

/** World-space rectangle visible in a `width` x `height` viewport. */
export function visibleWorld(c: Camera, width: number, height: number): Rect {
  return { x: c.x, y: c.y, w: width / c.zoom, h: height / c.zoom };
}
