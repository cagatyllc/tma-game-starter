/**
 * tma-game-starter
 * Copyright (c) 2026 Çağatay Lüleci (cagatyllc)
 * Licensed under the MIT License. See LICENSE in the project root.
 *
 * A stand-in for Telegram.WebApp so the game runs in a normal browser tab
 * during development. Haptics are logged, cloud storage uses localStorage
 * and payments resolve as "paid" after a confirm() dialog.
 */

import type { CloudStorage, InvoiceStatus, WebApp, WebAppEvent } from "./types";

function localCloud(): CloudStorage {
  const prefix = "tma-mock:";
  return {
    setItem(key, value, cb) {
      localStorage.setItem(prefix + key, value);
      cb?.(null, true);
    },
    getItem(key, cb) {
      cb(null, localStorage.getItem(prefix + key) ?? "");
    },
    removeItem(key, cb) {
      localStorage.removeItem(prefix + key);
      cb?.(null, true);
    },
  };
}

export function createMockWebApp(): WebApp {
  const listeners = new Map<WebAppEvent, Set<(...args: never[]) => void>>();
  const emit = (event: WebAppEvent, ...args: unknown[]) =>
    listeners.get(event)?.forEach((cb) => (cb as (...a: unknown[]) => void)(...args));
  const backClicks = new Set<() => void>();
  const log = (...args: unknown[]) => console.debug("[tma mock]", ...args);

  const app: WebApp = {
    initData: "",
    initDataUnsafe: { user: { id: 1, first_name: "Developer", username: "dev" } },
    version: "9.0",
    platform: "browser-mock",
    colorScheme: "dark",
    themeParams: {
      bg_color: "#0d1117",
      text_color: "#e6edf3",
      hint_color: "#8b98b8",
      link_color: "#86A8E7",
      button_color: "#7F7FD5",
      button_text_color: "#ffffff",
      secondary_bg_color: "#161b2e",
    },
    isExpanded: true,
    isFullscreen: false,
    safeAreaInset: { top: 0, bottom: 0, left: 0, right: 0 },
    contentSafeAreaInset: { top: 0, bottom: 0, left: 0, right: 0 },
    HapticFeedback: {
      impactOccurred: (style) => log("haptic impact", style),
      notificationOccurred: (type) => log("haptic notification", type),
      selectionChanged: () => log("haptic selection"),
    },
    CloudStorage: localCloud(),
    BackButton: {
      isVisible: false,
      show() {
        this.isVisible = true;
        log("back button shown");
      },
      hide() {
        this.isVisible = false;
      },
      onClick: (cb) => backClicks.add(cb),
      offClick: (cb) => backClicks.delete(cb),
    },
    isVersionAtLeast: () => true,
    ready: () => log("ready"),
    expand: () => {},
    close: () => log("close"),
    requestFullscreen() {
      void document.documentElement.requestFullscreen?.().then(() => {
        app.isFullscreen = true;
        emit("fullscreenChanged");
      });
    },
    exitFullscreen() {
      void document.exitFullscreen?.().then(() => {
        app.isFullscreen = false;
        emit("fullscreenChanged");
      });
    },
    lockOrientation: () => {},
    disableVerticalSwipes: () => {},
    setHeaderColor: () => {},
    setBackgroundColor: () => {},
    setBottomBarColor: () => {},
    openInvoice(url, cb) {
      const status: InvoiceStatus = confirm(`Mock payment:\n${url}\n\nPay?`) ? "paid" : "cancelled";
      setTimeout(() => cb?.(status), 300);
    },
    openTelegramLink: (url) => window.open(url, "_blank"),
    onEvent(event, cb) {
      if (!listeners.has(event)) listeners.set(event, new Set());
      listeners.get(event)!.add(cb);
    },
    offEvent(event, cb) {
      listeners.get(event)?.delete(cb);
    },
  };

  // Escape acts as Telegram's back button in the browser.
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && app.BackButton.isVisible) backClicks.forEach((cb) => cb());
  });

  return app;
}
