import type { Shape } from './types';

/*
 * Runtime guards for data that arrives from peers. Any client can write raw
 * Yjs updates, and the server persists them, so the UI must never trust the
 * shape map or awareness states to match our TypeScript types.
 */

export const MAX_TEXT_LENGTH = 10_000;
export const MAX_PEN_POINTS = 10_000;
const MAX_ID_LENGTH = 64;
const MAX_COLOR_LENGTH = 32;

type Fields = Record<string, unknown>;

const isObject = (value: unknown): value is Fields => typeof value === 'object' && value !== null;
const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
const allFinite = (o: Fields, keys: readonly string[]) => keys.every((k) => finite(o[k]));
const nonNegative = (o: Fields, keys: readonly string[]) => keys.every((k) => (o[k] as number) >= 0);

/** CSS colour we are willing to put into style attributes: hex only. */
export const isSafeColor = (value: unknown): value is string =>
  typeof value === 'string' && value.length <= MAX_COLOR_LENGTH && /^#[0-9a-f]{3,8}$/i.test(value);

const isPoint = (p: unknown): p is [number, number] => Array.isArray(p) && p.length === 2 && finite(p[0]) && finite(p[1]);

export function isShape(value: unknown): value is Shape {
  if (!isObject(value)) return false;
  const v = value;
  if (typeof v.id !== 'string' || v.id.length === 0 || v.id.length > MAX_ID_LENGTH) return false;
  if (!allFinite(v, ['z', 'width']) || (v.width as number) <= 0 || !isSafeColor(v.color)) return false;
  switch (v.kind) {
    case 'pen':
      return (
        Array.isArray(v.points) && v.points.length > 0 && v.points.length <= MAX_PEN_POINTS && v.points.every(isPoint)
      );
    case 'rect':
    case 'ellipse':
      return allFinite(v, ['x', 'y', 'w', 'h']) && nonNegative(v, ['w', 'h']);
    case 'line':
    case 'arrow':
      return allFinite(v, ['x1', 'y1', 'x2', 'y2']);
    case 'text':
      return (
        allFinite(v, ['x', 'y', 'fontSize']) &&
        (v.fontSize as number) > 0 &&
        typeof v.text === 'string' &&
        v.text.length <= MAX_TEXT_LENGTH
      );
    default:
      return false;
  }
}
