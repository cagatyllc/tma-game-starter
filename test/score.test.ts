/**
 * tma-game-starter
 * Copyright (c) 2026 Çağatay Lüleci (cagatyllc)
 * Licensed under the MIT License. See LICENSE in the project root.
 */

import { describe, expect, it } from "vitest";
import { SHARD_POINTS, checkRun, computeScore } from "../src/shared/score";

const run = (durationMs: number, shards: number) => ({ score: computeScore(durationMs, shards), durationMs, shards });

describe("computeScore", () => {
  it("gives a point per tenth of a second plus shard points", () => {
    expect(computeScore(0, 0)).toBe(0);
    expect(computeScore(1_099, 0)).toBe(10);
    expect(computeScore(12_000, 3)).toBe(120 + 3 * SHARD_POINTS);
  });
});

describe("checkRun", () => {
  it("accepts an honest run", () => {
    expect(checkRun(run(30_000, 12), 31_000)).toEqual({ ok: true });
  });

  it("allows a run shorter than the time the server saw (menus, payments)", () => {
    expect(checkRun(run(10_000, 2), 120_000)).toEqual({ ok: true });
  });

  it("rejects a run longer than real time", () => {
    expect(checkRun(run(60_000, 0), 20_000)).toEqual({ ok: false, reason: "LONGER_THAN_REAL_TIME" });
  });

  it("rejects a score that doesn't match the run", () => {
    expect(checkRun({ score: 99_999, durationMs: 10_000, shards: 2 }, 11_000)).toEqual({
      ok: false,
      reason: "SCORE_MISMATCH",
    });
  });

  it("rejects more shards than the game can spawn", () => {
    expect(checkRun(run(8_000, 40), 9_000)).toEqual({ ok: false, reason: "TOO_MANY_SHARDS" });
  });

  it("rejects junk", () => {
    expect(checkRun({ score: -1, durationMs: 5_000, shards: 0 }, 6_000).ok).toBe(false);
    expect(checkRun({ score: 1.5, durationMs: 5_000, shards: 0 }, 6_000).ok).toBe(false);
    expect(checkRun({ score: "9" as unknown as number, durationMs: 5_000, shards: 0 }, 6_000)).toEqual({
      ok: false,
      reason: "BAD_NUMBERS",
    });
    expect(checkRun(run(200, 0), 1_000)).toEqual({ ok: false, reason: "TOO_SHORT" });
  });
});
