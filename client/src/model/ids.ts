const ALPHABET = 'abcdefghijkmnpqrstuvwxyz23456789'; // no look-alikes (l/1, o/0)

/** URL-safe random id from the platform CSPRNG. */
export function randomId(length = 10): string {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  let id = '';
  for (const b of bytes) id += ALPHABET[b % ALPHABET.length];
  return id;
}

// Keep in sync with server/src/room-id.ts: the server rejects anything else.
export const ROOM_ID_PATTERN = /^[a-z0-9-]{4,64}$/;

/** Room id from a `/r/<id>` path, or null. */
export function roomIdFromPath(pathname: string): string | null {
  const match = /^\/r\/([^/]+)\/?$/.exec(pathname);
  return match && ROOM_ID_PATTERN.test(match[1]) ? match[1] : null;
}
