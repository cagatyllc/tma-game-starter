/**
 * tma-game-starter
 * Copyright (c) 2026 Çağatay Lüleci (cagatyllc)
 * Licensed under the MIT License. See LICENSE in the project root.
 */

export interface Config {
  botToken: string;
  port: number;
  /** Public HTTPS address of this server, e.g. https://drift.example.com. */
  publicUrl: string | null;
  /** Sent by Telegram in X-Telegram-Bot-Api-Secret-Token on every webhook call. */
  webhookSecret: string;
  /** Accept "Authorization: dev <id>:<name>" so the game runs in a normal browser. */
  devAuth: boolean;
  dataFile: string;
  /** Folder with the built client to serve, or null to serve the API only. */
  staticDir: string | null;
}

export function loadConfig(env: Record<string, string | undefined>): Config {
  const devAuth = env.DEV_AUTH === "1";
  if (devAuth && env.NODE_ENV === "production") {
    throw new Error("DEV_AUTH=1 lets anyone pick any user id. Refusing to start with NODE_ENV=production.");
  }
  const botToken = env.BOT_TOKEN ?? "";
  if (!botToken && !devAuth) {
    throw new Error("BOT_TOKEN is not set. Get one from @BotFather, or set DEV_AUTH=1 for local play.");
  }
  const webhookSecret = env.WEBHOOK_SECRET ?? "";
  if (webhookSecret && !/^[A-Za-z0-9_-]{1,256}$/.test(webhookSecret)) {
    throw new Error("WEBHOOK_SECRET may only use A-Z, a-z, 0-9, _ and - (Telegram's rule).");
  }
  return {
    botToken,
    port: Number(env.PORT ?? 8787),
    publicUrl: env.PUBLIC_URL?.replace(/\/+$/, "") || null,
    webhookSecret,
    devAuth,
    dataFile: env.DATA_FILE ?? "data/db.json",
    staticDir: env.STATIC_DIR === "" ? null : (env.STATIC_DIR ?? "dist"),
  };
}
