/**
 * tma-game-starter
 * Copyright (c) 2026 Çağatay Lüleci (cagatyllc)
 * Licensed under the MIT License. See LICENSE in the project root.
 *
 * Game feel through the phone's motor. Each game moment maps to one
 * Telegram haptic, and everything goes quiet when the player turns
 * vibration off in settings.
 */

import type { WebApp } from "./types";

export interface Haptics {
  tap(): void;
  shard(): void;
  nearMiss(): void;
  crash(): void;
  newBest(): void;
}

export function createHaptics(
  app: Pick<WebApp, "HapticFeedback">,
  enabled: () => boolean,
  supported = true,
): Haptics {
  const fire = (fn: (h: WebApp["HapticFeedback"]) => void) => () => {
    if (!supported || !enabled()) return;
    try {
      fn(app.HapticFeedback);
    } catch {
      // Haptics are never worth crashing a frame over.
    }
  };
  return {
    tap: fire((h) => h.selectionChanged()),
    shard: fire((h) => h.impactOccurred("light")),
    nearMiss: fire((h) => h.impactOccurred("soft")),
    crash: fire((h) => h.notificationOccurred("error")),
    newBest: fire((h) => h.notificationOccurred("success")),
  };
}
