import { renderToStaticMarkup } from 'react-dom/server';
import { expandRect, shapeBounds, unionRects } from '../model/geometry';
import type { Shape } from '../model/types';
import { ShapeView } from './ShapeView';

const PADDING = 32;
const PAPER = '#f4f6f2';

/** Standalone SVG document of the board, cropped to its content. Null when the board is empty. */
export function boardToSvg(shapes: readonly Shape[]): { svg: string; width: number; height: number } | null {
  const content = unionRects(shapes.map((s) => expandRect(shapeBounds(s), s.width)));
  if (!content) return null;
  const box = expandRect(content, PADDING);
  const markup = renderToStaticMarkup(
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={`${box.x} ${box.y} ${box.w} ${box.h}`} width={box.w} height={box.h}>
      <rect x={box.x} y={box.y} width={box.w} height={box.h} fill={PAPER} />
      {shapes.map((shape) => (
        <ShapeView key={shape.id} shape={shape} />
      ))}
    </svg>,
  );
  return { svg: markup, width: box.w, height: box.h };
}

function download(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

export function exportSvg(shapes: readonly Shape[], name: string): boolean {
  const result = boardToSvg(shapes);
  if (!result) return false;
  download(new Blob([result.svg], { type: 'image/svg+xml' }), `${name}.svg`);
  return true;
}

/** Rasterizes the SVG export at 2x through an offscreen canvas. */
export async function exportPng(shapes: readonly Shape[], name: string): Promise<boolean> {
  const result = boardToSvg(shapes);
  if (!result) return false;
  const scale = 2;
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(result.svg)}`;
  await img.decode();
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(result.width * scale);
  canvas.height = Math.ceil(result.height * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context is unavailable');
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('PNG encoding failed');
  download(blob, `${name}.png`);
  return true;
}
