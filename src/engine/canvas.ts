/**
 * tma-game-starter
 * Copyright (c) 2026 Çağatay Lüleci (cagatyllc)
 * Licensed under the MIT License. See LICENSE in the project root.
 *
 * Keeps a canvas sharp on high-density screens and sized to its element.
 */

export interface CanvasSize {
  /** Size in CSS pixels. The game works in these units. */
  width: number;
  height: number;
  dpr: number;
}

export function fitCanvas(
  canvas: HTMLCanvasElement,
  onResize: (size: CanvasSize) => void,
): () => void {
  const ctx = canvas.getContext("2d");

  const apply = () => {
    // Above 3x the extra pixels cost fill rate and nobody can see them.
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
    onResize({ width, height, dpr });
  };

  const observer = new ResizeObserver(apply);
  observer.observe(canvas);
  apply();
  return () => observer.disconnect();
}
