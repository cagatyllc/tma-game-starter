/**
 * tma-game-starter
 * Copyright (c) 2026 Çağatay Lüleci (cagatyllc)
 * Licensed under the MIT License. See LICENSE in the project root.
 *
 * Fullscreen and safe areas. In fullscreen (Bot API 8.0+) the game draws
 * under the status bar and Telegram's own close and menu buttons, so the
 * HUD has to stay inside two insets added together:
 *   safeAreaInset        - the device: notch, home indicator
 *   contentSafeAreaInset - Telegram's controls on top of the app
 */

import type { Insets, WebApp } from "./types";
import type { TelegramContext } from "./webapp";

const ZERO: Insets = { top: 0, bottom: 0, left: 0, right: 0 };

export function combinedInsets(safe: Insets | undefined, content: Insets | undefined): Insets {
  const a = safe ?? ZERO;
  const b = content ?? ZERO;
  return {
    top: a.top + b.top,
    bottom: a.bottom + b.bottom,
    left: a.left + b.left,
    right: a.right + b.right,
  };
}

export function insetsToCssVars(insets: Insets): Record<string, string> {
  return {
    "--hud-top": `${insets.top}px`,
    "--hud-bottom": `${insets.bottom}px`,
    "--hud-left": `${insets.left}px`,
    "--hud-right": `${insets.right}px`,
  };
}

function applyInsets(app: WebApp, root: HTMLElement): void {
  const vars = insetsToCssVars(combinedInsets(app.safeAreaInset, app.contentSafeAreaInset));
  for (const [name, value] of Object.entries(vars)) root.style.setProperty(name, value);
  root.dataset.fullscreen = String(Boolean(app.isFullscreen));
}

/**
 * Everything a game wants on launch: expand to full height, stop the
 * swipe-down-to-close gesture (it fights with dragging), keep portrait,
 * and track the safe area.
 */
export function setupViewport(tg: TelegramContext, root: HTMLElement): void {
  const { app } = tg;
  app.expand();
  if (tg.supports("7.7")) app.disableVerticalSwipes?.();
  if (tg.supports("8.0")) {
    try {
      app.lockOrientation?.();
    } catch {
      // Some desktop clients refuse; portrait lock is only a nicety.
    }
  }

  const update = () => applyInsets(app, root);
  update();
  app.onEvent("safeAreaChanged", update);
  app.onEvent("contentSafeAreaChanged", update);
  app.onEvent("fullscreenChanged", update);
  app.onEvent("viewportChanged", update);
}

export function canFullscreen(tg: TelegramContext): boolean {
  return tg.supports("8.0") && typeof tg.app.requestFullscreen === "function";
}

export function toggleFullscreen(tg: TelegramContext): void {
  if (!canFullscreen(tg)) return;
  if (tg.app.isFullscreen) tg.app.exitFullscreen?.();
  else tg.app.requestFullscreen?.();
}
