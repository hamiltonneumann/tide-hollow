import { beforeEach, describe, expect, it } from 'vitest';
import { game } from '../src/core/state';
import { DOCK_L, ROOM, groundY, isSwim, onDock, onRamp, shapeF, bridgeY, SWIM_AT, gCell } from '../src/world/terrain';

beforeEach(() => { game.S = { a: 0, b: 0, c: 0 }; game.dock = null; game.bridges = []; });

describe('island shape', () => {
  it('is a circle wobbled by the seed offsets', () => {
    expect(shapeF(0)).toBe(1);
    game.S = { a: Math.PI / 2, b: 0, c: 0 };
    expect(shapeF(0)).toBeCloseTo(1.08);
  });
  it('is open sea past the swim line', () => {
    expect(isSwim(SWIM_AT + 1, 0)).toBe(true);
  });
});

describe('rooms, dock and bridges', () => {
  it('puts indoor rooms at their own floor height', () => {
    expect(groundY(ROOM.x, ROOM.z)).toBe(ROOM.y);
    expect(isSwim(ROOM.x, ROOM.z)).toBe(false);
  });
  it('knows where the dock and its ramp are', () => {
    game.dock = { x: 10, z: 0, rot: 0, c: 1, s: 0 };
    expect(onDock(10 + DOCK_L / 2, 0)).toBe(true);
    expect(groundY(10 + DOCK_L / 2, 0)).toBe(.42);
    expect(onDock(10 + DOCK_L + 1, 0)).toBe(false);
    expect(onRamp(9.5, 0)).toBe(true);
  });
  it('arches a bridge deck above its ends', () => {
    game.bridges = [{ x: 0, z: 0, c: 1, s: 0, L: 6, W: 2, y0: 0, y1: 0, H: .5 }];
    expect(bridgeY(0, 0)).toBeCloseTo(.64);
    expect(bridgeY(0, 3)).toBeNull();
  });
  it('maps world positions to ground cells', () => {
    expect(gCell(-48, -48)).toBe(0);
    expect(gCell(47.5, 47.5)).toBe(96 * 96 - 1);
    expect(gCell(48, 0)).toBe(-1);
  });
});
