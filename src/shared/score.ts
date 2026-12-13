/**
 * tma-game-starter
 * Copyright (c) 2026 Çağatay Lüleci (cagatyllc)
 * Licensed under the MIT License. See LICENSE in the project root.
 *
 * Score rules shared by the game and the server. The client computes the
 * score with the same function the server uses to check it, so a submitted
 * score has to be consistent with the run that produced it.
 */

/** Points for every tenth of a second survived. */
export const POINTS_PER_TICK = 1;
export const TICK_MS = 100;
/** Points for each shard picked up. */
export const SHARD_POINTS = 25;
/**
 * The game never spawns shards faster than one every SHARD_MIN_INTERVAL_MS,
 * so a run can't hold more shards than its length allows (plus a little
 * slack for the shard that is already on screen when the run starts).
 */
export const SHARD_MIN_INTERVAL_MS = 800;
export const SHARD_SLACK = 2;

export const MIN_RUN_MS = 1_000;
export const MAX_RUN_MS = 60 * 60_000;
/** Allowed gap between the client's clock and the server's, per run. */
export const CLOCK_GRACE_MS = 2_000;

export function computeScore(durationMs: number, shards: number): number {
  return Math.floor(durationMs / TICK_MS) * POINTS_PER_TICK + shards * SHARD_POINTS;
}

export interface RunResult {
  score: number;
  durationMs: number;
  shards: number;
}

export type ScoreRejection =
  | "BAD_NUMBERS"
  | "TOO_SHORT"
  | "TOO_LONG"
  | "LONGER_THAN_REAL_TIME"
  | "TOO_MANY_SHARDS"
  | "SCORE_MISMATCH";

export type ScoreCheck = { ok: true } | { ok: false; reason: ScoreRejection };

const isCount = (n: unknown): n is number =>
  typeof n === "number" && Number.isInteger(n) && n >= 0;

/**
 * Checks a finished run.
 *
 * `serverElapsedMs` is how long the server saw the run last (from the moment
 * it handed out the run id until the result arrived). A run can be shorter
 * than that, because of menus or a payment screen, but never longer.
 */
export function checkRun(result: RunResult, serverElapsedMs: number): ScoreCheck {
  const { score, durationMs, shards } = result;
  if (!isCount(score) || !isCount(durationMs) || !isCount(shards)) {
    return { ok: false, reason: "BAD_NUMBERS" };
  }
  if (durationMs < MIN_RUN_MS) return { ok: false, reason: "TOO_SHORT" };
  if (durationMs > MAX_RUN_MS) return { ok: false, reason: "TOO_LONG" };
  if (durationMs > serverElapsedMs + CLOCK_GRACE_MS) {
    return { ok: false, reason: "LONGER_THAN_REAL_TIME" };
  }
  if (shards > Math.floor(durationMs / SHARD_MIN_INTERVAL_MS) + SHARD_SLACK) {
    return { ok: false, reason: "TOO_MANY_SHARDS" };
  }
  if (score !== computeScore(durationMs, shards)) {
    return { ok: false, reason: "SCORE_MISMATCH" };
  }
  return { ok: true };
}
