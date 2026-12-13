/**
 * tma-game-starter
 * Copyright (c) 2026 Çağatay Lüleci (cagatyllc)
 * Licensed under the MIT License. See LICENSE in the project root.
 *
 * Request and response shapes for the game's HTTP API.
 */

export interface PlayerSummary {
  id: number;
  name: string;
  best: number;
  rank: number | null;
  revives: number;
}

export interface StartRunResponse {
  runId: string;
  seed: number;
}

export interface FinishRunRequest {
  score: number;
  durationMs: number;
  shards: number;
}

export interface FinishRunResponse {
  best: number;
  isNewBest: boolean;
  rank: number | null;
}

export interface LeaderboardEntry {
  rank: number;
  name: string;
  score: number;
  isYou: boolean;
}

export interface LeaderboardResponse {
  entries: LeaderboardEntry[];
  you: LeaderboardEntry | null;
}

export type ProductId = "revive" | "revive_pack";

export interface InvoiceResponse {
  url: string;
}

export interface ConsumeReviveResponse {
  revives: number;
}

export interface ApiError {
  error: string;
}
