import * as Y from 'yjs';
import type { Shape } from './types';
import { isShape } from './validate';

/**
 * The board document: one Y.Map from shape id to an immutable shape record.
 * Every edit replaces a whole record, so concurrent edits to *different*
 * shapes always merge, and concurrent edits to the *same* shape resolve
 * last-writer-wins (Yjs picks a deterministic winner on every peer).
 *
 * Values are typed `unknown` on purpose: any peer can write raw Yjs updates,
 * so records are only trusted after passing `isShape`.
 */
export type ShapeMap = Y.Map<unknown>;

/** Transaction origin for edits made by this client; only these are undoable. */
export const LOCAL_ORIGIN = 'sketchroom:local';

export const getShapeMap = (doc: Y.Doc): ShapeMap => doc.getMap<unknown>('shapes');

/** Valid shapes in paint order (z ascending, id as a stable tiebreak). Malformed records are skipped. */
export function listShapes(map: ShapeMap): Shape[] {
  return [...map.values()].filter(isShape).sort((a, b) => a.z - b.z || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

export function nextZ(map: ShapeMap): number {
  let max = 0;
  for (const shape of listShapes(map)) max = Math.max(max, shape.z);
  return max + 1;
}

/** Insert or replace shapes in one undoable transaction. */
export function putShapes(doc: Y.Doc, shapes: readonly Shape[]): void {
  if (shapes.length === 0) return;
  const map = getShapeMap(doc);
  doc.transact(() => {
    for (const shape of shapes) map.set(shape.id, shape);
  }, LOCAL_ORIGIN);
}

export function deleteShapes(doc: Y.Doc, ids: Iterable<string>): void {
  const map = getShapeMap(doc);
  doc.transact(() => {
    for (const id of ids) map.delete(id);
  }, LOCAL_ORIGIN);
}

/**
 * Per-user undo: only transactions tagged LOCAL_ORIGIN are tracked, so undo
 * never reverts a collaborator's work. captureTimeout 0 keeps each committed
 * gesture as its own undo step.
 */
export function createUndoManager(doc: Y.Doc): Y.UndoManager {
  return new Y.UndoManager(getShapeMap(doc), {
    trackedOrigins: new Set([LOCAL_ORIGIN]),
    captureTimeout: 0,
  });
}
