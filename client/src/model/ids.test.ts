import { describe, expect, it } from 'vitest';
import { randomId, ROOM_ID_PATTERN, roomIdFromPath } from './ids';

describe('room ids', () => {
  it('generates ids the server accepts', () => {
    for (let i = 0; i < 200; i++) expect(randomId()).toMatch(ROOM_ID_PATTERN);
  });

  it('parses board routes and rejects anything else', () => {
    expect(roomIdFromPath('/r/k3m9xq2vbn')).toBe('k3m9xq2vbn');
    expect(roomIdFromPath('/r/k3m9xq2vbn/')).toBe('k3m9xq2vbn');
    expect(roomIdFromPath('/')).toBeNull();
    expect(roomIdFromPath('/r/')).toBeNull();
    expect(roomIdFromPath('/r/UPPER')).toBeNull();
    expect(roomIdFromPath('/r/a/b')).toBeNull();
    expect(roomIdFromPath('/r/%2e%2e')).toBeNull();
  });
});
