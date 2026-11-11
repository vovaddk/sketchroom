import { useEffect, useRef, useState, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { panBy, pinch, screenToWorld, visibleWorld, zoomAt, type Camera } from '../model/camera';
import {
  expandRect,
  hitTest,
  normalizeRect,
  rectsIntersect,
  shapeAt,
  shapeBounds,
  shapesInRect,
  translateShape,
  unionRects,
} from '../model/geometry';
import { randomId } from '../model/ids';
import { fontSizeForWidth, type Tool } from '../model/tools';
import type { Point, Rect, Shape, ShapeStyle, TextShape } from '../model/types';
import type { Peer } from '../collab/hooks';
import type { Presence } from '../collab/presence';
import { Cursors } from './Cursors';
import { ShapeView } from './ShapeView';
import { TextEditor, type TextDraft } from './TextEditor';

/** Hit tolerance in screen pixels; divided by zoom so it feels constant. */
const HIT_PX = 6;
const ERASER_PX = 10;
/** Drags shorter than this (screen px) count as clicks, not shapes. */
const MIN_DRAG_PX = 3;

type Gesture =
  | { kind: 'pan'; start: Point; camera: Camera }
  | { kind: 'pinch'; from: [Point, Point]; camera: Camera }
  | { kind: 'draw'; origin: Point }
  | { kind: 'move'; origin: Point }
  | { kind: 'marquee'; origin: Point; base: ReadonlySet<string> }
  | { kind: 'erase' };

export interface CanvasProps {
  shapes: readonly Shape[];
  peers: readonly Peer[];
  camera: Camera;
  onCamera: (update: (c: Camera) => Camera) => void;
  tool: Tool;
  style: ShapeStyle;
  panMode: boolean;
  selection: ReadonlySet<string>;
  onSelection: (ids: ReadonlySet<string>) => void;
  nextZ: () => number;
  onPut: (shapes: Shape[]) => void;
  onDelete: (ids: Iterable<string>) => void;
  onPresence: (patch: Partial<Presence>) => void;
}

export function Canvas(props: CanvasProps) {
  const { shapes, peers, camera, onCamera, tool, style, panMode, selection, onSelection, nextZ, onPut, onDelete, onPresence } =
    props;
  const svgRef = useRef<SVGSVGElement>(null);
  const gesture = useRef<Gesture | null>(null);
  const pointers = useRef(new Map<number, Point>());
  const [size, setSize] = useState({ w: window.innerWidth, h: window.innerHeight });
  // Draft and erase set are mirrored in refs: several pointer events can arrive between renders.
  const [draft, setDraft] = useState<Shape | null>(null);
  const draftRef = useRef<Shape | null>(null);
  const [moveDelta, setMoveDelta] = useState<Point | null>(null);
  const [marquee, setMarquee] = useState<Rect | null>(null);
  const [erasing, setErasing] = useState<ReadonlySet<string>>(new Set());
  const erasingRef = useRef<ReadonlySet<string>>(new Set());
  const [editing, setEditing] = useState<TextDraft | null>(null);

  // Wheel must be a non-passive native listener so ctrl+wheel (trackpad pinch) can't zoom the page.
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = svg.getBoundingClientRect();
      const anchor = { x: e.clientX - rect.left, y: e.clientY - rect.top };
      if (e.shiftKey) {
        onCamera((c) => panBy(c, -(e.deltaX || e.deltaY), 0));
        return;
      }
      // Line-mode wheels (Firefox) report rows, not pixels.
      const delta = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
      onCamera((c) => zoomAt(c, anchor, Math.exp(-delta * (e.ctrlKey ? 0.01 : 0.0015))));
    };
    svg.addEventListener('wheel', onWheel, { passive: false });
    return () => svg.removeEventListener('wheel', onWheel);
  }, [onCamera]);

  useEffect(() => {
    const onResize = () => setSize({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const toScreen = (e: { clientX: number; clientY: number }): Point => {
    const rect = svgRef.current?.getBoundingClientRect();
    return { x: e.clientX - (rect?.left ?? 0), y: e.clientY - (rect?.top ?? 0) };
  };
  const toWorld = (e: { clientX: number; clientY: number }) => screenToWorld(toScreen(e), camera);

  const setLiveDraft = (shape: Shape | null) => {
    draftRef.current = shape;
    setDraft(shape);
    onPresence({ draft: shape });
  };

  const setErased = (ids: ReadonlySet<string>) => {
    erasingRef.current = ids;
    setErasing(ids);
  };

  const eraseAt = (p: Point) => {
    const erased = erasingRef.current;
    const hits = shapes.filter((s) => !erased.has(s.id) && hitTest(s, p, ERASER_PX / camera.zoom));
    if (hits.length > 0) setErased(new Set([...erased, ...hits.map((s) => s.id)]));
  };

  const openTextEditor = (at: Point, existing?: TextShape) => {
    setEditing(
      existing
        ? { id: existing.id, x: existing.x, y: existing.y, text: existing.text, fontSize: existing.fontSize, color: existing.color, existing }
        : { id: randomId(), x: at.x, y: at.y, text: '', fontSize: fontSizeForWidth(style.width), color: style.color },
    );
  };

  const commitText = (result: TextDraft) => {
    setEditing(null);
    const text = result.text.replace(/\s+$/, '');
    if (!text) {
      if (result.existing) onDelete([result.id]);
      return;
    }
    if (result.existing?.text === text) return;
    const base = result.existing ?? { id: result.id, z: nextZ(), width: style.width };
    onPut([{ ...base, kind: 'text', x: result.x, y: result.y, text, fontSize: result.fontSize, color: result.color }]);
  };

  const onPointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    // An open text editor commits on blur; this click only dismisses it.
    if (editing) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const screen = toScreen(e);
    pointers.current.set(e.pointerId, screen);

    if (pointers.current.size === 2) {
      // A second finger turns any gesture into a pinch; abandon what the first finger started.
      const [a, b] = [...pointers.current.values()];
      setLiveDraft(null);
      setMoveDelta(null);
      setMarquee(null);
      setErased(new Set());
      gesture.current = { kind: 'pinch', from: [a, b], camera };
      return;
    }
    if (e.button === 1 || panMode) {
      gesture.current = { kind: 'pan', start: screen, camera };
      return;
    }
    if (e.button !== 0) return;

    const world = screenToWorld(screen, camera);
    const base = { id: randomId(), z: nextZ(), color: style.color, width: style.width };
    switch (tool) {
      case 'select': {
        const hit = shapeAt(shapes, world, HIT_PX / camera.zoom);
        if (hit && e.shiftKey) {
          const next = new Set(selection);
          if (next.has(hit.id)) next.delete(hit.id);
          else next.add(hit.id);
          onSelection(next);
        } else if (hit) {
          if (!selection.has(hit.id)) onSelection(new Set([hit.id]));
          gesture.current = { kind: 'move', origin: world };
        } else {
          const kept = e.shiftKey ? selection : new Set<string>();
          if (!e.shiftKey) onSelection(kept);
          gesture.current = { kind: 'marquee', origin: world, base: kept };
        }
        break;
      }
      case 'pen':
        setLiveDraft({ ...base, kind: 'pen', points: [[world.x, world.y]] });
        gesture.current = { kind: 'draw', origin: world };
        break;
      case 'rect':
      case 'ellipse':
        setLiveDraft({ ...base, kind: tool, x: world.x, y: world.y, w: 0, h: 0 });
        gesture.current = { kind: 'draw', origin: world };
        break;
      case 'line':
      case 'arrow':
        setLiveDraft({ ...base, kind: tool, x1: world.x, y1: world.y, x2: world.x, y2: world.y });
        gesture.current = { kind: 'draw', origin: world };
        break;
      case 'text': {
        e.preventDefault(); // keep focus in the editor that is about to open
        const hit = shapeAt(shapes, world, HIT_PX / camera.zoom);
        openTextEditor(world, hit?.kind === 'text' ? hit : undefined);
        break;
      }
      case 'eraser':
        gesture.current = { kind: 'erase' };
        eraseAt(world);
        break;
    }
  };

  const onPointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    const screen = toScreen(e);
    const world = screenToWorld(screen, camera);
    if (e.pointerType !== 'touch') onPresence({ cursor: world });
    if (pointers.current.has(e.pointerId)) pointers.current.set(e.pointerId, screen);

    const g = gesture.current;
    if (!g) return;
    switch (g.kind) {
      case 'pinch': {
        if (pointers.current.size < 2) break;
        const [a, b] = [...pointers.current.values()];
        onCamera(() => pinch(g.camera, g.from, [a, b]));
        break;
      }
      case 'pan':
        onCamera(() => panBy(g.camera, screen.x - g.start.x, screen.y - g.start.y));
        break;
      case 'draw': {
        const draft = draftRef.current;
        if (!draft) break;
        if (draft.kind === 'pen') {
          const [lx, ly] = draft.points[draft.points.length - 1];
          if (Math.hypot(world.x - lx, world.y - ly) * camera.zoom < 1) break;
          setLiveDraft({ ...draft, points: [...draft.points, [world.x, world.y]] });
        } else if (draft.kind === 'rect' || draft.kind === 'ellipse') {
          let end = world;
          if (e.shiftKey) {
            // Constrain to a square / circle.
            const side = Math.max(Math.abs(world.x - g.origin.x), Math.abs(world.y - g.origin.y));
            end = { x: g.origin.x + Math.sign(world.x - g.origin.x) * side, y: g.origin.y + Math.sign(world.y - g.origin.y) * side };
          }
          setLiveDraft({ ...draft, ...normalizeRect(g.origin, end) });
        } else if (draft.kind === 'line' || draft.kind === 'arrow') {
          setLiveDraft({ ...draft, x2: world.x, y2: world.y });
        }
        break;
      }
      case 'move':
        setMoveDelta({ x: world.x - g.origin.x, y: world.y - g.origin.y });
        break;
      case 'marquee': {
        const area = normalizeRect(g.origin, world);
        setMarquee(area);
        onSelection(new Set([...g.base, ...shapesInRect(shapes, area).map((s) => s.id)]));
        break;
      }
      case 'erase':
        eraseAt(world);
        break;
    }
  };

  const endGesture = (e: ReactPointerEvent<SVGSVGElement>) => {
    pointers.current.delete(e.pointerId);
    const g = gesture.current;
    if (!g) return;
    if (g.kind === 'pinch') {
      // Lifting one finger of a pinch ends it; the remaining finger does nothing until lifted.
      if (pointers.current.size === 0) gesture.current = null;
      return;
    }
    gesture.current = null;
    switch (g.kind) {
      case 'draw': {
        const draft = draftRef.current;
        if (draft && isMeaningful(draft, camera.zoom)) onPut([draft]);
        setLiveDraft(null);
        break;
      }
      case 'move': {
        const world = toWorld(e);
        const [dx, dy] = [world.x - g.origin.x, world.y - g.origin.y];
        if (Math.hypot(dx, dy) * camera.zoom >= 1) {
          onPut(shapes.filter((s) => selection.has(s.id)).map((s) => translateShape(s, dx, dy)));
        }
        setMoveDelta(null);
        break;
      }
      case 'marquee':
        setMarquee(null);
        break;
      case 'erase':
        if (erasingRef.current.size > 0) onDelete(erasingRef.current);
        setErased(new Set());
        break;
      case 'pan':
        break;
    }
  };

  const onDoubleClick = (e: ReactMouseEvent<SVGSVGElement>) => {
    if (tool !== 'select') return;
    const world = toWorld(e);
    const hit = shapeAt(shapes, world, HIT_PX / camera.zoom);
    if (hit?.kind === 'text') openTextEditor(world, hit);
  };

  // Render only what is on screen (plus a margin so thick strokes don't pop at edges).
  const viewport = expandRect(visibleWorld(camera, size.w, size.h), 64 / camera.zoom);
  const rendered = shapes
    .filter((s) => s.id !== editing?.existing?.id)
    .map((s) => (moveDelta && selection.has(s.id) ? translateShape(s, moveDelta.x, moveDelta.y) : s))
    .filter((s) => rectsIntersect(expandRect(shapeBounds(s), s.width), viewport));
  const selected = rendered.filter((s) => selection.has(s.id));
  const selectionBox = selected.length > 1 ? unionRects(selected.map(shapeBounds)) : null;
  const gridStep = gridSpacing(camera.zoom);

  return (
    <div className={`canvas-wrap tool-${tool}${panMode ? ' is-panning' : ''}`}>
      <svg
        ref={svgRef}
        className="canvas"
        role="application"
        aria-label="Whiteboard canvas"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endGesture}
        onPointerCancel={endGesture}
        onPointerLeave={(e) => e.pointerType !== 'touch' && onPresence({ cursor: null })}
        onDoubleClick={onDoubleClick}
      >
        <defs>
          <pattern
            id="grid"
            width={gridStep * camera.zoom}
            height={gridStep * camera.zoom}
            patternUnits="userSpaceOnUse"
            x={-camera.x * camera.zoom}
            y={-camera.y * camera.zoom}
          >
            <circle cx={1} cy={1} r={1} className="grid-dot" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#grid)" />
        <g transform={`scale(${camera.zoom}) translate(${-camera.x} ${-camera.y})`}>
          {rendered.map((s) => (
            <ShapeView key={s.id} shape={s} opacity={erasing.has(s.id) ? 0.25 : undefined} />
          ))}
          {peers.map((p) => p.draft && <ShapeView key={`draft-${p.clientId}`} shape={p.draft} opacity={0.6} />)}
          {draft && <ShapeView shape={draft} />}
          {selected.map((s) => (
            <SelectionOutline key={`sel-${s.id}`} rect={expandRect(shapeBounds(s), s.width / 2 + 4 / camera.zoom)} />
          ))}
          {selectionBox && <SelectionOutline rect={expandRect(selectionBox, 12 / camera.zoom)} group />}
          {marquee && <rect className="marquee" x={marquee.x} y={marquee.y} width={marquee.w} height={marquee.h} vectorEffect="non-scaling-stroke" />}
        </g>
      </svg>
      <Cursors peers={peers} camera={camera} />
      {editing && <TextEditor draft={editing} camera={camera} onCommit={commitText} />}
      {shapes.length === 0 && !draft && !editing && (
        <p className="empty-hint">Pick a tool on the left and start sketching. Send the link to draw together.</p>
      )}
    </div>
  );
}

function SelectionOutline({ rect, group = false }: { rect: Rect; group?: boolean }) {
  return (
    <rect
      className={group ? 'selection selection-group' : 'selection'}
      x={rect.x}
      y={rect.y}
      width={rect.w}
      height={rect.h}
      vectorEffect="non-scaling-stroke"
    />
  );
}

/** Rejects accidental clicks with a drawing tool: shapes must span a few screen pixels. */
function isMeaningful(shape: Shape, zoom: number): boolean {
  const b = shapeBounds(shape);
  if (shape.kind === 'pen') return true; // a single dot is a valid stroke
  if (shape.kind === 'line' || shape.kind === 'arrow') return Math.hypot(b.w, b.h) * zoom >= MIN_DRAG_PX;
  return b.w * zoom >= MIN_DRAG_PX && b.h * zoom >= MIN_DRAG_PX;
}

/** Dot-grid spacing in world units, doubled until dots are at least 14px apart on screen. */
function gridSpacing(zoom: number): number {
  let step = 24;
  while (step * zoom < 14) step *= 2;
  return step;
}
