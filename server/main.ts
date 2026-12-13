/**
 * tma-game-starter
 * Copyright (c) 2026 Çağatay Lüleci (cagatyllc)
 * Licensed under the MIT License. See LICENSE in the project root.
 *
 *   npm run dev:server   (development, reloads on change)
 *   npm start            (after npm run build)
 */

import { createServer } from "node:http";
import { createApp } from "./app.js";
import { createBotApi } from "./botApi.js";
import { loadConfig } from "./config.js";
import { JsonFileStore } from "./store.js";

// Read .env when there is one. Real deployments usually set variables directly.
try {
  process.loadEnvFile();
} catch {
  // No .env file, that's fine.
}

const config = loadConfig(process.env);
const store = await JsonFileStore.open(config.dataFile);
const bot = createBotApi(config.botToken);

const server = createServer(createApp({ ...config, store, bot }));
server.listen(config.port, () => {
  console.log(`Game server on http://localhost:${config.port}`);
  if (config.devAuth) console.log("DEV_AUTH is on: the game works in a normal browser tab.");
});

// Point the bot's webhook at this server when we know our public address.
if (config.botToken && config.publicUrl && config.webhookSecret) {
  bot
    .call("setWebhook", {
      url: `${config.publicUrl}/bot/webhook`,
      secret_token: config.webhookSecret,
      allowed_updates: ["message", "pre_checkout_query"],
    })
    .then(() => console.log(`Webhook set to ${config.publicUrl}/bot/webhook`))
    .catch((err: unknown) => console.error("Could not set the webhook:", err));
}

const shutdown = async () => {
  server.close();
  await store.flush();
  process.exit(0);
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
