/** Ink or white, whichever reads better on `hex` (WCAG relative luminance). */
export function readableInk(hex: string): string {
  const channel = (i: number) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const luminance = 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
  // Contrast against white vs. against ink (#1c2433, luminance ~0.017).
  return (1.05 / (luminance + 0.05)) >= (luminance + 0.05) / 0.067 ? '#ffffff' : '#1c2433';
}
