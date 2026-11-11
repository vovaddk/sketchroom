import { worldToScreen, type Camera } from '../model/camera';
import type { Peer } from '../collab/hooks';
import { readableInk } from './color';

/** Collaborators' pointers, drawn in screen space so they stay the same size at any zoom. */
export function Cursors({ peers, camera }: { peers: readonly Peer[]; camera: Camera }) {
  return (
    <div className="cursors" aria-hidden="true">
      {peers.map((peer) => {
        if (!peer.cursor) return null;
        const { x, y } = worldToScreen(peer.cursor, camera);
        return (
          <div key={peer.clientId} className="cursor" style={{ transform: `translate(${x}px, ${y}px)`, color: peer.user.color }}>
            <svg width="18" height="20" viewBox="0 0 18 20">
              <path d="M1.5 1.5 16 9.2l-6.4 1.6L6.4 18z" fill="currentColor" stroke="#fff" strokeWidth="1.5" strokeLinejoin="round" />
            </svg>
            <span className="cursor-name" style={{ background: peer.user.color, color: readableInk(peer.user.color) }}>
              {peer.user.name}
            </span>
          </div>
        );
      })}
    </div>
  );
}
