export type Tool = 'select' | 'pen' | 'rect' | 'ellipse' | 'line' | 'arrow' | 'text' | 'eraser';

export interface ToolInfo {
  id: Tool;
  label: string;
  key: string;
}

/** Toolbar order; `key` is the single-letter shortcut shown on each keycap. */
export const TOOLS: readonly ToolInfo[] = [
  { id: 'select', label: 'Select and move', key: 'V' },
  { id: 'pen', label: 'Pen', key: 'P' },
  { id: 'rect', label: 'Rectangle', key: 'R' },
  { id: 'ellipse', label: 'Ellipse', key: 'O' },
  { id: 'line', label: 'Line', key: 'L' },
  { id: 'arrow', label: 'Arrow', key: 'A' },
  { id: 'text', label: 'Text', key: 'T' },
  { id: 'eraser', label: 'Eraser', key: 'E' },
];

export function toolForKey(key: string): Tool | undefined {
  const upper = key.toUpperCase();
  return TOOLS.find((t) => t.key === upper)?.id;
}

/** Riso-ink stroke palette; number keys 1-6 pick these in order. */
export const COLORS: readonly { value: string; name: string }[] = [
  { value: '#1c2433', name: 'Ink' },
  { value: '#0078bf', name: 'Riso blue' },
  { value: '#ff48b0', name: 'Fluorescent pink' },
  { value: '#ffb511', name: 'Sunflower' },
  { value: '#00a95c', name: 'Green' },
  { value: '#e2413a', name: 'Bright red' },
];

export const WIDTHS: readonly { value: number; name: string }[] = [
  { value: 2, name: 'Fine' },
  { value: 4, name: 'Medium' },
  { value: 8, name: 'Bold' },
];

/** Text size follows the stroke width so one control styles every tool. */
export const fontSizeForWidth = (width: number): number => 12 + width * 4;
