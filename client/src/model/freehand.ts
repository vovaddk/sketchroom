import { getStroke } from 'perfect-freehand';

/** Smoothed, pressure-simulated outline of a pen stroke as an SVG path (to be filled). */
export function penPath(points: readonly [number, number][], width: number): string {
  const outline = getStroke(points as [number, number][], {
    size: width * 2,
    thinning: 0.55,
    smoothing: 0.5,
    streamline: 0.45,
    simulatePressure: true,
  });
  return outlineToPath(outline);
}

/** Closed path through outline points using midpoint quadratic curves. */
export function outlineToPath(outline: readonly number[][]): string {
  if (outline.length < 2) return '';
  const fmt = (n: number) => Math.round(n * 100) / 100;
  let d = `M${fmt(outline[0][0])} ${fmt(outline[0][1])}Q`;
  for (let i = 0; i < outline.length; i++) {
    const [x0, y0] = outline[i];
    const [x1, y1] = outline[(i + 1) % outline.length];
    d += `${fmt(x0)} ${fmt(y0)} ${fmt((x0 + x1) / 2)} ${fmt((y0 + y1) / 2)} `;
  }
  return `${d.trimEnd()}Z`;
}
