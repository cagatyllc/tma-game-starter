/**
 * tma-game-starter
 * Copyright (c) 2026 Çağatay Lüleci (cagatyllc)
 * Licensed under the MIT License. See LICENSE in the project root.
 *
 * HTTP API for the game, on plain node:http. No framework, so it is easy to
 * read and to port to Express, Fastify, Hono or a serverless function.
 *
 *   GET  /api/health
 *   GET  /api/me
 *   POST /api/runs                 start a run, get a seed
 *   POST /api/runs/:id/finish      submit the result (again after a revive)
 *   GET  /api/leaderboard?limit=20
 *   POST /api/invoice              { productId } -> Telegram Stars invoice link
 *   POST /api/revives/consume
 *   POST /bot/webhook              Telegram updates
 */

import { randomBytes, timingSafeEqual } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import type {
  FinishRunRequest,
  FinishRunResponse,
  LeaderboardEntry,
  LeaderboardResponse,
  PlayerSummary,
} from "../src/shared/api.js";
import { checkRun } from "../src/shared/score.js";
import type { BotApi } from "./botApi.js";
import { displayName, validateInitData, type TelegramUser } from "./initData.js";
import { PRODUCTS, encodePayload, isProductId } from "./products.js";
import { createRateLimiter } from "./rateLimit.js";
import { serveStatic } from "./static.js";
import type { Store } from "./store.js";
import { handleUpdate, type Update } from "./webhook.js";

export interface AppDeps {
  store: Store;
  bot: BotApi;
  botToken: string;
  webhookSecret: string;
  devAuth: boolean;
  publicUrl: string | null;
  staticDir: string | null;
  now?: () => number;
}

const MAX_BODY = 16 * 1024;

class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
  ) {
    super(code);
  }
}

function send(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(JSON.stringify(body));
}

async function readJson<T>(req: IncomingMessage): Promise<T> {
  let size = 0;
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    size += (chunk as Buffer).length;
    if (size > MAX_BODY) throw new HttpError(413, "BODY_TOO_LARGE");
    chunks.push(chunk as Buffer);
  }
  if (size === 0) return {} as T;
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8")) as T;
  } catch {
    throw new HttpError(400, "BAD_JSON");
  }
}

function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export function createApp(deps: AppDeps) {
  const { store, bot } = deps;
  const now = deps.now ?? Date.now;
  const limit = createRateLimiter({}, now);

  function authenticate(req: IncomingMessage): TelegramUser {
    const header = req.headers.authorization ?? "";
    const [scheme, ...rest] = header.split(" ");
    const value = rest.join(" ");

    if (scheme === "tma" && deps.botToken) {
      const result = validateInitData(value, deps.botToken, { now: Math.floor(now() / 1000) });
      if (!result.ok) throw new HttpError(401, `INIT_DATA_${result.error}`);
      return result.data.user;
    }
    if (scheme === "dev" && deps.devAuth) {
      const match = /^(\d{1,15}):(.{1,32})$/.exec(value);
      if (!match) throw new HttpError(401, "BAD_DEV_AUTH");
      return { id: Number(match[1]), first_name: match[2] ?? "Developer" };
    }
    throw new HttpError(401, "UNAUTHORIZED");
  }

  async function summary(user: TelegramUser): Promise<PlayerSummary> {
    const p = await store.touchPlayer(user.id, displayName(user));
    return { id: p.id, name: p.name, best: p.best, rank: await store.rankOf(p.id), revives: p.revives };
  }

  async function route(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const url = new URL(req.url ?? "/", "http://localhost");
    const path = url.pathname;
    const method = req.method ?? "GET";

    if (path === "/bot/webhook" && method === "POST") {
      const token = String(req.headers["x-telegram-bot-api-secret-token"] ?? "");
      if (!deps.webhookSecret || !safeEqual(token, deps.webhookSecret)) throw new HttpError(401, "BAD_SECRET");
      const update = await readJson<Update>(req);
      await handleUpdate(update, { store, bot, publicUrl: deps.publicUrl, now });
      return send(res, 200, { ok: true });
    }

    if (!path.startsWith("/api/")) {
      if (deps.staticDir && (method === "GET" || method === "HEAD")) {
        return serveStatic(deps.staticDir, path, req, res);
      }
      throw new HttpError(404, "NOT_FOUND");
    }

    if (path === "/api/health") return send(res, 200, { ok: true });

    const user = authenticate(req);
    if (method === "POST" && !limit(String(user.id))) throw new HttpError(429, "SLOW_DOWN");

    if (path === "/api/me" && method === "GET") {
      return send(res, 200, await summary(user));
    }

    if (path === "/api/runs" && method === "POST") {
      await store.touchPlayer(user.id, displayName(user));
      const run = {
        id: randomBytes(12).toString("base64url"),
        userId: user.id,
        seed: randomBytes(4).readUInt32LE(0),
        startedAt: now(),
        durationMs: 0,
      };
      await store.createRun(run);
      return send(res, 200, { runId: run.id, seed: run.seed });
    }

    const finish = /^\/api\/runs\/([\w-]{1,64})\/finish$/.exec(path);
    if (finish && method === "POST") {
      const run = await store.getRun(finish[1] ?? "");
      if (!run || run.userId !== user.id) throw new HttpError(404, "RUN_NOT_FOUND");
      const body = await readJson<FinishRunRequest>(req);
      const check = checkRun(body, now() - run.startedAt);
      if (!check.ok) throw new HttpError(422, check.reason);
      // A revive continues the same run, so a later result must be longer.
      if (body.durationMs <= run.durationMs) throw new HttpError(409, "ALREADY_SUBMITTED");
      run.durationMs = body.durationMs;
      await store.saveRun(run);

      const player = await store.touchPlayer(user.id, displayName(user));
      const isNewBest = body.score > player.best;
      if (isNewBest) {
        player.best = body.score;
        player.bestAt = now();
        await store.savePlayer(player);
      }
      const response: FinishRunResponse = { best: player.best, isNewBest, rank: await store.rankOf(user.id) };
      return send(res, 200, response);
    }

    if (path === "/api/leaderboard" && method === "GET") {
      const n = Math.min(Math.max(Number(url.searchParams.get("limit")) || 20, 1), 100);
      const top = await store.topPlayers(n);
      const entries: LeaderboardEntry[] = top.map((p, i) => ({
        rank: i + 1,
        name: p.name,
        score: p.best,
        isYou: p.id === user.id,
      }));
      const me = await store.getPlayer(user.id);
      const rank = await store.rankOf(user.id);
      const body: LeaderboardResponse = {
        entries,
        you: me && rank ? { rank, name: me.name, score: me.best, isYou: true } : null,
      };
      return send(res, 200, body);
    }

    if (path === "/api/invoice" && method === "POST") {
      const { productId } = await readJson<{ productId?: unknown }>(req);
      if (!isProductId(productId)) throw new HttpError(400, "UNKNOWN_PRODUCT");
      const product = PRODUCTS[productId];
      // Stars invoices: currency XTR, no provider token, exactly one price.
      const url = await bot.call<string>("createInvoiceLink", {
        title: product.title,
        description: product.description,
        payload: encodePayload(productId, user.id),
        currency: "XTR",
        prices: [{ label: product.title, amount: product.stars }],
      });
      return send(res, 200, { url });
    }

    if (path === "/api/revives/consume" && method === "POST") {
      const player = await store.touchPlayer(user.id, displayName(user));
      if (player.revives < 1) throw new HttpError(409, "NO_REVIVES");
      player.revives -= 1;
      await store.savePlayer(player);
      return send(res, 200, { revives: player.revives });
    }

    throw new HttpError(404, "NOT_FOUND");
  }

  return async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    try {
      await route(req, res);
    } catch (err) {
      if (err instanceof HttpError) return send(res, err.status, { error: err.code });
      console.error(err);
      send(res, 500, { error: "INTERNAL" });
    }
  };
}
