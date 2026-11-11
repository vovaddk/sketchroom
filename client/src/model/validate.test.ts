import { describe, expect, it } from 'vitest';
import type { Shape } from './types';
import { isShape, MAX_PEN_POINTS, MAX_TEXT_LENGTH } from './validate';

const base = { id: 'abc', z: 1, color: '#1c2433', width: 4 };
const valid: Shape[] = [
  { ...base, kind: 'pen', points: [[0, 0], [5, 5]] },
  { ...base, kind: 'rect', x: 0, y: 0, w: 10, h: 10 },
  { ...base, kind: 'ellipse', x: -5, y: 2, w: 0, h: 3 },
  { ...base, kind: 'line', x1: 0, y1: 0, x2: 1, y2: 1 },
  { ...base, kind: 'arrow', x1: 0, y1: 0, x2: -1, y2: 9 },
  { ...base, kind: 'text', x: 0, y: 0, text: 'hi', fontSize: 28 },
];

describe('isShape', () => {
  it.each(valid.map((s) => [s.kind, s] as const))('accepts a valid %s', (_, shape) => {
    expect(isShape(shape)).toBe(true);
  });

  it.each([
    ['null', null],
    ['a string', 'rect'],
    ['an array', []],
    ['a pen without points', { kind: 'pen', id: 'x', z: 0, color: '#000', width: 2 }],
    ['an unknown kind', { ...base, kind: 'bogus' }],
    ['a missing id', { ...valid[1], id: undefined }],
    ['an empty id', { ...valid[1], id: '' }],
    ['a NaN coordinate', { ...valid[1], x: NaN }],
    ['an infinite size', { ...valid[1], w: Infinity }],
    ['a negative size', { ...valid[1], h: -1 }],
    ['a string coordinate', { ...valid[3], x2: '5' }],
    ['a zero stroke width', { ...valid[1], width: 0 }],
    ['an injected colour', { ...valid[1], color: 'red;background:url(x)' }],
    ['a non-string colour', { ...valid[1], color: 7 }],
    ['an empty pen', { ...valid[0], points: [] }],
    ['a malformed pen point', { ...valid[0], points: [[0, 0], [1]] }],
    ['a non-numeric pen point', { ...valid[0], points: [[0, 'a']] }],
    ['too many pen points', { ...valid[0], points: Array.from({ length: MAX_PEN_POINTS + 1 }, () => [0, 0]) }],
    ['non-string text', { ...valid[5], text: 42 }],
    ['oversized text', { ...valid[5], text: 'x'.repeat(MAX_TEXT_LENGTH + 1) }],
    ['a zero font size', { ...valid[5], fontSize: 0 }],
  ])('rejects %s', (_, value) => {
    expect(isShape(value)).toBe(false);
  });
});
