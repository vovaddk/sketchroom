import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { createUndoManager, deleteShapes, getShapeMap, listShapes, nextZ, putShapes } from './doc';
import { translateShape } from './geometry';
import type { BoxShape, Shape } from './types';

const box = (id: string, z: number, x = 0): BoxShape => ({ id, z, kind: 'rect', x, y: 0, w: 10, h: 10, color: '#000', width: 2 });

/** Wire two docs together like a server relay would, delivering updates synchronously. */
function connect(a: Y.Doc, b: Y.Doc): () => void {
  const toB = (update: Uint8Array, origin: unknown) => {
    if (origin !== 'remote') Y.applyUpdate(b, update, 'remote');
  };
  const toA = (update: Uint8Array, origin: unknown) => {
    if (origin !== 'remote') Y.applyUpdate(a, update, 'remote');
  };
  // Catch up on anything written while apart, then stream.
  Y.applyUpdate(b, Y.encodeStateAsUpdate(a, Y.encodeStateVector(b)), 'remote');
  Y.applyUpdate(a, Y.encodeStateAsUpdate(b, Y.encodeStateVector(a)), 'remote');
  a.on('update', toB);
  b.on('update', toA);
  return () => {
    a.off('update', toB);
    b.off('update', toA);
  };
}

const ids = (doc: Y.Doc) => listShapes(getShapeMap(doc)).map((s) => s.id);
const snapshot = (doc: Y.Doc): Shape[] => listShapes(getShapeMap(doc));

describe('document operations', () => {
  it('lists shapes in paint order with a stable id tiebreak', () => {
    const doc = new Y.Doc();
    putShapes(doc, [box('c', 2), box('b', 1), box('a', 2)]);
    expect(ids(doc)).toEqual(['b', 'a', 'c']);
    expect(nextZ(getShapeMap(doc))).toBe(3);
  });

  it('replaces shapes by id and deletes them', () => {
    const doc = new Y.Doc();
    putShapes(doc, [box('a', 1), box('b', 2)]);
    putShapes(doc, [translateShape(box('a', 1), 50, 0)]);
    expect(getShapeMap(doc).get('a')).toMatchObject({ x: 50 });
    deleteShapes(doc, ['b', 'missing']);
    expect(ids(doc)).toEqual(['a']);
  });

  it('skips malformed records written by a raw Yjs client', () => {
    const doc = new Y.Doc();
    putShapes(doc, [box('good', 1)]);
    const raw = getShapeMap(doc);
    raw.set('no-points', { kind: 'pen', id: 'no-points', z: 0 });
    raw.set('bogus', { kind: 'bogus', id: 'bogus', z: 99 });
    raw.set('junk', 'not even an object');
    expect(ids(doc)).toEqual(['good']);
    expect(nextZ(raw)).toBe(2); // the bogus z: 99 is ignored too
  });

  it('starts z at 1 on an empty board', () => {
    expect(nextZ(getShapeMap(new Y.Doc()))).toBe(1);
  });
});

describe('per-user undo', () => {
  it('undoes and redoes whole local operations', () => {
    const doc = new Y.Doc();
    const undo = createUndoManager(doc);
    putShapes(doc, [box('a', 1), box('b', 2)]); // one gesture adding two shapes
    putShapes(doc, [box('c', 3)]);
    undo.undo();
    expect(ids(doc)).toEqual(['a', 'b']);
    undo.undo();
    expect(ids(doc)).toEqual([]);
    undo.redo();
    expect(ids(doc)).toEqual(['a', 'b']);
  });

  it('restores a moved shape to its previous position', () => {
    const doc = new Y.Doc();
    const undo = createUndoManager(doc);
    putShapes(doc, [box('a', 1, 0)]);
    putShapes(doc, [box('a', 1, 99)]);
    undo.undo();
    expect(getShapeMap(doc).get('a')).toMatchObject({ x: 0 });
  });

  it("never reverts a collaborator's edits", () => {
    const alice = new Y.Doc();
    const bob = new Y.Doc();
    connect(alice, bob);
    const aliceUndo = createUndoManager(alice);
    putShapes(alice, [box('alice-1', 1)]);
    putShapes(bob, [box('bob-1', 2)]);
    expect(ids(alice)).toEqual(['alice-1', 'bob-1']);

    aliceUndo.undo();
    expect(ids(alice)).toEqual(['bob-1']);
    expect(ids(bob)).toEqual(['bob-1']);
    expect(aliceUndo.canUndo()).toBe(false); // Bob's insert was never on Alice's stack
  });
});

describe('convergence', () => {
  it('two replicas edited concurrently while offline converge to the same board', () => {
    const alice = new Y.Doc();
    const bob = new Y.Doc();
    const disconnect = connect(alice, bob);
    putShapes(alice, [box('shared', 1, 0), box('doomed', 2)]);
    disconnect();

    // Offline: both edit the same shape, each adds its own, and one deletes a shared shape.
    putShapes(alice, [box('shared', 1, 10), box('from-alice', 3)]);
    putShapes(bob, [box('shared', 1, 20), box('from-bob', 3)]);
    deleteShapes(bob, ['doomed']);
    expect(snapshot(alice)).not.toEqual(snapshot(bob));

    connect(alice, bob);
    expect(snapshot(alice)).toEqual(snapshot(bob));
    // Independent inserts both survive; the delete wins; the conflicting move resolves to one value.
    expect(ids(alice)).toEqual(['shared', 'from-alice', 'from-bob']);
    expect([10, 20]).toContain((getShapeMap(alice).get('shared') as BoxShape).x);
  });

  it('converges regardless of update delivery order', () => {
    const source = new Y.Doc();
    const updates: Uint8Array[] = [];
    source.on('update', (u: Uint8Array) => updates.push(u));
    putShapes(source, [box('a', 1)]);
    putShapes(source, [box('b', 2)]);
    putShapes(source, [box('a', 1, 40)]);
    deleteShapes(source, ['b']);

    const forward = new Y.Doc();
    const reversed = new Y.Doc();
    for (const u of updates) Y.applyUpdate(forward, u);
    for (const u of [...updates].reverse()) Y.applyUpdate(reversed, u);
    expect(snapshot(forward)).toEqual(snapshot(source));
    expect(snapshot(reversed)).toEqual(snapshot(source));
  });
});
