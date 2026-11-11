export interface Point {
  x: number;
  y: number;
}

/** Axis-aligned rectangle; `w` and `h` are always >= 0. */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface ShapeStyle {
  color: string;
  width: number;
}

interface ShapeBase extends ShapeStyle {
  id: string;
  /** Paint order: higher is drawn on top. */
  z: number;
}

export interface PenShape extends ShapeBase {
  kind: 'pen';
  /** Centerline samples in world coordinates. */
  points: [number, number][];
}

export interface BoxShape extends ShapeBase {
  kind: 'rect' | 'ellipse';
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface LineShape extends ShapeBase {
  kind: 'line' | 'arrow';
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface TextShape extends ShapeBase {
  kind: 'text';
  /** Top-left corner of the first line. */
  x: number;
  y: number;
  text: string;
  fontSize: number;
}

export type Shape = PenShape | BoxShape | LineShape | TextShape;
export type ShapeKind = Shape['kind'];
