/**
 * tma-game-starter
 * Copyright (c) 2026 Çağatay Lüleci (cagatyllc)
 * Licensed under the MIT License. See LICENSE in the project root.
 */

import { describe, expect, it } from "vitest";
import { createSim, revive, score, stepSim, type Sim } from "../src/game/sim";
import { checkRun } from "../src/shared/score";

const DT = 1 / 60;

function play(sim: Sim, seconds: number, targetX: number | null = null) {
  const events = [];
  for (let i = 0; i < Math.round(seconds / DT) && sim.state === "running"; i++) {
    events.push(...stepSim(sim, DT, { targetX }));
  }
  return events;
}

describe("sim", () => {
  it("is deterministic for a seed", () => {
    const a = createSim(390, 844, 99);
    const b = createSim(390, 844, 99);
    play(a, 20, 120);
    play(b, 20, 120);
    expect(a.elapsed).toBe(b.elapsed);
    expect(a.rocks.map((r) => [r.x, r.y])).toEqual(b.rocks.map((r) => [r.x, r.y]));
    expect(score(a)).toBe(score(b));
  });

  it("moves the ship toward the finger and keeps it on screen", () => {
    const sim = createSim(390, 844, 1);
    sim.nextRockIn = 999;
    play(sim, 1, 5_000);
    expect(sim.ship.x).toBeCloseTo(390 - sim.ship.r, 0);
    play(sim, 1, -5_000);
    expect(sim.ship.x).toBeCloseTo(sim.ship.r, 0);
  });

  it("crashes when a rock hits the ship", () => {
    const sim = createSim(390, 844, 1);
    sim.nextRockIn = 999;
    sim.nextShardIn = 999;
    sim.rocks.push({ id: 1, x: sim.ship.x, y: sim.ship.y - 40, r: 20, vx: 0, vy: 300, angle: 0, spin: 0, shape: 1, passed: false });
    const events = play(sim, 1);
    expect(sim.state).toBe("crashed");
    expect(events.at(-1)?.type).toBe("crash");
  });

  it("collects shards and scores them", () => {
    const sim = createSim(390, 844, 1);
    sim.nextRockIn = 999;
    sim.nextShardIn = 999;
    sim.shards.push({ id: 1, x: sim.ship.x, y: sim.ship.y - 50, r: 10, vy: 200, phase: 0 });
    const events = play(sim, 1);
    expect(events.some((e) => e.type === "shard")).toBe(true);
    expect(sim.shardsCollected).toBe(1);
    expect(score(sim)).toBe(10 + 25);
  });

  it("reports near misses", () => {
    const sim = createSim(390, 844, 1);
    sim.nextRockIn = 999;
    sim.rocks.push({ id: 1, x: sim.ship.x + 45, y: sim.ship.y - 60, r: 20, vx: 0, vy: 300, angle: 0, spin: 0, shape: 1, passed: false });
    expect(play(sim, 1).some((e) => e.type === "near-miss")).toBe(true);
  });

  it("revives with a shield and room around the ship", () => {
    const sim = createSim(390, 844, 1);
    sim.state = "crashed";
    sim.rocks.push({ id: 1, x: sim.ship.x, y: sim.ship.y, r: 20, vx: 0, vy: 0, angle: 0, spin: 0, shape: 1, passed: false });
    revive(sim);
    expect(sim.state).toBe("running");
    expect(sim.rocks).toHaveLength(0);
    expect(sim.shield).toBeGreaterThan(0);
    expect(sim.revivesUsed).toBe(1);
  });

  it("produces results the server accepts", () => {
    // Play many seeded runs with a wandering finger; every result must pass the server check.
    for (let seed = 1; seed <= 25; seed++) {
      const sim = createSim(390, 844, seed);
      let t = 0;
      while (sim.state === "running" && t < 120) {
        stepSim(sim, DT, { targetX: 195 + Math.sin(t * 1.7 + seed) * 170 });
        t += DT;
      }
      const durationMs = Math.floor(sim.elapsed * 1000);
      const result = { score: score(sim), durationMs, shards: sim.shardsCollected };
      expect(checkRun(result, durationMs + 50)).toEqual({ ok: true });
    }
  });
});
