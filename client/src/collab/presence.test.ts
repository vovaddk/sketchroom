import { describe, expect, it } from 'vitest';
import { parsePresence } from './presence';

const user = { name: 'Brisk Otter', color: '#ff48b0' };
const draft = { id: 'd', z: 1, kind: 'line', x1: 0, y1: 0, x2: 5, y2: 5, color: '#000000', width: 2 };

describe('parsePresence', () => {
  it('accepts a well-formed peer state', () => {
    expect(parsePresence({ user, cursor: { x: 1, y: 2 }, draft })).toEqual({ user, cursor: { x: 1, y: 2 }, draft });
  });

  it.each([
    ['a string state', 'hello'],
    ['a null state', null],
    ['a number state', 3],
    ['a state without user', { cursor: { x: 0, y: 0 } }],
    ['a null user', { user: null, cursor: null, draft: null }],
    ['a string user', { user: 'mallory' }],
    ['a user without a name', { user: { color: '#fff' } }],
    ['a blank name', { user: { name: '   ', color: '#fff' } }],
    ['an overlong name', { user: { name: 'x'.repeat(41), color: '#fff' } }],
    ['an unsafe colour', { user: { name: 'Eve', color: 'url(javascript:alert(1))' } }],
  ])('ignores %s', (_, state) => {
    expect(parsePresence(state)).toBeNull();
  });

  it('keeps the peer but drops a malformed cursor or draft', () => {
    const parsed = parsePresence({ user, cursor: { x: NaN, y: 1 }, draft: { kind: 'pen', id: 'x', z: 0 } });
    expect(parsed).toEqual({ user, cursor: null, draft: null });
  });

  it('copies only known fields', () => {
    const parsed = parsePresence({ user: { ...user, extra: 1 }, cursor: { x: 1, y: 1, extra: 2 }, draft: null, junk: true });
    expect(parsed).toEqual({ user, cursor: { x: 1, y: 1 }, draft: null });
  });
});
