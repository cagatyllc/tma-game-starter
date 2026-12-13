/**
 * tma-game-starter
 * Copyright (c) 2026 Çağatay Lüleci (cagatyllc)
 * Licensed under the MIT License. See LICENSE in the project root.
 *
 * Telegram sets --tg-theme-* CSS variables itself, but only for the keys
 * the client sends, and older clients send fewer. We map them onto our own
 * --app-* variables with sensible fallbacks so the CSS never has holes.
 */

import type { ThemeParams, WebApp } from "./types";

const FALLBACK: Required<Pick<ThemeParams, "bg_color" | "text_color" | "hint_color" | "button_color" | "button_text_color" | "secondary_bg_color">> = {
  bg_color: "#0d1117",
  text_color: "#e6edf3",
  hint_color: "#8b98b8",
  button_color: "#7F7FD5",
  button_text_color: "#ffffff",
  secondary_bg_color: "#161b2e",
};

export function themeToCssVars(theme: ThemeParams): Record<string, string> {
  const pick = <K extends keyof typeof FALLBACK>(key: K): string => theme[key] || FALLBACK[key];
  return {
    "--app-bg": pick("bg_color"),
    "--app-text": pick("text_color"),
    "--app-hint": pick("hint_color"),
    "--app-accent": pick("button_color"),
    "--app-accent-text": pick("button_text_color"),
    "--app-panel": theme.section_bg_color || pick("secondary_bg_color"),
    "--app-link": theme.link_color || pick("button_color"),
    "--app-danger": theme.destructive_text_color || "#ff7b72",
  };
}

export function applyTheme(app: WebApp, root: HTMLElement, gameBackground: string): () => void {
  const apply = () => {
    for (const [name, value] of Object.entries(themeToCssVars(app.themeParams))) {
      root.style.setProperty(name, value);
    }
    root.dataset.scheme = app.colorScheme;
    // The game itself is always dark; make Telegram's header and the area
    // under the app match it so there is no light strip in fullscreen.
    try {
      app.setHeaderColor(gameBackground);
      app.setBackgroundColor(gameBackground);
      app.setBottomBarColor?.(gameBackground);
    } catch {
      // Older clients only accept "bg_color"/"secondary_bg_color" keywords.
    }
  };
  apply();
  app.onEvent("themeChanged", apply);
  return () => app.offEvent("themeChanged", apply);
}
