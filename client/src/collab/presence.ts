import type { Point, Shape } from '../model/types';
import { isShape } from '../model/validate';
import { isUser, type User } from './identity';

/** Ephemeral per-client state shared through Yjs awareness (never persisted). */
export interface Presence {
  user: User;
  /** Pointer position in world coordinates, null when outside the board. */
  cursor: Point | null;
  /** Shape being drawn right now; becomes a document shape on pointer-up. */
  draft: Shape | null;
}

const isPoint = (value: unknown): value is Point =>
  typeof value === 'object' &&
  value !== null &&
  Number.isFinite((value as Point).x) &&
  Number.isFinite((value as Point).y);

/**
 * Awareness states come straight from other clients. A peer without a valid
 * user is ignored entirely; a malformed cursor or draft is dropped, keeping the rest.
 */
export function parsePresence(state: unknown): Presence | null {
  if (typeof state !== 'object' || state === null) return null;
  const { user, cursor, draft } = state as Record<string, unknown>;
  if (!isUser(user)) return null;
  return {
    user: { name: user.name, color: user.color },
    cursor: isPoint(cursor) ? { x: cursor.x, y: cursor.y } : null,
    draft: isShape(draft) ? draft : null,
  };
}
