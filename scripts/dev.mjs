/**
 * tma-game-starter
 * Copyright (c) 2026 Çağatay Lüleci (cagatyllc)
 * Licensed under the MIT License. See LICENSE in the project root.
 *
 * Runs the Vite dev server and the game server together.
 *
 *   npm run dev
 */

import { spawn } from "node:child_process";

const env = { ...process.env, STATIC_DIR: "" };
try {
  process.loadEnvFile();
  Object.assign(env, process.env, { STATIC_DIR: "" });
} catch {
  // No .env yet: play in the browser with fake users.
  env.DEV_AUTH ??= "1";
}

const run = (name, args) => {
  const child = spawn("npx", args, { env, stdio: ["ignore", "pipe", "pipe"], shell: process.platform === "win32" });
  const prefix = (line) => `\x1b[2m[${name}]\x1b[0m ${line}`;
  for (const stream of [child.stdout, child.stderr]) {
    stream.setEncoding("utf8");
    stream.on("data", (text) => {
      for (const line of text.split("\n")) if (line.trim()) console.log(prefix(line));
    });
  }
  return child;
};

const children = [run("server", ["tsx", "watch", "server/main.ts"]), run("client", ["vite"])];

const stop = () => {
  for (const child of children) child.kill();
  process.exit(0);
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
for (const child of children) child.on("exit", (code) => code && stop());
