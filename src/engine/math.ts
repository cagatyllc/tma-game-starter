/**
 * tma-game-starter
 * Copyright (c) 2026 Çağatay Lüleci (cagatyllc)
 * Licensed under the MIT License. See LICENSE in the project root.
 */

export const clamp = (v: number, min: number, max: number): number =>
  v < min ? min : v > max ? max : v;

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/**
 * Frame-rate independent smoothing: moves `current` toward `target` so that
 * after one second only `remaining` of the distance is left.
 */
export const approach = (current: number, target: number, remaining: number, dt: number): number =>
  lerp(current, target, 1 - Math.pow(remaining, dt));

export interface Circle {
  x: number;
  y: number;
  r: number;
}

export function circlesOverlap(a: Circle, b: Circle): boolean {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const r = a.r + b.r;
  return dx * dx + dy * dy < r * r;
}
