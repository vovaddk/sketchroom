import { Database } from '@hocuspocus/extension-database';
import { Server } from '@hocuspocus/server';
import { isValidRoomId } from './room-id.ts';
import { createStaticHandler } from './static.ts';
import { openStore } from './storage.ts';

/** Largest single WebSocket message accepted from a client. */
export const MAX_MESSAGE_BYTES = 2 * 1024 * 1024;
/** Largest room snapshot written to disk; bigger rooms stay in memory only and are logged. */
export const MAX_ROOM_BYTES = 10 * 1024 * 1024;

export interface AppOptions {
  port: number;
  host?: string;
  /** SQLite file path, or ':memory:'. */
  databaseFile: string;
  /** Built client to serve; when absent or not built, only the WebSocket endpoint runs. */
  staticDir?: string;
  quiet?: boolean;
}

/** Collaboration server: Yjs sync + awareness over WebSocket, rooms persisted to SQLite. */
export function createApp(options: AppOptions): Server {
  const store = openStore(options.databaseFile);
  const serveStatic = options.staticDir ? createStaticHandler(options.staticDir) : null;

  return new Server({
    port: options.port,
    address: options.host,
    quiet: options.quiet ?? false,
    stopOnSignals: false,
    // Passed to the underlying `ws` server: oversized frames close the connection.
    websocketOptions: { maxPayload: MAX_MESSAGE_BYTES },
    // Persist at most every 2s while a room is busy, and at least every 10s.
    debounce: 2000,
    maxDebounce: 10000,
    extensions: [
      new Database({
        fetch: ({ documentName }) => Promise.resolve(store.fetch(documentName)),
        store: ({ documentName, state }) => {
          if (state.byteLength > MAX_ROOM_BYTES) {
            console.warn(`Not persisting room ${documentName}: ${state.byteLength} bytes exceeds ${MAX_ROOM_BYTES}`);
          } else {
            store.store(documentName, state);
          }
          return Promise.resolve();
        },
      }),
    ],
    onConnect({ documentName }) {
      // Room names come straight from clients: refuse anything that is not a board id.
      return isValidRoomId(documentName) ? Promise.resolve() : Promise.reject(new Error(`Invalid room id: ${documentName}`));
    },
    onRequest({ request, response }) {
      if (!serveStatic) return Promise.resolve(); // fall through to the default Hocuspocus response
      serveStatic(request, response);
      // Hocuspocus convention: rejecting with an empty value stops the default handler.
      // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors
      return Promise.reject(null);
    },
    onDestroy() {
      store.close();
      return Promise.resolve();
    },
  });
}
