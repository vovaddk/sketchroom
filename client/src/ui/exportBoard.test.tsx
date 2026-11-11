import { describe, expect, it } from 'vitest';
import type { Shape } from '../model/types';
import { boardToSvg } from './exportBoard';

describe('boardToSvg', () => {
  it('returns null for an empty board', () => {
    expect(boardToSvg([])).toBeNull();
  });

  it('crops the document to the content plus padding and renders every shape', () => {
    const shapes: Shape[] = [
      { id: 'r', z: 1, kind: 'rect', x: 100, y: 100, w: 50, h: 20, color: '#0078bf', width: 4 },
      { id: 't', z: 2, kind: 'text', x: 100, y: 140, text: 'a < b & c', fontSize: 20, color: '#1c2433', width: 4 },
      { id: 'p', z: 3, kind: 'pen', points: [[90, 90], [120, 95]], color: '#ff48b0', width: 4 },
    ];
    const result = boardToSvg(shapes);
    expect(result).not.toBeNull();
    const svg = result?.svg ?? '';
    expect(svg).toMatch(/^<svg xmlns="http:\/\/www.w3.org\/2000\/svg"/);
    // Leftmost ink is the pen at x=90 minus stroke width 4 and 32px padding.
    expect(svg).toContain('viewBox="54 ');
    expect(svg).toContain('<rect x="100" y="100" width="50" height="20"');
    expect(svg).toContain('a &lt; b &amp; c'); // text is escaped, so the export is well-formed XML
    expect(svg).toMatch(/<path d="M[^"]+Z" fill="#ff48b0"/);
  });
});
