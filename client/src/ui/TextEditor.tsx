import { useEffect, useRef, useState } from 'react';
import { worldToScreen, type Camera } from '../model/camera';
import { TEXT_LINE_HEIGHT } from '../model/geometry';
import type { TextShape } from '../model/types';
import { BOARD_FONT } from './ShapeView';

export interface TextDraft {
  id: string;
  x: number;
  y: number;
  text: string;
  fontSize: number;
  color: string;
  /** Present when editing a shape that already exists on the board. */
  existing?: TextShape;
}

/** In-place text input over the canvas. Blur, Escape or Ctrl/Cmd+Enter commit. */
export function TextEditor({ draft, camera, onCommit }: { draft: TextDraft; camera: Camera; onCommit: (d: TextDraft) => void }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState(draft.text);
  const committed = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.focus();
    el.setSelectionRange(el.value.length, el.value.length);
  }, []);

  const commit = () => {
    if (committed.current) return;
    committed.current = true;
    onCommit({ ...draft, text });
  };

  const pos = worldToScreen(draft, camera);
  const lines = text.split('\n');
  return (
    <textarea
      ref={ref}
      className="text-editor"
      aria-label="Text"
      value={text}
      spellCheck={false}
      rows={lines.length}
      cols={Math.max(2, ...lines.map((l) => l.length + 1))}
      onChange={(e) => setText(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        e.stopPropagation(); // typing must not trigger board shortcuts
        if (e.key === 'Escape' || (e.key === 'Enter' && (e.metaKey || e.ctrlKey))) {
          e.preventDefault();
          commit();
        }
      }}
      style={{
        left: pos.x,
        top: pos.y,
        color: draft.color,
        fontFamily: BOARD_FONT,
        fontSize: draft.fontSize * camera.zoom,
        lineHeight: TEXT_LINE_HEIGHT,
      }}
    />
  );
}
