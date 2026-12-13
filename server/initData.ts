/**
 * tma-game-starter
 * Copyright (c) 2026 Çağatay Lüleci (cagatyllc)
 * Licensed under the MIT License. See LICENSE in the project root.
 *
 * Checks Telegram Mini App initData on the server.
 *
 * Telegram signs initData with a key derived from the bot token:
 *   secret = HMAC_SHA256(key: "WebAppData", data: botToken)
 *   hash   = hex(HMAC_SHA256(key: secret, data: dataCheckString))
 * where dataCheckString is every field except "hash", as "key=value",
 * sorted by key and joined with "\n".
 *
 * Never trust initDataUnsafe on the client for anything that matters.
 */

import { createHmac, timingSafeEqual } from "node:crypto";

export interface TelegramUser {
  id: number;
  first_name: string;
  last_name?: string;
  username?: string;
  language_code?: string;
  is_premium?: boolean;
  photo_url?: string;
}

export interface InitData {
  user: TelegramUser;
  authDate: number;
  queryId?: string;
  startParam?: string;
}

export type InitDataError = "MISSING" | "NO_HASH" | "BAD_HASH" | "EXPIRED" | "NO_USER" | "BAD_USER";

export type InitDataResult = { ok: true; data: InitData } | { ok: false; error: InitDataError };

export interface ValidateOptions {
  /** Reject initData older than this. Telegram keeps it for the whole session, so give it hours, not seconds. */
  maxAgeSeconds?: number;
  /** Current time in seconds, for tests. */
  now?: number;
}

function secretKey(botToken: string): Buffer {
  return createHmac("sha256", "WebAppData").update(botToken).digest();
}

export function dataCheckString(params: URLSearchParams): string {
  return [...params.entries()]
    .filter(([key]) => key !== "hash")
    .map(([key, value]) => `${key}=${value}`)
    .sort()
    .join("\n");
}

export function validateInitData(raw: string, botToken: string, options: ValidateOptions = {}): InitDataResult {
  const { maxAgeSeconds = 24 * 60 * 60, now = Math.floor(Date.now() / 1000) } = options;
  if (!raw) return { ok: false, error: "MISSING" };

  const params = new URLSearchParams(raw);
  const hash = params.get("hash");
  if (!hash || !/^[0-9a-f]{64}$/i.test(hash)) return { ok: false, error: "NO_HASH" };

  const expected = createHmac("sha256", secretKey(botToken)).update(dataCheckString(params)).digest();
  const given = Buffer.from(hash, "hex");
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
    return { ok: false, error: "BAD_HASH" };
  }

  const authDate = Number(params.get("auth_date"));
  if (!Number.isFinite(authDate) || now - authDate > maxAgeSeconds) {
    return { ok: false, error: "EXPIRED" };
  }

  const userJson = params.get("user");
  if (!userJson) return { ok: false, error: "NO_USER" };
  let user: TelegramUser;
  try {
    user = JSON.parse(userJson) as TelegramUser;
  } catch {
    return { ok: false, error: "BAD_USER" };
  }
  if (!Number.isSafeInteger(user.id) || typeof user.first_name !== "string") {
    return { ok: false, error: "BAD_USER" };
  }

  return {
    ok: true,
    data: {
      user,
      authDate,
      queryId: params.get("query_id") ?? undefined,
      startParam: params.get("start_param") ?? undefined,
    },
  };
}

/**
 * Builds signed initData the way Telegram does. Meant for tests and local
 * tools; production initData always comes from Telegram.
 */
export function signInitData(fields: Record<string, string>, botToken: string): string {
  const params = new URLSearchParams(fields);
  const hash = createHmac("sha256", secretKey(botToken)).update(dataCheckString(params)).digest("hex");
  params.set("hash", hash);
  return params.toString();
}

export function displayName(user: TelegramUser): string {
  const full = [user.first_name, user.last_name].filter(Boolean).join(" ").trim();
  return (full || user.username || `Player ${user.id}`).slice(0, 32);
}
