import type { CSSProperties } from 'react';
import { COLORS, WIDTHS } from '../model/tools';
import type { ShapeStyle } from '../model/types';

/** Ink and nib pickers; changes apply to new shapes and to the current selection. */
export function StyleDock({ style, onStyle }: { style: ShapeStyle; onStyle: (patch: Partial<ShapeStyle>) => void }) {
  return (
    <div className="dock" role="toolbar" aria-label="Stroke style">
      <div className="dock-group" role="radiogroup" aria-label="Ink">
        {COLORS.map((c, i) => (
          <button
            key={c.value}
            type="button"
            role="radio"
            aria-checked={style.color === c.value}
            className="swatch"
            title={`${c.name} (${i + 1})`}
            style={{ '--ink': c.value } as CSSProperties}
            onClick={() => onStyle({ color: c.value })}
          >
            <span className="visually-hidden">{c.name}</span>
          </button>
        ))}
      </div>
      <div className="dock-group" role="radiogroup" aria-label="Stroke width">
        {WIDTHS.map((w) => (
          <button
            key={w.value}
            type="button"
            role="radio"
            aria-checked={style.width === w.value}
            className="nib"
            title={w.name}
            onClick={() => onStyle({ width: w.value })}
          >
            <span className="nib-line" style={{ height: w.value, background: style.color }} />
            <span className="visually-hidden">{w.name}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
