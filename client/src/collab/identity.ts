import { COLORS } from '../model/tools';
import { isSafeColor } from '../model/validate';

export interface User {
  name: string;
  color: string;
}

export const MAX_NAME_LENGTH = 40;
const STORAGE_KEY = 'sketchroom:user';
const ADJECTIVES = ['Brisk', 'Quiet', 'Lucky', 'Nimble', 'Sunny', 'Bold', 'Mellow', 'Swift', 'Curious', 'Gentle'];
const ANIMALS = ['Otter', 'Heron', 'Lynx', 'Puffin', 'Badger', 'Gecko', 'Marten', 'Ibis', 'Wombat', 'Koi'];
// Ink (index 0) is reserved for strokes; cursors use the brighter inks.
const CURSOR_COLORS = COLORS.slice(1).map((c) => c.value);

const pick = <T,>(items: readonly T[]): T => items[Math.floor(Math.random() * items.length)];

/** Validates identities from localStorage and from peers' awareness states. */
export function isUser(value: unknown): value is User {
  if (typeof value !== 'object' || value === null) return false;
  const { name, color } = value as Record<string, unknown>;
  return typeof name === 'string' && name.trim().length > 0 && name.length <= MAX_NAME_LENGTH && isSafeColor(color);
}

/** The local identity, created randomly on first visit and remembered per browser. */
export function loadUser(): User {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
    if (isUser(stored)) return stored;
  } catch {
    // Corrupt entry: fall through and replace it.
  }
  const user = { name: `${pick(ADJECTIVES)} ${pick(ANIMALS)}`, color: pick(CURSOR_COLORS) };
  saveUser(user);
  return user;
}

export function saveUser(user: User): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(user));
}
