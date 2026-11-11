import { describe, expect, it } from 'vitest';
import {
  arrowHead,
  distanceToSegment,
  hitTest,
  normalizeRect,
  shapeAt,
  shapeBounds,
  shapesInRect,
  translateShape,
  unionRects,
} from './geometry';
import type { BoxShape, LineShape, PenShape, Shape, TextShape } from './types';

const style = { color: '#000', width: 2 };
const rect = (over: Partial<BoxShape> = {}): BoxShape => ({ id: 'r', z: 1, kind: 'rect', x: 0, y: 0, w: 100, h: 50, ...style, ...over });
const ellipse = (over: Partial<BoxShape> = {}): BoxShape => ({ ...rect(over), id: 'e', kind: 'ellipse', ...over });
const line: LineShape = { id: 'l', z: 2, kind: 'arrow', x1: 10, y1: 90, x2: 0, y2: 0, ...style };
const pen: PenShape = { id: 'p', z: 3, kind: 'pen', points: [[0, 0], [10, 0], [10, 10]], ...style };
const text: TextShape = { id: 't', z: 4, kind: 'text', x: 5, y: 5, text: 'hi\nthere', fontSize: 20, ...style };

describe('distanceToSegment', () => {
  it('measures perpendicular distance inside the segment', () => {
    expect(distanceToSegment({ x: 5, y: 3 }, { x: 0, y: 0 }, { x: 10, y: 0 })).toBeCloseTo(3);
  });
  it('clamps to the nearest endpoint beyond the ends', () => {
    expect(distanceToSegment({ x: 13, y: 4 }, { x: 0, y: 0 }, { x: 10, y: 0 })).toBeCloseTo(5);
  });
  it('handles zero-length segments', () => {
    expect(distanceToSegment({ x: 3, y: 4 }, { x: 0, y: 0 }, { x: 0, y: 0 })).toBeCloseTo(5);
  });
});

describe('bounds', () => {
  it('normalizes rectangles dragged in any direction', () => {
    expect(normalizeRect({ x: 10, y: 20 }, { x: -5, y: 5 })).toEqual({ x: -5, y: 5, w: 15, h: 15 });
  });
  it('computes bounds for every shape kind', () => {
    expect(shapeBounds(rect())).toEqual({ x: 0, y: 0, w: 100, h: 50 });
    expect(shapeBounds(line)).toEqual({ x: 0, y: 0, w: 10, h: 90 });
    expect(shapeBounds(pen)).toEqual({ x: 0, y: 0, w: 10, h: 10 });
    const t = shapeBounds(text);
    expect(t.x).toBe(5);
    expect(t.h).toBeCloseTo(2 * 20 * 1.25); // two lines
    expect(t.w).toBeGreaterThan(0);
  });
  it('unions rectangles and returns null for none', () => {
    expect(unionRects([])).toBeNull();
    expect(unionRects([{ x: 0, y: 0, w: 1, h: 1 }, { x: 5, y: -2, w: 1, h: 1 }])).toEqual({ x: 0, y: -2, w: 6, h: 3 });
  });
});

describe('hitTest', () => {
  it('hits a rectangle only near its outline', () => {
    expect(hitTest(rect(), { x: 50, y: 1 }, 2)).toBe(true);
    expect(hitTest(rect(), { x: 101, y: 25 }, 2)).toBe(true);
    expect(hitTest(rect(), { x: 50, y: 25 }, 2)).toBe(false); // empty interior
    expect(hitTest(rect(), { x: 50, y: -10 }, 2)).toBe(false);
  });
  it('accounts for stroke width', () => {
    const thick = rect({ width: 20 });
    expect(hitTest(thick, { x: 50, y: -9 }, 0)).toBe(true);
    expect(hitTest(thick, { x: 50, y: -11 }, 0)).toBe(false);
  });
  it('hits an ellipse on its outline, not its centre', () => {
    const e = ellipse(); // centre (50, 25), rx 50, ry 25
    expect(hitTest(e, { x: 100, y: 25 }, 2)).toBe(true);
    expect(hitTest(e, { x: 50, y: 0 }, 2)).toBe(true);
    expect(hitTest(e, { x: 50 + 50 * Math.cos(1), y: 25 + 25 * Math.sin(1) }, 1)).toBe(true);
    expect(hitTest(e, { x: 50, y: 25 }, 2)).toBe(false);
    expect(hitTest(e, { x: 100, y: 0 }, 2)).toBe(false); // bounding-box corner is outside the ellipse
  });
  it('treats a flat ellipse as a segment', () => {
    expect(hitTest(ellipse({ h: 0 }), { x: 30, y: 1 }, 2)).toBe(true);
  });
  it('hits lines and freehand strokes along their path', () => {
    expect(hitTest(line, { x: 5, y: 45 }, 2)).toBe(true);
    expect(hitTest(line, { x: 30, y: 45 }, 2)).toBe(false);
    expect(hitTest(pen, { x: 11, y: 5 }, 1)).toBe(true);
    expect(hitTest(pen, { x: 3, y: 7 }, 1)).toBe(false);
  });
  it('hits text anywhere in its box', () => {
    expect(hitTest(text, { x: 10, y: 30 }, 0)).toBe(true);
    expect(hitTest(text, { x: 0, y: 0 }, 0)).toBe(false);
  });
});

describe('shapeAt / shapesInRect', () => {
  const shapes: Shape[] = [rect({ id: 'below', z: 1 }), rect({ id: 'above', z: 2 })];
  it('returns the topmost hit', () => {
    expect(shapeAt(shapes, { x: 0, y: 25 }, 2)?.id).toBe('above');
    expect(shapeAt(shapes, { x: 500, y: 500 }, 2)).toBeUndefined();
  });
  it('selects shapes whose bounds touch the marquee', () => {
    const all: Shape[] = [rect(), pen, { ...pen, id: 'far', points: [[500, 500]] }];
    expect(shapesInRect(all, { x: 8, y: 8, w: 4, h: 4 }).map((s) => s.id)).toEqual(['r', 'p']);
  });
});

describe('translateShape', () => {
  it('moves every kind without mutating the original', () => {
    expect(translateShape(rect(), 5, -5)).toMatchObject({ x: 5, y: -5, w: 100, h: 50 });
    expect(translateShape(line, 1, 1)).toMatchObject({ x1: 11, y1: 91, x2: 1, y2: 1 });
    expect(translateShape(pen, 2, 3).points).toEqual([[2, 3], [12, 3], [12, 13]]);
    expect(pen.points[0]).toEqual([0, 0]);
  });
});

describe('arrowHead', () => {
  it('places both barbs behind the tip, symmetric around the shaft', () => {
    const [a, b] = arrowHead(0, 0, 100, 0, 2);
    expect(a.x).toBeLessThan(100);
    expect(b.x).toBeCloseTo(a.x);
    expect(a.y).toBeCloseTo(-b.y);
  });
});
