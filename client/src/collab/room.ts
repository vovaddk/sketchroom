import { HocuspocusProvider } from '@hocuspocus/provider';
import { Awareness } from 'y-protocols/awareness';
import * as Y from 'yjs';
import { createUndoManager } from '../model/doc';
import type { User } from './identity';
import type { Presence } from './presence';

export interface Room {
  id: string;
  doc: Y.Doc;
  awareness: Awareness;
  provider: HocuspocusProvider;
  undoManager: Y.UndoManager;
  /** Merge a presence patch; coalesced to at most one awareness update per frame. */
  setPresence: (patch: Partial<Presence>) => void;
  destroy: () => void;
}

/** Same-origin WebSocket endpoint; Vite proxies it to the server in development. */
function collabUrl(): string {
  const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${location.host}/collab`;
}

export function joinRoom(id: string, user: User): Room {
  const doc = new Y.Doc();
  const awareness = new Awareness(doc);
  const initial: Presence = { user, cursor: null, draft: null };
  awareness.setLocalState(initial);
  const provider = new HocuspocusProvider({ url: collabUrl(), name: id, document: doc, awareness });
  const undoManager = createUndoManager(doc);

  let pending: Partial<Presence> | null = null;
  let frame = 0;
  const flush = () => {
    const current = awareness.getLocalState() as Presence | null;
    if (current && pending) awareness.setLocalState({ ...current, ...pending });
    pending = null;
    frame = 0;
  };

  return {
    id,
    doc,
    awareness,
    provider,
    undoManager,
    setPresence: (patch) => {
      pending = { ...pending, ...patch };
      frame ||= requestAnimationFrame(flush);
    },
    destroy: () => {
      cancelAnimationFrame(frame);
      undoManager.destroy();
      provider.destroy();
      doc.destroy();
    },
  };
}
