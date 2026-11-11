import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { HocuspocusProvider } from '@hocuspocus/provider';
import { afterEach, describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { createApp, MAX_MESSAGE_BYTES } from './app.ts';

const cleanup: (() => Promise<void> | void)[] = [];
afterEach(async () => {
  for (const fn of cleanup.splice(0).reverse()) await fn();
});

async function start(databaseFile: string, staticDir?: string) {
  const server = createApp({ port: 0, host: '127.0.0.1', databaseFile, staticDir, quiet: true });
  await server.listen();
  cleanup.push(() => server.destroy());
  return { server, url: `ws://127.0.0.1:${server.address.port}/collab`, http: `http://127.0.0.1:${server.address.port}` };
}

/** Connects a provider and resolves once the initial sync with the server is done. */
function connectClient(url: string, name: string) {
  const doc = new Y.Doc();
  return new Promise<{ doc: Y.Doc; provider: HocuspocusProvider }>((resolve, reject) => {
    const provider = new HocuspocusProvider({
      url,
      name,
      document: doc,
      onSynced: () => resolve({ doc, provider }),
      onAuthenticationFailed: ({ reason }) => reject(new Error(reason)),
      onClose: ({ event }) => {
        if (event.code >= 4000) reject(new Error(`closed ${event.code}`));
      },
    });
    cleanup.push(() => provider.destroy());
  });
}

const until = async (check: () => boolean, timeout = 3000) => {
  const deadline = Date.now() + timeout;
  while (!check()) {
    if (Date.now() > deadline) throw new Error('Timed out');
    await new Promise((r) => setTimeout(r, 20));
  }
};

function tempDir() {
  const dir = mkdtempSync(join(tmpdir(), 'sketchroom-app-'));
  cleanup.push(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

describe('collaboration server', () => {
  it('relays edits between clients in the same room only', async () => {
    const { url } = await start(':memory:');
    const a = await connectClient(url, 'room-one');
    const b = await connectClient(url, 'room-one');
    const other = await connectClient(url, 'room-two');

    a.doc.getMap('shapes').set('s1', { id: 's1' });
    await until(() => b.doc.getMap('shapes').has('s1'));
    expect(other.doc.getMap('shapes').size).toBe(0);
  });

  it('persists a room across a full server restart', async () => {
    const db = join(tempDir(), 'rooms.sqlite');
    const first = await start(db);
    const writer = await connectClient(first.url, 'persist-me');
    writer.doc.getMap('shapes').set('kept', { id: 'kept', kind: 'rect' });
    await until(() => !writer.provider.hasUnsyncedChanges);
    writer.provider.destroy();
    await first.server.destroy(); // flushes the debounced store

    const second = await start(db);
    const reader = await connectClient(second.url, 'persist-me');
    expect(reader.doc.getMap('shapes').get('kept')).toEqual({ id: 'kept', kind: 'rect' });
  });

  it('drops messages above the payload limit instead of relaying them', async () => {
    const { url } = await start(':memory:');
    const sender = await connectClient(url, 'big-room');
    const receiver = await connectClient(url, 'big-room');
    sender.doc.getMap('shapes').set('huge', 'x'.repeat(MAX_MESSAGE_BYTES + 1024));
    sender.doc.getMap('shapes').set('small', 1);
    await new Promise((r) => setTimeout(r, 1000));
    expect(receiver.doc.getMap('shapes').has('huge')).toBe(false);
  });

  it('rejects room names that are not board ids', async () => {
    const { url } = await start(':memory:');
    const attempt = connectClient(url, '../../etc');
    const outcome = await Promise.race([
      attempt.then(() => 'synced', () => 'rejected'),
      new Promise((r) => setTimeout(() => r('timeout'), 1500)),
    ]);
    expect(outcome).toBe('rejected');
  });

  it('serves the built client with an SPA fallback and no path traversal', async () => {
    const dist = tempDir();
    mkdirSync(join(dist, 'assets'));
    writeFileSync(join(dist, 'index.html'), '<!doctype html><title>shell</title>');
    writeFileSync(join(dist, 'assets', 'app-abc.js'), 'console.log(1)');
    const { http } = await start(':memory:', dist);

    const asset = await fetch(`${http}/assets/app-abc.js`);
    expect(asset.headers.get('content-type')).toContain('text/javascript');
    expect(asset.headers.get('cache-control')).toContain('immutable');

    const deepLink = await fetch(`${http}/r/abcd1234`);
    expect(await deepLink.text()).toContain('<title>shell</title>');

    const traversal = await fetch(`${http}/..%2f..%2fpackage.json`);
    expect(await traversal.text()).toContain('<title>shell</title>');
  });
});
