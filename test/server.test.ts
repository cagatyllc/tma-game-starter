/**
 * tma-game-starter
 * Copyright (c) 2026 Çağatay Lüleci (cagatyllc)
 * Licensed under the MIT License. See LICENSE in the project root.
 */

import { mkdtemp, readFile, rm } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../server/app";
import type { BotApi } from "../server/botApi";
import { loadConfig } from "../server/config";
import { signInitData } from "../server/initData";
import { JsonFileStore, MemoryStore } from "../server/store";
import { computeScore } from "../src/shared/score";

const TOKEN = "777:server-test-token";
const SECRET = "hook_secret-1";

let clock = 1_765_600_000_000;
const now = () => clock;

let server: Server;
let base = "";
let store: MemoryStore;
let botCalls: Array<{ method: string; params: Record<string, unknown> }>;

const auth = (id: number, name = `User${id}`) =>
  `tma ${signInitData(
    { user: JSON.stringify({ id, first_name: name }), auth_date: String(Math.floor(clock / 1000)) },
    TOKEN,
  )}`;

async function api(method: string, path: string, { as = 1, body, headers = {} }: { as?: number | null; body?: unknown; headers?: Record<string, string> } = {}) {
  const res = await fetch(base + path, {
    method,
    headers: {
      ...(as === null ? {} : { Authorization: auth(as) }),
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, body: (await res.json().catch(() => null)) as Record<string, any> };
}

async function playRun(as: number, durationMs: number, shards = 0) {
  const { body: run } = await api("POST", "/api/runs", { as });
  clock += durationMs + 100;
  return api("POST", `/api/runs/${run.runId}/finish`, {
    as,
    body: { score: computeScore(durationMs, shards), durationMs, shards },
  });
}

beforeEach(async () => {
  store = new MemoryStore(now);
  botCalls = [];
  const bot: BotApi = {
    async call<T>(method: string, params: Record<string, unknown>) {
      botCalls.push({ method, params });
      return (method === "createInvoiceLink" ? "https://t.me/$invoice-link" : true) as T;
    },
  };
  server = createServer(
    createApp({
      store,
      bot,
      botToken: TOKEN,
      webhookSecret: SECRET,
      devAuth: false,
      publicUrl: "https://drift.example.com",
      staticDir: null,
      now,
    }),
  );
  await new Promise<void>((r) => server.listen(0, r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterEach(() => new Promise<void>((r) => server.close(() => r())));

describe("auth", () => {
  it("needs valid initData", async () => {
    expect((await api("GET", "/api/me", { as: null })).status).toBe(401);
    const forged = await api("GET", "/api/me", { as: null, headers: { Authorization: "tma user=%7B%7D&hash=" + "a".repeat(64) } });
    expect(forged).toEqual({ status: 401, body: { error: "INIT_DATA_BAD_HASH" } });
    expect((await api("GET", "/api/me", { as: null, headers: { Authorization: "dev 1:Dev" } })).status).toBe(401);
  });

  it("creates the player on first visit", async () => {
    const { status, body } = await api("GET", "/api/me", { as: 5 });
    expect(status).toBe(200);
    expect(body).toEqual({ id: 5, name: "User5", best: 0, rank: null, revives: 0 });
  });

  it("serves health without auth", async () => {
    expect((await api("GET", "/api/health", { as: null })).status).toBe(200);
  });
});

describe("runs and leaderboard", () => {
  it("records a best score and ranks players", async () => {
    const first = await playRun(1, 20_000, 5);
    expect(first.body).toEqual({ best: computeScore(20_000, 5), isNewBest: true, rank: 1 });
    await playRun(2, 40_000, 10);
    const worse = await playRun(1, 5_000);
    expect(worse.body).toMatchObject({ isNewBest: false, rank: 2 });

    const board = await api("GET", "/api/leaderboard?limit=10", { as: 1 });
    expect(board.body.entries).toEqual([
      { rank: 1, name: "User2", score: computeScore(40_000, 10), isYou: false },
      { rank: 2, name: "User1", score: computeScore(20_000, 5), isYou: true },
    ]);
    expect(board.body.you).toMatchObject({ rank: 2 });
  });

  it("rejects a run longer than the time since it started", async () => {
    const { body: run } = await api("POST", "/api/runs", { as: 1 });
    clock += 5_000;
    const res = await api("POST", `/api/runs/${run.runId}/finish`, {
      as: 1,
      body: { score: computeScore(60_000, 0), durationMs: 60_000, shards: 0 },
    });
    expect(res).toEqual({ status: 422, body: { error: "LONGER_THAN_REAL_TIME" } });
  });

  it("rejects replaying a result, but accepts a longer one after a revive", async () => {
    const { body: run } = await api("POST", "/api/runs", { as: 1 });
    clock += 30_000;
    const result = { score: computeScore(10_000, 1), durationMs: 10_000, shards: 1 };
    expect((await api("POST", `/api/runs/${run.runId}/finish`, { as: 1, body: result })).status).toBe(200);
    expect((await api("POST", `/api/runs/${run.runId}/finish`, { as: 1, body: result })).status).toBe(409);
    const revived = { score: computeScore(25_000, 3), durationMs: 25_000, shards: 3 };
    expect((await api("POST", `/api/runs/${run.runId}/finish`, { as: 1, body: revived })).body.best).toBe(revived.score);
  });

  it("won't let one player finish another player's run", async () => {
    const { body: run } = await api("POST", "/api/runs", { as: 1 });
    clock += 10_000;
    const res = await api("POST", `/api/runs/${run.runId}/finish`, {
      as: 2,
      body: { score: computeScore(5_000, 0), durationMs: 5_000, shards: 0 },
    });
    expect(res.status).toBe(404);
  });

  it("rate limits bursts of writes", async () => {
    const statuses = [];
    for (let i = 0; i < 25; i++) statuses.push((await api("POST", "/api/runs", { as: 9 })).status);
    expect(statuses).toContain(429);
  });
});

describe("Telegram Stars", () => {
  it("creates an XTR invoice tied to the player", async () => {
    const res = await api("POST", "/api/invoice", { as: 3, body: { productId: "revive" } });
    expect(res.body).toEqual({ url: "https://t.me/$invoice-link" });
    expect(botCalls[0]).toEqual({
      method: "createInvoiceLink",
      params: {
        title: "Revive",
        description: expect.any(String),
        payload: "revive:3",
        currency: "XTR",
        prices: [{ label: "Revive", amount: 3 }],
      },
    });
    expect((await api("POST", "/api/invoice", { as: 3, body: { productId: "gold" } })).status).toBe(400);
  });

  const webhook = (update: unknown, secret = SECRET) =>
    api("POST", "/bot/webhook", { as: null, body: update, headers: { "X-Telegram-Bot-Api-Secret-Token": secret } });

  it("refuses webhook calls without the secret", async () => {
    expect((await webhook({ update_id: 1 }, "wrong")).status).toBe(401);
  });

  it("approves a matching pre-checkout query and declines a wrong price", async () => {
    await webhook({
      update_id: 1,
      pre_checkout_query: { id: "q1", from: { id: 3 }, currency: "XTR", total_amount: 3, invoice_payload: "revive:3" },
    });
    await webhook({
      update_id: 2,
      pre_checkout_query: { id: "q2", from: { id: 3 }, currency: "XTR", total_amount: 1, invoice_payload: "revive:3" },
    });
    await webhook({
      update_id: 3,
      pre_checkout_query: { id: "q3", from: { id: 4 }, currency: "XTR", total_amount: 3, invoice_payload: "revive:3" },
    });
    expect(botCalls.map((c) => [c.params.pre_checkout_query_id, c.params.ok])).toEqual([
      ["q1", true],
      ["q2", false],
      ["q3", false],
    ]);
  });

  it("credits a payment once, even if Telegram delivers it twice", async () => {
    const paid = {
      update_id: 10,
      message: {
        chat: { id: 3 },
        from: { id: 3, first_name: "User3" },
        successful_payment: {
          currency: "XTR",
          total_amount: 12,
          invoice_payload: "revive_pack:3",
          telegram_payment_charge_id: "charge-1",
        },
      },
    };
    await webhook(paid);
    await webhook(paid);
    expect((await api("GET", "/api/me", { as: 3 })).body.revives).toBe(5);

    expect((await api("POST", "/api/revives/consume", { as: 3 })).body).toEqual({ revives: 4 });
    expect((await api("POST", "/api/revives/consume", { as: 4 })).body).toEqual({ error: "NO_REVIVES" });
  });

  it("answers /start with a button that opens the game", async () => {
    await webhook({ update_id: 20, message: { chat: { id: 8 }, text: "/start" } });
    expect(botCalls[0]?.method).toBe("sendMessage");
    expect(JSON.stringify(botCalls[0]?.params)).toContain('"web_app":{"url":"https://drift.example.com"}');
  });
});

describe("JsonFileStore", () => {
  it("survives a restart", async () => {
    const dir = await mkdtemp(join(tmpdir(), "tma-store-"));
    const file = join(dir, "db.json");
    try {
      const a = await JsonFileStore.open(file);
      const p = await a.touchPlayer(1, "Ada");
      await a.savePlayer({ ...p, best: 500, bestAt: 1 });
      await a.addPayment({ chargeId: "c1", userId: 1, productId: "revive", stars: 3, at: 1 });
      await a.flush();
      expect(JSON.parse(await readFile(file, "utf8")).players).toHaveLength(1);

      const b = await JsonFileStore.open(file);
      expect(await b.getPlayer(1)).toMatchObject({ name: "Ada", best: 500 });
      expect(await b.addPayment({ chargeId: "c1", userId: 1, productId: "revive", stars: 3, at: 2 })).toBe(false);
      await b.flush();
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});

describe("config", () => {
  it("refuses dev auth in production", () => {
    expect(() => loadConfig({ DEV_AUTH: "1", NODE_ENV: "production" })).toThrow(/Refusing/);
  });

  it("needs a bot token unless dev auth is on", () => {
    expect(() => loadConfig({})).toThrow(/BOT_TOKEN/);
    expect(loadConfig({ DEV_AUTH: "1" }).devAuth).toBe(true);
    expect(loadConfig({ BOT_TOKEN: "1:x", PUBLIC_URL: "https://a.b/" }).publicUrl).toBe("https://a.b");
  });

  it("checks the webhook secret's characters", () => {
    expect(() => loadConfig({ BOT_TOKEN: "1:x", WEBHOOK_SECRET: "has space" })).toThrow(/WEBHOOK_SECRET/);
  });
});
