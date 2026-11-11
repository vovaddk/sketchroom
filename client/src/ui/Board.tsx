import { useCallback, useEffect, useEffectEvent, useMemo, useState } from 'react';
import { saveUser, type User } from '../collab/identity';
import { useConnectionStatus, usePeers, useRoom, useShapes, useUndoState } from '../collab/hooks';
import type { Presence } from '../collab/presence';
import type { Room } from '../collab/room';
import { DEFAULT_CAMERA, zoomAt, type Camera } from '../model/camera';
import { deleteShapes, getShapeMap, nextZ, putShapes } from '../model/doc';
import { COLORS, fontSizeForWidth, toolForKey, WIDTHS, type Tool } from '../model/tools';
import type { Shape, ShapeStyle } from '../model/types';
import { Canvas } from './Canvas';
import { HelpDialog } from './HelpDialog';
import { StyleDock } from './StyleDock';
import { Toolbar } from './Toolbar';
import { TopBar } from './TopBar';
import { ViewControls } from './ViewControls';

export function Board({ roomId }: { roomId: string }) {
  const room = useRoom(roomId);
  return room ? <BoardView room={room} /> : null;
}

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));

function BoardView({ room }: { room: Room }) {
  const shapes = useShapes(room.doc);
  const peers = usePeers(room.awareness);
  const status = useConnectionStatus(room.provider);
  const { canUndo, canRedo } = useUndoState(room.undoManager);
  const [user, setUser] = useState<User>(() => (room.awareness.getLocalState() as Presence).user);
  const [tool, setTool] = useState<Tool>('pen');
  const [style, setStyle] = useState<ShapeStyle>({ color: COLORS[0].value, width: WIDTHS[1].value });
  const [camera, setCamera] = useState<Camera>(DEFAULT_CAMERA);
  const [rawSelection, setSelection] = useState<ReadonlySet<string>>(new Set());
  const [panMode, setPanMode] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // A collaborator may delete shapes we have selected; only keep ids that still exist.
  const selection = useMemo(
    () => new Set(shapes.filter((s) => rawSelection.has(s.id)).map((s) => s.id)),
    [shapes, rawSelection],
  );

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 2400);
    return () => clearTimeout(timer);
  }, [toast]);

  const onCamera = useCallback((update: (c: Camera) => Camera) => setCamera(update), []);
  const zoomBy = (factor: number) =>
    setCamera((c) => zoomAt(c, { x: window.innerWidth / 2, y: window.innerHeight / 2 }, factor));
  const resetZoom = () => setCamera((c) => zoomAt(c, { x: window.innerWidth / 2, y: window.innerHeight / 2 }, 1 / c.zoom));

  const put = (next: Shape[]) => putShapes(room.doc, next);
  const remove = (ids: Iterable<string>) => deleteShapes(room.doc, ids);
  const deleteSelected = () => {
    if (selection.size === 0) return;
    remove(selection);
    setSelection(new Set());
  };

  const chooseTool = (next: Tool) => {
    setTool(next);
    if (next !== 'select') setSelection(new Set());
  };

  /** Style changes also restyle the current selection, as one undo step. */
  const changeStyle = (patch: Partial<ShapeStyle>) => {
    const next = { ...style, ...patch };
    setStyle(next);
    const restyled = shapes
      .filter((s) => selection.has(s.id))
      .map((s): Shape => (s.kind === 'text' ? { ...s, ...next, fontSize: fontSizeForWidth(next.width) } : { ...s, ...next }));
    put(restyled);
  };

  const rename = (name: string) => {
    const next = { ...user, name };
    setUser(next);
    saveUser(next);
    room.setPresence({ user: next });
  };

  const share = async () => {
    try {
      await navigator.clipboard.writeText(location.href);
      setToast('Link copied. Anyone with it can draw on this board.');
    } catch {
      setToast('Copy blocked by the browser. Copy the address bar instead.');
    }
  };

  const exportBoard = async (format: 'png' | 'svg') => {
    const name = `sketchroom-${room.id}`;
    try {
      // Loaded on demand: the exporter pulls in react-dom/server.
      const { exportPng, exportSvg } = await import('./exportBoard');
      const done = format === 'svg' ? exportSvg(shapes, name) : await exportPng(shapes, name);
      if (!done) setToast('Nothing to export yet. Draw something first.');
    } catch (error) {
      setToast(`Export failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  };

  const onKeyDown = useEffectEvent((e: KeyboardEvent) => {
    if (isTyping(e.target) || helpOpen) return;
    const mod = e.ctrlKey || e.metaKey;
    const key = e.key.toLowerCase();
    if (e.key === ' ') {
      e.preventDefault();
      setPanMode(true);
    } else if (mod && key === 'z') {
      e.preventDefault();
      if (e.shiftKey) room.undoManager.redo();
      else room.undoManager.undo();
    } else if (mod && key === 'y') {
      e.preventDefault();
      room.undoManager.redo();
    } else if (mod && key === 'a') {
      e.preventDefault();
      setTool('select');
      setSelection(new Set(shapes.map((s) => s.id)));
    } else if (mod && (key === '=' || key === '+')) {
      e.preventDefault();
      zoomBy(1.25);
    } else if (mod && key === '-') {
      e.preventDefault();
      zoomBy(0.8);
    } else if (mod && key === '0') {
      e.preventDefault();
      resetZoom();
    } else if (mod || e.altKey) {
      return; // leave other browser shortcuts alone
    } else if (key === 'delete' || key === 'backspace') {
      e.preventDefault();
      deleteSelected();
    } else if (key === 'escape') {
      setSelection(new Set());
    } else if (e.key === '?') {
      setHelpOpen(true);
    } else if (/^[1-6]$/.test(key)) {
      changeStyle({ color: COLORS[Number(key) - 1].value });
    } else {
      const next = toolForKey(key);
      if (next) chooseTool(next);
    }
  });

  const onKeyUp = useEffectEvent((e: KeyboardEvent) => {
    if (e.key === ' ') setPanMode(false);
  });

  useEffect(() => {
    const down = (e: KeyboardEvent) => onKeyDown(e);
    const up = (e: KeyboardEvent) => onKeyUp(e);
    const blur = () => setPanMode(false);
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
    };
  }, []);

  return (
    <main className="board">
      <Canvas
        shapes={shapes}
        peers={peers}
        camera={camera}
        onCamera={onCamera}
        tool={tool}
        style={style}
        panMode={panMode}
        selection={selection}
        onSelection={setSelection}
        nextZ={() => nextZ(getShapeMap(room.doc))}
        onPut={put}
        onDelete={remove}
        onPresence={room.setPresence}
      />
      <TopBar
        roomId={room.id}
        status={status}
        user={user}
        peers={peers}
        onRename={rename}
        onShare={() => void share()}
        onExport={(format) => void exportBoard(format)}
      />
      <Toolbar
        tool={tool}
        onTool={chooseTool}
        canUndo={canUndo}
        canRedo={canRedo}
        onUndo={() => room.undoManager.undo()}
        onRedo={() => room.undoManager.redo()}
        canDelete={selection.size > 0}
        onDelete={deleteSelected}
      />
      <StyleDock style={style} onStyle={changeStyle} />
      <ViewControls zoom={camera.zoom} onZoomIn={() => zoomBy(1.25)} onZoomOut={() => zoomBy(0.8)} onReset={resetZoom} onHelp={() => setHelpOpen(true)} />
      <HelpDialog open={helpOpen} onClose={() => setHelpOpen(false)} />
      <div className="toast" role="status" aria-live="polite">
        {toast}
      </div>
    </main>
  );
}
