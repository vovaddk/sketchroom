import { memo } from 'react';
import { arrowHead, TEXT_LINE_HEIGHT } from '../model/geometry';
import { penPath } from '../model/freehand';
import type { Shape } from '../model/types';

export const BOARD_FONT = "'Bricolage Grotesque Variable', 'Segoe UI', system-ui, sans-serif";

/** Pure SVG rendering of one shape; shared by the live canvas and the exporter. */
export const ShapeView = memo(function ShapeView({ shape, opacity }: { shape: Shape; opacity?: number }) {
  const stroke = {
    stroke: shape.color,
    strokeWidth: shape.width,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    fill: 'none',
    opacity,
  };
  switch (shape.kind) {
    case 'pen':
      return <path d={penPath(shape.points, shape.width)} fill={shape.color} opacity={opacity} />;
    case 'rect':
      return <rect x={shape.x} y={shape.y} width={shape.w} height={shape.h} rx={Math.min(6, shape.w / 4, shape.h / 4)} {...stroke} />;
    case 'ellipse':
      return <ellipse cx={shape.x + shape.w / 2} cy={shape.y + shape.h / 2} rx={shape.w / 2} ry={shape.h / 2} {...stroke} />;
    case 'line':
      return <line x1={shape.x1} y1={shape.y1} x2={shape.x2} y2={shape.y2} {...stroke} />;
    case 'arrow': {
      const [a, b] = arrowHead(shape.x1, shape.y1, shape.x2, shape.y2, shape.width);
      return (
        <path
          d={`M${shape.x1} ${shape.y1}L${shape.x2} ${shape.y2}M${a.x} ${a.y}L${shape.x2} ${shape.y2}L${b.x} ${b.y}`}
          {...stroke}
        />
      );
    }
    case 'text':
      return (
        <text
          x={shape.x}
          y={shape.y}
          fill={shape.color}
          opacity={opacity}
          fontSize={shape.fontSize}
          fontFamily={BOARD_FONT}
          fontWeight={500}
          dominantBaseline="hanging"
          style={{ whiteSpace: 'pre' }}
        >
          {shape.text.split('\n').map((line, i) => (
            <tspan key={i} x={shape.x} dy={i === 0 ? 0 : shape.fontSize * TEXT_LINE_HEIGHT}>
              {line || ' '}
            </tspan>
          ))}
        </text>
      );
  }
});
