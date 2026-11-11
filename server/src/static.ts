import { createReadStream, existsSync, statSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { extname, join, normalize, resolve, sep } from 'node:path';

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.json': 'application/json',
  '.ico': 'image/x-icon',
};

export type StaticHandler = (request: IncomingMessage, response: ServerResponse) => void;

/**
 * Serves the built client. Unknown paths fall back to index.html so `/r/<id>`
 * deep links work. Returns null when `root` holds no build (development).
 */
export function createStaticHandler(root: string): StaticHandler | null {
  const base = resolve(root);
  const index = join(base, 'index.html');
  if (!existsSync(index)) return null;

  return (request, response) => {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      response.writeHead(405, { Allow: 'GET, HEAD' }).end();
      return;
    }
    let pathname: string;
    try {
      pathname = decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname);
    } catch {
      response.writeHead(400).end();
      return;
    }
    const candidate = normalize(join(base, pathname));
    // Anything resolving outside the build directory gets the app shell, never a file.
    const isInside = candidate.startsWith(base + sep);
    const file = isInside && existsSync(candidate) && statSync(candidate).isFile() ? candidate : index;
    const hashed = file.startsWith(join(base, 'assets') + sep);
    response.writeHead(200, {
      'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream',
      'Cache-Control': hashed ? 'public, max-age=31536000, immutable' : 'no-cache',
      'X-Content-Type-Options': 'nosniff',
    });
    if (request.method === 'HEAD') {
      response.end();
      return;
    }
    // A file removed or unreadable mid-response must not crash the process.
    createReadStream(file)
      .on('error', () => response.destroy())
      .pipe(response);
  };
}
