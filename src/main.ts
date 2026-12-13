/**
 * tma-game-starter
 * Copyright (c) 2026 Çağatay Lüleci (cagatyllc)
 * Licensed under the MIT License. See LICENSE in the project root.
 *
 * App entry: connects Telegram, wires the screens and runs the game.
 */

import "./styles.css";
import { ApiError, createApiClient } from "./api/client";
import { randomSeed } from "./engine/rng";
import { Game } from "./game/game";
import { PALETTE } from "./game/render";
import type { PlayerSummary } from "./shared/api";
import { createHaptics } from "./telegram/haptics";
import { buyWithStars, retry } from "./telegram/payments";
import { cloudKeyValue, localKeyValue, type KeyValue } from "./telegram/storage";
import { applyTheme } from "./telegram/theme";
import { canFullscreen, setupViewport, toggleFullscreen } from "./telegram/viewport";
import { connectTelegram } from "./telegram/webapp";

const $ = <T extends HTMLElement = HTMLElement>(id: string): T => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`#${id} is missing from index.html`);
  return el as T;
};

interface Settings {
  haptics: boolean;
}

// ---------------------------------------------------------------- Telegram
const tg = connectTelegram();
const root = document.documentElement;
applyTheme(tg.app, root, PALETTE.void);
setupViewport(tg, root);

const storage: KeyValue =
  tg.inTelegram && tg.supports("6.9") ? cloudKeyValue(tg.app.CloudStorage) : localKeyValue(localStorage);

const user = tg.app.initDataUnsafe.user;
const api = createApiClient(
  tg.inTelegram ? `tma ${tg.app.initData}` : `dev ${user?.id ?? 1}:${user?.first_name ?? "Developer"}`,
);

let settings: Settings = { haptics: true };
const haptics = createHaptics(tg.app, () => settings.haptics, tg.supports("6.1"));

// ------------------------------------------------------------------- State
let player: PlayerSummary | null = null;
let localBest = 0;
let runId: string | null = null;
let busy = false;

const screens = { menu: $("menu"), over: $("over"), board: $("board") };
const hud = $("hud");

function show(name: keyof typeof screens | null): void {
  for (const [key, el] of Object.entries(screens)) el.hidden = key !== name;
  hud.hidden = name !== null;
  if (name === "board") tg.app.BackButton.show();
  else tg.app.BackButton.hide();
}

let toastTimer = 0;
function toast(text: string): void {
  const el = $("toast");
  el.textContent = text;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => (el.hidden = true), 2600);
}

const best = () => Math.max(localBest, player?.best ?? 0);

function renderMenu(): void {
  $("menu-best").textContent = String(best());
  $("offline").hidden = player !== null;
  const hapticsBtn = $("btn-haptics");
  hapticsBtn.textContent = `Vibration: ${settings.haptics ? "on" : "off"}`;
  hapticsBtn.setAttribute("aria-pressed", String(settings.haptics));
  const fs = $("btn-fullscreen");
  fs.hidden = !canFullscreen(tg);
  fs.textContent = tg.app.isFullscreen ? "Exit fullscreen" : "Fullscreen";
}

function renderReviveButton(): void {
  const btn = $<HTMLButtonElement>("btn-revive");
  btn.hidden = player === null;
  btn.textContent = player && player.revives > 0 ? `Revive (${player.revives} left)` : "Revive for ⭐ 3";
}

// -------------------------------------------------------------------- Game
const game = new Game($<HTMLCanvasElement>("game"), {
  onEvent(e) {
    if (e.type === "shard") haptics.shard();
    if (e.type === "near-miss") haptics.nearMiss();
    if (e.type === "crash") haptics.crash();
  },
  onScore(score, shards) {
    $("hud-score").textContent = String(score);
    $("hud-shards").textContent = String(shards);
  },
  onCrash(result) {
    void finishRun(result);
  },
});

async function startRun(): Promise<void> {
  if (busy) return;
  busy = true;
  haptics.tap();
  let seed = randomSeed();
  runId = null;
  if (player) {
    try {
      const run = await api.startRun();
      runId = run.runId;
      seed = run.seed;
    } catch {
      toast("Couldn't reach the server, this run won't be ranked.");
    }
  }
  game.start(seed);
  show(null);
  // Ask before closing in the middle of a run (swipe down, close button).
  tg.app.enableClosingConfirmation?.();
  busy = false;
}

async function finishRun(result: { score: number; durationMs: number; shards: number }): Promise<void> {
  tg.app.disableClosingConfirmation?.();
  $("over-score").textContent = String(result.score);
  $("over-rank").textContent = "";
  let isNewBest = result.score > best();
  localBest = Math.max(localBest, result.score);
  void storage.set("best", localBest).catch(() => {});

  renderReviveButton();
  show("over");

  if (player && runId) {
    try {
      const res = await api.finishRun(runId, result);
      isNewBest = res.isNewBest;
      player.best = res.best;
      player.rank = res.rank;
      if (res.rank) $("over-rank").textContent = `You are #${res.rank} on the leaderboard`;
    } catch (err) {
      if (err instanceof ApiError) toast(`Score not accepted (${err.code})`);
    }
  }
  $("over-badge").hidden = !isNewBest;
  if (isNewBest) haptics.newBest();
}

async function reviveRun(): Promise<void> {
  if (busy || !player) return;
  busy = true;
  const btn = $<HTMLButtonElement>("btn-revive");
  btn.disabled = true;
  try {
    if (player.revives === 0) {
      const status = await buyWithStars(api, tg.app, "revive");
      if (status !== "paid") {
        if (status === "failed") toast("Payment failed. You were not charged.");
        return;
      }
    }
    // The bot credits the revive when Telegram confirms the payment, which
    // can land a moment after the client hears "paid".
    const { revives } = await retry(() => api.consumeRevive());
    player.revives = revives;
    game.revive();
    show(null);
    tg.app.enableClosingConfirmation?.();
  } catch {
    toast("Couldn't revive. If you paid, the revive is saved for next time.");
  } finally {
    btn.disabled = false;
    busy = false;
  }
}

async function openBoard(): Promise<void> {
  haptics.tap();
  show("board");
  const list = $("board-list");
  list.replaceChildren();
  $("board-you").textContent = player ? "Loading…" : "The leaderboard needs the game server.";
  if (!player) return;
  try {
    const { entries, you } = await api.leaderboard(20);
    for (const entry of entries) {
      const li = document.createElement("li");
      li.className = entry.isYou ? "you" : "";
      const cells = [String(entry.rank), entry.name, String(entry.score)];
      ["rank", "name", "score"].forEach((cls, i) => {
        const span = document.createElement("span");
        span.className = cls;
        span.textContent = cells[i] ?? "";
        li.append(span);
      });
      list.append(li);
    }
    $("board-you").textContent =
      you && !entries.some((e) => e.isYou) ? `You: #${you.rank} with ${you.score}` : entries.length ? "" : "No scores yet. Be the first.";
  } catch {
    $("board-you").textContent = "Couldn't load the leaderboard.";
  }
}

function share(): void {
  const link = import.meta.env.VITE_APP_LINK as string | undefined;
  if (!link) return;
  const text = `I scored ${best()} in Drift. Can you beat it?`;
  tg.app.openTelegramLink(
    `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(text)}`,
  );
}

// ------------------------------------------------------------------ Wiring
$("btn-play").addEventListener("click", () => void startRun());
$("btn-again").addEventListener("click", () => void startRun());
$("btn-revive").addEventListener("click", () => void reviveRun());
$("btn-board").addEventListener("click", () => void openBoard());
$("btn-board-close").addEventListener("click", () => show("menu"));
$("btn-menu").addEventListener("click", () => {
  renderMenu();
  show("menu");
});
$("btn-share").hidden = !import.meta.env.VITE_APP_LINK;
$("btn-share").addEventListener("click", share);
$("btn-haptics").addEventListener("click", () => {
  settings = { ...settings, haptics: !settings.haptics };
  haptics.tap();
  renderMenu();
  void storage.set("settings", settings).catch(() => {});
});
$("btn-fullscreen").addEventListener("click", () => toggleFullscreen(tg));
tg.app.onEvent("fullscreenChanged", renderMenu);
tg.app.BackButton.onClick(() => show("menu"));

document.addEventListener("visibilitychange", () => game.setActive(!document.hidden));

// -------------------------------------------------------------------- Boot
async function boot(): Promise<void> {
  [settings, localBest] = await Promise.all([
    storage.get<Settings>("settings", { haptics: true }),
    storage.get<number>("best", 0),
  ]);
  try {
    player = await api.me();
  } catch {
    player = null;
  }
  renderMenu();
  show("menu");
  // Tell Telegram we're ready only once there is something to look at;
  // until then it keeps its own loading placeholder on screen.
  tg.app.ready();
}

void boot();
