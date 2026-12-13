/**
 * tma-game-starter
 * Copyright (c) 2026 Çağatay Lüleci (cagatyllc)
 * Licensed under the MIT License. See LICENSE in the project root.
 *
 * Pointer input for one-finger games. Tracks where the finger is in canvas
 * pixels. Works the same for touch, mouse and pen.
 */

export interface PointerState {
  /** Finger position, or null when nothing is pressed. */
  x: number | null;
  y: number | null;
  /** Set on the frame a press starts; the game clears it after reading. */
  tapped: boolean;
}

export function trackPointer(el: HTMLElement): { state: PointerState; dispose(): void } {
  const state: PointerState = { x: null, y: null, tapped: false };

  const toLocal = (e: PointerEvent) => {
    const rect = el.getBoundingClientRect();
    state.x = e.clientX - rect.left;
    state.y = e.clientY - rect.top;
  };

  const down = (e: PointerEvent) => {
    // Keep receiving moves even when the finger slides off the canvas.
    el.setPointerCapture(e.pointerId);
    state.tapped = true;
    toLocal(e);
  };
  const move = (e: PointerEvent) => {
    if (state.x !== null) toLocal(e);
  };
  const up = () => {
    state.x = null;
    state.y = null;
  };

  el.addEventListener("pointerdown", down);
  el.addEventListener("pointermove", move);
  el.addEventListener("pointerup", up);
  el.addEventListener("pointercancel", up);

  return {
    state,
    dispose() {
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
    },
  };
}
