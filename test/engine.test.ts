/**
 * tma-game-starter
 * Copyright (c) 2026 Çağatay Lüleci (cagatyllc)
 * Licensed under the MIT License. See LICENSE in the project root.
 */

import { describe, expect, it } from "vitest";
import { FixedStep } from "../src/engine/loop";
import { approach, circlesOverlap, clamp } from "../src/engine/math";
import { createRng } from "../src/engine/rng";

describe("FixedStep", () => {
  it("runs whole steps and carries the rest over", () => {
    const stepper = new FixedStep(0.01);
    let steps = 0;
    const alpha = stepper.advance(0.035, () => steps++);
    expect(steps).toBe(3);
    expect(alpha).toBeCloseTo(0.5);
    stepper.advance(0.005, () => steps++);
    expect(steps).toBe(4);
  });

  it("gives the same number of steps at 60 Hz and 120 Hz", () => {
    const count = (frame: number, frames: number) => {
      const stepper = new FixedStep(1 / 60);
      let steps = 0;
      for (let i = 0; i < frames; i++) stepper.advance(frame, () => steps++);
      return steps;
    };
    expect(Math.abs(count(1 / 60, 60) - count(1 / 120, 120))).toBeLessThanOrEqual(1);
  });

  it("does not fast-forward after the app was in the background", () => {
    const stepper = new FixedStep(1 / 60, 0.25);
    let steps = 0;
    stepper.advance(120, () => steps++);
    expect(steps).toBe(15);
  });

  it("ignores negative time", () => {
    const stepper = new FixedStep();
    let steps = 0;
    stepper.advance(-1, () => steps++);
    expect(steps).toBe(0);
  });
});

describe("createRng", () => {
  it("repeats for the same seed", () => {
    const a = createRng(1234);
    const b = createRng(1234);
    expect(Array.from({ length: 5 }, () => a.next())).toEqual(Array.from({ length: 5 }, () => b.next()));
  });

  it("differs for different seeds and stays in range", () => {
    const a = createRng(1);
    const b = createRng(2);
    expect(a.next()).not.toBe(b.next());
    for (let i = 0; i < 1000; i++) {
      const v = a.int(3, 7);
      expect(v).toBeGreaterThanOrEqual(3);
      expect(v).toBeLessThanOrEqual(7);
      const f = a.range(-1, 1);
      expect(f).toBeGreaterThanOrEqual(-1);
      expect(f).toBeLessThan(1);
    }
  });
});

describe("math", () => {
  it("clamps", () => {
    expect(clamp(5, 0, 3)).toBe(3);
    expect(clamp(-1, 0, 3)).toBe(0);
  });

  it("approaches the same way whatever the frame size", () => {
    let a = 0;
    for (let i = 0; i < 60; i++) a = approach(a, 100, 0.1, 1 / 60);
    let b = 0;
    for (let i = 0; i < 30; i++) b = approach(b, 100, 0.1, 1 / 30);
    expect(a).toBeCloseTo(90);
    expect(b).toBeCloseTo(90);
  });

  it("detects circle overlap", () => {
    expect(circlesOverlap({ x: 0, y: 0, r: 5 }, { x: 9, y: 0, r: 5 })).toBe(true);
    expect(circlesOverlap({ x: 0, y: 0, r: 5 }, { x: 10, y: 0, r: 5 })).toBe(false);
  });
});
