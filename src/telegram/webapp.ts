/**
 * tma-game-starter
 * Copyright (c) 2026 Çağatay Lüleci (cagatyllc)
 * Licensed under the MIT License. See LICENSE in the project root.
 */

import { createMockWebApp } from "./mock";
import type { WebApp } from "./types";

export interface TelegramContext {
  app: WebApp;
  /** False when running in a plain browser tab with the mock. */
  inTelegram: boolean;
  /** Safe check for a Bot API version, e.g. supports("8.0") for fullscreen. */
  supports(version: string): boolean;
}

export function connectTelegram(): TelegramContext {
  const real = window.Telegram?.WebApp;
  // telegram-web-app.js defines WebApp even in a normal browser; it only
  // carries initData when Telegram actually opened the page.
  const inTelegram = Boolean(real && real.initData);
  const app = inTelegram && real ? real : createMockWebApp();
  return {
    app,
    inTelegram,
    supports: (version) => {
      try {
        return app.isVersionAtLeast(version);
      } catch {
        return false;
      }
    },
  };
}
