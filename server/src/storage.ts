import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

/** Durable store of one Yjs state snapshot per room. */
export interface DocumentStore {
  fetch(name: string): Uint8Array | null;
  store(name: string, state: Uint8Array): void;
  close(): void;
}

/**
 * SQLite-backed store using Node's built-in `node:sqlite` (no native addon to compile).
 * Each row holds the full merged state (`Y.encodeStateAsUpdate`), which Hocuspocus
 * hands over on its debounced store hook, so a restart loads a room in one read.
 */
export function openStore(file: string): DocumentStore {
  if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS documents (
      name TEXT PRIMARY KEY,
      state BLOB NOT NULL,
      updated_at INTEGER NOT NULL
    );
  `);
  const select = db.prepare('SELECT state FROM documents WHERE name = ?');
  const upsert = db.prepare(`
    INSERT INTO documents (name, state, updated_at) VALUES (?, ?, ?)
    ON CONFLICT(name) DO UPDATE SET state = excluded.state, updated_at = excluded.updated_at
  `);
  return {
    fetch(name) {
      const row = select.get(name) as { state: Uint8Array } | undefined;
      return row ? new Uint8Array(row.state) : null;
    },
    store(name, state) {
      upsert.run(name, state, Date.now());
    },
    close() {
      db.close();
    },
  };
}
