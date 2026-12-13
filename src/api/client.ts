/**
 * tma-game-starter
 * Copyright (c) 2026 Çağatay Lüleci (cagatyllc)
 * Licensed under the MIT License. See LICENSE in the project root.
 *
 * Talks to the game server. Every request carries Telegram's initData in
 * the Authorization header; the server checks its signature before it
 * trusts who the player is.
 */

import type {
  ConsumeReviveResponse,
  FinishRunRequest,
  FinishRunResponse,
  InvoiceResponse,
  LeaderboardResponse,
  PlayerSummary,
  ProductId,
  StartRunResponse,
} from "../shared/api";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
  ) {
    super(`${status} ${code}`);
  }
}

export interface ApiClient {
  me(): Promise<PlayerSummary>;
  startRun(): Promise<StartRunResponse>;
  finishRun(runId: string, result: FinishRunRequest): Promise<FinishRunResponse>;
  leaderboard(limit?: number): Promise<LeaderboardResponse>;
  createInvoice(productId: ProductId): Promise<InvoiceResponse>;
  consumeRevive(): Promise<ConsumeReviveResponse>;
}

/**
 * @param auth "tma <initData>" inside Telegram. In the browser the server
 *             accepts "dev <id>:<name>" only when DEV_AUTH=1.
 */
export function createApiClient(auth: string, base = "/api", fetchImpl: typeof fetch = fetch): ApiClient {
  const call = async <T>(method: "GET" | "POST", path: string, body?: unknown): Promise<T> => {
    const res = await fetchImpl(base + path, {
      method,
      headers: {
        Authorization: auth,
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const data = (await res.json().catch(() => ({}))) as T & { error?: string };
    if (!res.ok) throw new ApiError(res.status, data.error ?? "UNKNOWN");
    return data;
  };

  return {
    me: () => call("GET", "/me"),
    startRun: () => call("POST", "/runs"),
    finishRun: (runId, result) => call("POST", `/runs/${encodeURIComponent(runId)}/finish`, result),
    leaderboard: (limit = 20) => call("GET", `/leaderboard?limit=${limit}`),
    createInvoice: (productId) => call("POST", "/invoice", { productId }),
    consumeRevive: () => call("POST", "/revives/consume"),
  };
}
