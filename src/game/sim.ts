/**
 * tma-game-starter
 * Copyright (c) 2026 Çağatay Lüleci (cagatyllc)
 * Licensed under the MIT License. See LICENSE in the project root.
 *
 * The sample game, "Drift": steer a ship through falling debris and pick up
 * shards. This file is the whole simulation and has no DOM in it, so it can
 * be unit tested and replaced with your own game without touching the
 * Telegram plumbing around it.
 */

import { approach, circlesOverlap, clamp } from "../engine/math";
import { createRng, type Rng } from "../engine/rng";
import { SHARD_MIN_INTERVAL_MS, computeScore } from "../shared/score";

export interface Ship {
  x: number;
  y: number;
  /** Hitbox radius. Smaller than the sprite on purpose: near misses feel fair. */
  r: number;
  /** Horizontal speed, used to tilt the sprite. */
  vx: number;
}

export interface Rock {
  id: number;
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  angle: number;
  spin: number;
  /** Seed for the rock's outline, so the renderer draws the same shape every frame. */
  shape: number;
  passed: boolean;
}

export interface Shard {
  id: number;
  x: number;
  y: number;
  r: number;
  vy: number;
  phase: number;
}

export type SimEvent =
  | { type: "shard"; x: number; y: number }
  | { type: "near-miss"; x: number; y: number }
  | { type: "crash"; x: number; y: number };

export interface Sim {
  width: number;
  height: number;
  rng: Rng;
  ship: Ship;
  rocks: Rock[];
  shards: Shard[];
  /** Seconds survived in this run, revives included. */
  elapsed: number;
  shardsCollected: number;
  state: "running" | "crashed";
  /** Seconds of invulnerability left, after a revive. */
  shield: number;
  revivesUsed: number;
  nextRockIn: number;
  nextShardIn: number;
  nextId: number;
}

export interface SimInput {
  /** Where the player wants the ship, in pixels, or null to hold position. */
  targetX: number | null;
}

const SHIP_RADIUS = 13;
const NEAR_MISS_GAP = 26;
const REVIVE_SHIELD = 2.5;
const REVIVE_CLEAR_RADIUS = 170;

export function shipBaseline(height: number): number {
  return height - Math.max(110, height * 0.2);
}

export function createSim(width: number, height: number, seed: number): Sim {
  return {
    width,
    height,
    rng: createRng(seed),
    ship: { x: width / 2, y: shipBaseline(height), r: SHIP_RADIUS, vx: 0 },
    rocks: [],
    shards: [],
    elapsed: 0,
    shardsCollected: 0,
    state: "running",
    shield: 0,
    revivesUsed: 0,
    nextRockIn: 0.6,
    nextShardIn: 1.5,
    nextId: 1,
  };
}

/** Difficulty grows smoothly with time: 1 at the start, 2 after 40 seconds. */
export const difficulty = (elapsed: number): number => 1 + elapsed / 40;

export function durationMs(sim: Sim): number {
  return Math.floor(sim.elapsed * 1000);
}

export function score(sim: Sim): number {
  return computeScore(durationMs(sim), sim.shardsCollected);
}

export function resizeSim(sim: Sim, width: number, height: number): void {
  sim.width = width;
  sim.height = height;
  sim.ship.y = shipBaseline(height);
  sim.ship.x = clamp(sim.ship.x, sim.ship.r, width - sim.ship.r);
}

function spawnRock(sim: Sim): void {
  const { rng, width, height } = sim;
  const d = difficulty(sim.elapsed);
  const r = rng.range(12, 30) * Math.min(width / 390, 1.4);
  sim.rocks.push({
    id: sim.nextId++,
    x: rng.range(r, width - r),
    y: -r,
    r,
    vx: rng.range(-18, 18),
    vy: height * rng.range(0.28, 0.42) * Math.pow(d, 0.8),
    angle: rng.range(0, Math.PI * 2),
    spin: rng.range(-2, 2),
    shape: rng.int(0, 0xffff),
    passed: false,
  });
}

function spawnShard(sim: Sim): void {
  const { rng, width, height } = sim;
  sim.shards.push({
    id: sim.nextId++,
    x: rng.range(24, width - 24),
    y: -12,
    r: 10,
    vy: height * 0.25,
    phase: rng.range(0, Math.PI * 2),
  });
}

export function stepSim(sim: Sim, dt: number, input: SimInput): SimEvent[] {
  const events: SimEvent[] = [];
  if (sim.state !== "running") return events;

  sim.elapsed += dt;
  sim.shield = Math.max(0, sim.shield - dt);

  // Ship
  const ship = sim.ship;
  const prevX = ship.x;
  if (input.targetX !== null) {
    const target = clamp(input.targetX, ship.r, sim.width - ship.r);
    ship.x = approach(ship.x, target, 0.00002, dt);
  }
  ship.vx = (ship.x - prevX) / dt;

  // Spawning
  sim.nextRockIn -= dt;
  if (sim.nextRockIn <= 0) {
    spawnRock(sim);
    sim.nextRockIn = Math.max(0.22, 0.75 / difficulty(sim.elapsed)) * sim.rng.range(0.7, 1.3);
  }
  sim.nextShardIn -= dt;
  if (sim.nextShardIn <= 0) {
    spawnShard(sim);
    sim.nextShardIn = Math.max(SHARD_MIN_INTERVAL_MS / 1000, sim.rng.range(1.2, 2.4));
  }

  // Rocks
  for (const rock of sim.rocks) {
    rock.x += rock.vx * dt;
    rock.y += rock.vy * dt;
    rock.angle += rock.spin * dt;

    if (sim.shield === 0 && circlesOverlap(ship, rock)) {
      sim.state = "crashed";
      events.push({ type: "crash", x: ship.x, y: ship.y });
      return events;
    }
    if (!rock.passed && rock.y > ship.y) {
      rock.passed = true;
      const gap = Math.abs(rock.x - ship.x) - rock.r - ship.r;
      if (gap < NEAR_MISS_GAP) events.push({ type: "near-miss", x: rock.x, y: rock.y });
    }
  }
  sim.rocks = sim.rocks.filter((r) => r.y - r.r < sim.height);

  // Shards
  for (const shard of sim.shards) {
    shard.y += shard.vy * dt;
    if (circlesOverlap(ship, shard)) {
      shard.y = Infinity;
      sim.shardsCollected++;
      events.push({ type: "shard", x: shard.x, y: ship.y });
    }
  }
  sim.shards = sim.shards.filter((s) => s.y - s.r < sim.height);

  return events;
}

/** Brings a crashed ship back with a short shield and some room to breathe. */
export function revive(sim: Sim): void {
  if (sim.state !== "crashed") return;
  const { ship } = sim;
  sim.rocks = sim.rocks.filter((r) => Math.hypot(r.x - ship.x, r.y - ship.y) > REVIVE_CLEAR_RADIUS);
  sim.state = "running";
  sim.shield = REVIVE_SHIELD;
  sim.revivesUsed++;
}
