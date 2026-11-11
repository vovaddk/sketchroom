import type { Point, Rect, Shape, TextShape } from './types';

export const TEXT_LINE_HEIGHT = 1.25;
// shortcut: text width is estimated from glyph count, not measured; switch to canvas measureText if precise boxes matter.
const AVG_GLYPH_WIDTH = 0.56;

export function normalizeRect(a: Point, b: Point): Rect {
  return {
    x: Math.min(a.x, b.x),
    y: Math.min(a.y, b.y),
    w: Math.abs(b.x - a.x),
    h: Math.abs(b.y - a.y),
  };
}

export function textBounds(shape: TextShape): Rect {
  const lines = shape.text.split('\n');
  const longest = Math.max(1, ...lines.map((line) => line.length));
  return {
    x: shape.x,
    y: shape.y,
    w: longest * shape.fontSize * AVG_GLYPH_WIDTH,
    h: lines.length * shape.fontSize * TEXT_LINE_HEIGHT,
  };
}

/** Geometric bounds of a shape, excluding stroke width. */
export function shapeBounds(shape: Shape): Rect {
  switch (shape.kind) {
    case 'rect':
    case 'ellipse':
      return { x: shape.x, y: shape.y, w: shape.w, h: shape.h };
    case 'line':
    case 'arrow':
      return normalizeRect({ x: shape.x1, y: shape.y1 }, { x: shape.x2, y: shape.y2 });
    case 'text':
      return textBounds(shape);
    case 'pen': {
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (const [x, y] of shape.points) {
        minX = Math.min(minX, x);
        minY = Math.min(minY, y);
        maxX = Math.max(maxX, x);
        maxY = Math.max(maxY, y);
      }
      return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
    }
  }
}

export function unionRects(rects: readonly Rect[]): Rect | null {
  if (rects.length === 0) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const r of rects) {
    minX = Math.min(minX, r.x);
    minY = Math.min(minY, r.y);
    maxX = Math.max(maxX, r.x + r.w);
    maxY = Math.max(maxY, r.y + r.h);
  }
  return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
}

export function expandRect(r: Rect, by: number): Rect {
  return { x: r.x - by, y: r.y - by, w: r.w + by * 2, h: r.h + by * 2 };
}

export function rectsIntersect(a: Rect, b: Rect): boolean {
  return a.x <= b.x + b.w && b.x <= a.x + a.w && a.y <= b.y + b.h && b.y <= a.y + a.h;
}

export function rectContainsPoint(r: Rect, p: Point): boolean {
  return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
}

export function distanceToSegment(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSq = dx * dx + dy * dy;
  const t = lengthSq === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lengthSq));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

/** Approximate distance from `p` to the outline of the ellipse inscribed in `box`. */
function distanceToEllipse(p: Point, box: Rect): number {
  const rx = box.w / 2;
  const ry = box.h / 2;
  const cx = box.x + rx;
  const cy = box.y + ry;
  if (rx < 1e-6 || ry < 1e-6) {
    // Degenerate ellipse collapses to the segment through its long axis.
    return distanceToSegment(p, { x: box.x, y: box.y }, { x: box.x + box.w, y: box.y + box.h });
  }
  const nx = (p.x - cx) / rx;
  const ny = (p.y - cy) / ry;
  const r = Math.hypot(nx, ny);
  if (r === 0) return Math.min(rx, ry);
  // Scale the normalized radial error back into world units along the ray through p.
  const rayLength = Math.hypot(p.x - cx, p.y - cy) / r;
  return Math.abs(r - 1) * rayLength;
}

function distanceToRectOutline(p: Point, r: Rect): number {
  const tl = { x: r.x, y: r.y };
  const tr = { x: r.x + r.w, y: r.y };
  const br = { x: r.x + r.w, y: r.y + r.h };
  const bl = { x: r.x, y: r.y + r.h };
  return Math.min(
    distanceToSegment(p, tl, tr),
    distanceToSegment(p, tr, br),
    distanceToSegment(p, br, bl),
    distanceToSegment(p, bl, tl),
  );
}

/**
 * Whether `p` touches the visible ink of `shape`. Unfilled shapes only hit on
 * their outline so that clicking inside an empty rectangle reaches what is behind it.
 */
export function hitTest(shape: Shape, p: Point, tolerance: number): boolean {
  const reach = tolerance + shape.width / 2;
  switch (shape.kind) {
    case 'rect':
      return distanceToRectOutline(p, shape) <= reach;
    case 'ellipse':
      return distanceToEllipse(p, shape) <= reach;
    case 'line':
    case 'arrow':
      return distanceToSegment(p, { x: shape.x1, y: shape.y1 }, { x: shape.x2, y: shape.y2 }) <= reach;
    case 'text':
      return rectContainsPoint(expandRect(textBounds(shape), tolerance), p);
    case 'pen': {
      const pts = shape.points;
      if (pts.length === 1) return Math.hypot(p.x - pts[0][0], p.y - pts[0][1]) <= reach;
      for (let i = 1; i < pts.length; i++) {
        const a = { x: pts[i - 1][0], y: pts[i - 1][1] };
        const b = { x: pts[i][0], y: pts[i][1] };
        if (distanceToSegment(p, a, b) <= reach) return true;
      }
      return false;
    }
  }
}

/** Topmost shape under `p`, or undefined. `shapes` must be in paint order. */
export function shapeAt(shapes: readonly Shape[], p: Point, tolerance: number): Shape | undefined {
  for (let i = shapes.length - 1; i >= 0; i--) {
    if (hitTest(shapes[i], p, tolerance)) return shapes[i];
  }
  return undefined;
}

/** Shapes whose bounds intersect `area` (marquee selection). */
export function shapesInRect(shapes: readonly Shape[], area: Rect): Shape[] {
  return shapes.filter((s) => rectsIntersect(shapeBounds(s), area));
}

export function translateShape<S extends Shape>(shape: S, dx: number, dy: number): S {
  switch (shape.kind) {
    case 'rect':
    case 'ellipse':
    case 'text':
      return { ...shape, x: shape.x + dx, y: shape.y + dy };
    case 'line':
    case 'arrow':
      return { ...shape, x1: shape.x1 + dx, y1: shape.y1 + dy, x2: shape.x2 + dx, y2: shape.y2 + dy };
    case 'pen':
      return { ...shape, points: shape.points.map(([x, y]) => [x + dx, y + dy] as [number, number]) };
  }
}

/** The two barbs of an arrowhead at (x2, y2), sized relative to stroke width. */
export function arrowHead(x1: number, y1: number, x2: number, y2: number, width: number): [Point, Point] {
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const length = Math.min(Math.hypot(x2 - x1, y2 - y1) * 0.5, 10 + width * 3);
  const spread = Math.PI / 7;
  return [
    { x: x2 - length * Math.cos(angle - spread), y: y2 - length * Math.sin(angle - spread) },
    { x: x2 - length * Math.cos(angle + spread), y: y2 - length * Math.sin(angle + spread) },
  ];
}
