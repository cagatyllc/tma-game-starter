/**
 * tma-game-starter
 * Copyright (c) 2026 Çağatay Lüleci (cagatyllc)
 * Licensed under the MIT License. See LICENSE in the project root.
 */

import { defineConfig } from "vite";

export default defineConfig({
  server: {
    port: 5173,
    // Telegram opens the app through a public HTTPS tunnel, so the dev
    // server has to accept whatever host name the tunnel gives it.
    allowedHosts: true,
    proxy: {
      "/api": "http://localhost:8787",
      "/bot": "http://localhost:8787",
    },
  },
  build: {
    target: "es2022",
    sourcemap: true,
  },
});
