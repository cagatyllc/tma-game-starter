/**
 * tma-game-starter
 * Copyright (c) 2026 Çağatay Lüleci (cagatyllc)
 * Licensed under the MIT License. See LICENSE in the project root.
 *
 * Glue between the simulation, the renderer, input and the loop. The rest
 * of the app only sees start(), revive() and a few callbacks.
 */

import { fitCanvas } from "../engine/canvas";
import { trackPointer } from "../engine/input";
import { createLoop } from "../engine/loop";
import { Renderer } from "./render";
import { createSim, durationMs, resizeSim, revive, score, stepSim, type Sim, type SimEvent } from "./sim";

export interface GameCallbacks {
  onEvent(event: SimEvent): void;
  onScore(score: number, shards: number): void;
  onCrash(result: { score: number; durationMs: number; shards: number }): void;
}

export class Game {
  private sim: Sim;
  private renderer: Renderer;
  private width = 0;
  private height = 0;
  private lastFrame = 0;
  private drag: { fingerStart: number; shipStart: number } | null = null;
  private pointer;
  private loop;

  constructor(
    canvas: HTMLCanvasElement,
    private callbacks: GameCallbacks,
  ) {
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) throw new Error("2D canvas is not available");
    this.renderer = new Renderer(ctx);
    this.sim = createSim(1, 1, 1);
    this.sim.state = "crashed";

    fitCanvas(canvas, ({ width, height }) => {
      this.width = width;
      this.height = height;
      resizeSim(this.sim, width, height);
      this.renderer.resize(width, height);
    });

    this.pointer = trackPointer(canvas).state;
    this.loop = createLoop(
      (dt) => this.update(dt),
      () => this.render(),
    );
    this.loop.start();
  }

  start(seed: number): void {
    this.sim = createSim(this.width, this.height, seed);
    this.drag = null;
  }

  revive(): void {
    revive(this.sim);
    this.drag = null;
  }

  get running(): boolean {
    return this.sim.state === "running";
  }

  /** Stops the loop while the app is in the background to save battery. */
  setActive(active: boolean): void {
    if (active) this.loop.start();
    else this.loop.stop();
  }

  private targetX(): number | null {
    const { x } = this.pointer;
    if (x === null) {
      this.drag = null;
      return null;
    }
    // Relative drag: the ship moves with the finger but is never under it,
    // so the player can always see what they are dodging.
    if (!this.drag) this.drag = { fingerStart: x, shipStart: this.sim.ship.x };
    return this.drag.shipStart + (x - this.drag.fingerStart) * 1.4;
  }

  private update(dt: number): void {
    if (!this.running) return;
    const events = stepSim(this.sim, dt, { targetX: this.targetX() });
    this.renderer.react(events);
    for (const e of events) {
      this.callbacks.onEvent(e);
      if (e.type === "crash") {
        this.callbacks.onCrash({
          score: score(this.sim),
          durationMs: durationMs(this.sim),
          shards: this.sim.shardsCollected,
        });
      }
    }
    this.callbacks.onScore(score(this.sim), this.sim.shardsCollected);
  }

  private render(): void {
    const now = performance.now();
    const dt = this.lastFrame ? Math.min((now - this.lastFrame) / 1000, 0.1) : 0;
    this.lastFrame = now;
    this.renderer.draw(this.sim, dt);
  }
}
