import { useEffect, useEffectEvent, useState } from 'react';
import { randomId, roomIdFromPath } from './model/ids';
import { Board } from './ui/Board';
import { BoardErrorBoundary } from './ui/BoardErrorBoundary';
import { Landing } from './ui/Landing';

/** Two routes: `/` (landing) and `/r/<id>` (a board). History API, no router dependency. */
export function App() {
  const [path, setPath] = useState(location.pathname);
  const roomId = roomIdFromPath(path);

  useEffect(() => {
    const onPop = () => setPath(location.pathname);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const newBoard = () => {
    const next = `/r/${randomId()}`;
    history.pushState(null, '', next);
    setPath(next);
  };

  const onKeyDown = useEffectEvent((e: KeyboardEvent) => {
    if (!roomId && e.key.toLowerCase() === 'n' && !e.ctrlKey && !e.metaKey && !e.altKey) newBoard();
  });
  useEffect(() => {
    const handler = (e: KeyboardEvent) => onKeyDown(e);
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  useEffect(() => {
    document.title = roomId ? `${roomId} · sketchroom` : 'sketchroom';
  }, [roomId]);

  return roomId ? (
    <BoardErrorBoundary key={roomId}>
      <Board roomId={roomId} />
    </BoardErrorBoundary>
  ) : (
    <Landing onNewBoard={newBoard} />
  );
}
