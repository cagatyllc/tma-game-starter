/**
 * tma-game-starter
 * Copyright (c) 2026 Çağatay Lüleci (cagatyllc)
 * Licensed under the MIT License. See LICENSE in the project root.
 *
 * Fixed timestep game loop. The simulation always advances in equal steps,
 * no matter how uneven the frames are, so physics behaves the same on a
 * 60 Hz Android phone and a 120 Hz iPhone.
 */

export class FixedStep {
  private acc = 0;

  constructor(
    /** Seconds per simulation step. */
    readonly step = 1 / 60,
    /**
     * Longest frame we try to catch up on. When the app comes back from the
     * background the gap can be minutes long; without a cap the game would
     * fast-forward through all of it.
     */
    readonly maxFrame = 0.25,
  ) {}

  /**
   * Feed the real time since the last frame. Runs `update` once per whole
   * step and returns how far we are into the next one (0..1), for
   * interpolating the render.
   */
  advance(frameSeconds: number, update: (dt: number) => void): number {
    this.acc += Math.min(Math.max(frameSeconds, 0), this.maxFrame);
    while (this.acc >= this.step) {
      update(this.step);
      this.acc -= this.step;
    }
    return this.acc / this.step;
  }

  reset(): void {
    this.acc = 0;
  }
}

export interface Loop {
  start(): void;
  stop(): void;
  readonly running: boolean;
}

export function createLoop(
  update: (dt: number) => void,
  render: (alpha: number) => void,
  stepper = new FixedStep(),
): Loop {
  let raf = 0;
  let last = 0;
  let running = false;

  const frame = (now: number): void => {
    const seconds = last === 0 ? 0 : (now - last) / 1000;
    last = now;
    render(stepper.advance(seconds, update));
    if (running) raf = requestAnimationFrame(frame);
  };

  return {
    start() {
      if (running) return;
      running = true;
      last = 0;
      stepper.reset();
      raf = requestAnimationFrame(frame);
    },
    stop() {
      running = false;
      cancelAnimationFrame(raf);
    },
    get running() {
      return running;
    },
  };
}
