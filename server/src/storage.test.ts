import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { openStore } from './storage.ts';

const dirs: string[] = [];
const tempDb = () => {
  const dir = mkdtempSync(join(tmpdir(), 'sketchroom-store-'));
  dirs.push(dir);
  return join(dir, 'nested', 'rooms.sqlite');
};

afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe('openStore', () => {
  it('returns null for rooms that were never stored', () => {
    const store = openStore(':memory:');
    expect(store.fetch('nope')).toBeNull();
    store.close();
  });

  it('round-trips a Yjs state across reopening the database file', () => {
    const file = tempDb();
    const doc = new Y.Doc();
    doc.getMap('shapes').set('a', { id: 'a', kind: 'rect' });

    const first = openStore(file);
    first.store('room-1', Y.encodeStateAsUpdate(doc));
    first.close();

    const second = openStore(file);
    const state = second.fetch('room-1');
    second.close();
    expect(state).toBeInstanceOf(Uint8Array);

    const restored = new Y.Doc();
    Y.applyUpdate(restored, state ?? new Uint8Array());
    expect(restored.getMap('shapes').get('a')).toEqual({ id: 'a', kind: 'rect' });
  });

  it('overwrites a room on repeated stores and keeps rooms separate', () => {
    const store = openStore(':memory:');
    store.store('a', new Uint8Array([1]));
    store.store('a', new Uint8Array([2, 3]));
    store.store('b', new Uint8Array([9]));
    expect([...(store.fetch('a') ?? [])]).toEqual([2, 3]);
    expect([...(store.fetch('b') ?? [])]).toEqual([9]);
    store.close();
  });
});
