/**
 * tma-game-starter
 * Copyright (c) 2026 Çağatay Lüleci (cagatyllc)
 * Licensed under the MIT License. See LICENSE in the project root.
 *
 * Minimal Telegram Bot API client. Only the methods this starter calls.
 */

export type FetchLike = (url: string, init: { method: string; headers: Record<string, string>; body: string }) => Promise<{
  json(): Promise<unknown>;
}>;

export class BotApiError extends Error {
  constructor(
    readonly method: string,
    readonly description: string,
  ) {
    super(`Bot API ${method} failed: ${description}`);
  }
}

export interface BotApi {
  call<T>(method: string, params: Record<string, unknown>): Promise<T>;
}

export function createBotApi(token: string, fetchImpl: FetchLike = fetch as unknown as FetchLike): BotApi {
  return {
    async call<T>(method: string, params: Record<string, unknown>): Promise<T> {
      const res = await fetchImpl(`https://api.telegram.org/bot${token}/${method}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(params),
      });
      const data = (await res.json()) as { ok: boolean; result?: T; description?: string };
      if (!data.ok) throw new BotApiError(method, data.description ?? "unknown error");
      return data.result as T;
    },
  };
}
