import { fileURLToPath } from 'node:url';
import { createApp } from './app.ts';

const port = Number(process.env.PORT ?? 1234);
const databaseFile = process.env.DATABASE_FILE ?? fileURLToPath(new URL('../data/sketchroom.sqlite', import.meta.url));
const staticDir = process.env.STATIC_DIR ?? fileURLToPath(new URL('../../client/dist', import.meta.url));

const server = createApp({ port, host: process.env.HOST, databaseFile, staticDir });
await server.listen();

const shutdown = async () => {
  // destroy() flushes pending debounced writes, then closes the database.
  await server.destroy();
  process.exit(0);
};
process.once('SIGINT', () => void shutdown());
process.once('SIGTERM', () => void shutdown());
