import { describe, expect, it } from 'vitest';
import { MAX_ZOOM, MIN_ZOOM, panBy, pinch, screenToWorld, visibleWorld, worldToScreen, zoomAt, type Camera } from './camera';

const cam: Camera = { x: 100, y: -50, zoom: 2 };

describe('camera transforms', () => {
  it('round-trips screen and world coordinates', () => {
    const p = { x: 37, y: 911 };
    const back = worldToScreen(screenToWorld(p, cam), cam);
    expect(back.x).toBeCloseTo(p.x);
    expect(back.y).toBeCloseTo(p.y);
  });

  it('maps the screen origin to the camera position', () => {
    expect(screenToWorld({ x: 0, y: 0 }, cam)).toEqual({ x: 100, y: -50 });
    expect(screenToWorld({ x: 20, y: 20 }, cam)).toEqual({ x: 110, y: -40 });
  });

  it('pans so content follows the pointer', () => {
    const world = { x: 120, y: -30 };
    const before = worldToScreen(world, cam);
    const after = worldToScreen(world, panBy(cam, 15, -40));
    expect(after.x - before.x).toBeCloseTo(15);
    expect(after.y - before.y).toBeCloseTo(-40);
  });

  it('keeps the world point under the cursor fixed while zooming', () => {
    const anchor = { x: 300, y: 200 };
    const worldBefore = screenToWorld(anchor, cam);
    const zoomed = zoomAt(cam, anchor, 1.7);
    expect(zoomed.zoom).toBeCloseTo(3.4);
    const worldAfter = screenToWorld(anchor, zoomed);
    expect(worldAfter.x).toBeCloseTo(worldBefore.x);
    expect(worldAfter.y).toBeCloseTo(worldBefore.y);
  });

  it('clamps zoom to its limits', () => {
    expect(zoomAt(cam, { x: 0, y: 0 }, 1000).zoom).toBe(MAX_ZOOM);
    expect(zoomAt(cam, { x: 0, y: 0 }, 0.0001).zoom).toBe(MIN_ZOOM);
  });

  it('zoom in then out by the inverse factor restores the camera', () => {
    const anchor = { x: 640, y: 360 };
    const restored = zoomAt(zoomAt(cam, anchor, 1.25), anchor, 0.8);
    expect(restored.x).toBeCloseTo(cam.x);
    expect(restored.y).toBeCloseTo(cam.y);
    expect(restored.zoom).toBeCloseTo(cam.zoom);
  });

  it('pinch scales by finger distance and pins the midpoint content', () => {
    const from: [{ x: number; y: number }, { x: number; y: number }] = [
      { x: 100, y: 100 },
      { x: 200, y: 100 },
    ];
    const to: typeof from = [
      { x: 250, y: 300 },
      { x: 450, y: 300 },
    ]; // fingers twice as far apart, midpoint moved
    const next = pinch(cam, from, to);
    expect(next.zoom).toBeCloseTo(cam.zoom * 2);
    const startMidWorld = screenToWorld({ x: 150, y: 100 }, cam);
    const nowAtMid = worldToScreen(startMidWorld, next);
    expect(nowAtMid.x).toBeCloseTo(350);
    expect(nowAtMid.y).toBeCloseTo(300);
  });

  it('reports the visible world rectangle', () => {
    expect(visibleWorld(cam, 800, 600)).toEqual({ x: 100, y: -50, w: 400, h: 300 });
  });
});
