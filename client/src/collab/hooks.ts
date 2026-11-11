import { useMemo, useSyncExternalStore } from 'react';
import type { HocuspocusProvider } from '@hocuspocus/provider';
import type { Awareness } from 'y-protocols/awareness';
import type * as Y from 'yjs';
import { getShapeMap, listShapes } from '../model/doc';
import type { Shape } from '../model/types';
import { loadUser } from './identity';
import { parsePresence, type Presence } from './presence';
import { joinRoom, type Room } from './room';

/*
 * Each hook adapts a Yjs / Hocuspocus event source to useSyncExternalStore.
 * Stores are built by plain factories outside React so their cached snapshot
 * is ordinary mutable state, not render state.
 */

interface Store<T> {
  subscribe: (notify: () => void) => () => void;
  get: () => T;
}

/** Re-reads a snapshot on every event; `read` must return a stable value between events. */
function snapshotStore<T>(read: () => T, listen: (onChange: () => void) => () => void): Store<T> {
  let snapshot = read();
  return {
    subscribe: (notify) => {
      snapshot = read();
      return listen(() => {
        snapshot = read();
        notify();
      });
    },
    get: () => snapshot,
  };
}

function useStore<T, D>(create: (dep: D) => Store<T>, dep: D): T {
  const store = useMemo(() => create(dep), [create, dep]);
  return useSyncExternalStore(store.subscribe, store.get);
}

const shapesStore = (doc: Y.Doc) => {
  const map = getShapeMap(doc);
  return snapshotStore(
    () => listShapes(map),
    (onChange) => {
      map.observe(onChange);
      return () => map.unobserve(onChange);
    },
  );
};

export const useShapes = (doc: Y.Doc): Shape[] => useStore(shapesStore, doc);

export interface Peer extends Presence {
  clientId: number;
}

const peersStore = (awareness: Awareness) =>
  snapshotStore(
    () => {
      const peers: Peer[] = [];
      awareness.getStates().forEach((state, clientId) => {
        if (clientId === awareness.clientID) return;
        const presence = parsePresence(state);
        if (presence) peers.push({ ...presence, clientId });
      });
      return peers;
    },
    (onChange) => {
      awareness.on('change', onChange);
      return () => {
        awareness.off('change', onChange);
      };
    },
  );

export const usePeers = (awareness: Awareness): Peer[] => useStore(peersStore, awareness);

export type ConnectionStatus = 'connecting' | 'connected' | 'disconnected';

const statusStore = (provider: HocuspocusProvider) =>
  snapshotStore(
    () => provider.configuration.websocketProvider.status as ConnectionStatus,
    (onChange) => {
      provider.on('status', onChange);
      return () => provider.off('status', onChange);
    },
  );

export const useConnectionStatus = (provider: HocuspocusProvider): ConnectionStatus => useStore(statusStore, provider);

const undoStore = (undoManager: Y.UndoManager) => {
  let last = { canUndo: false, canRedo: false };
  const events = ['stack-item-added', 'stack-item-popped', 'stack-cleared'] as const;
  return snapshotStore(
    () => {
      const canUndo = undoManager.canUndo();
      const canRedo = undoManager.canRedo();
      if (canUndo !== last.canUndo || canRedo !== last.canRedo) last = { canUndo, canRedo };
      return last;
    },
    (onChange) => {
      for (const event of events) undoManager.on(event, onChange);
      return () => {
        for (const event of events) undoManager.off(event, onChange);
      };
    },
  );
};

export const useUndoState = (undoManager: Y.UndoManager): { canUndo: boolean; canRedo: boolean } =>
  useStore(undoStore, undoManager);

/**
 * The subscription owns the connection: StrictMode's mount/unmount/mount
 * cycle opens, closes and reopens it cleanly, and unmount always disconnects.
 */
const roomStore = (roomId: string): Store<Room | null> => {
  let room: Room | null = null;
  return {
    subscribe: (notify) => {
      room = joinRoom(roomId, loadUser());
      notify();
      return () => {
        room?.destroy();
        room = null;
      };
    },
    get: () => room,
  };
};

export const useRoom = (roomId: string): Room | null => useStore(roomStore, roomId);
