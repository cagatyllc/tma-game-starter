/**
 * tma-game-starter
 * Copyright (c) 2026 Çağatay Lüleci (cagatyllc)
 * Licensed under the MIT License. See LICENSE in the project root.
 *
 * Generates the SVG images used in the README. Everything is drawn in code
 * so the pictures stay sharp and easy to tweak.
 *
 *   npm run assets
 */

import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "assets");
mkdirSync(OUT, { recursive: true });

// Same palette as my other projects and the game itself.
const C = {
  violet: "#7F7FD5",
  blue: "#86A8E7",
  mint: "#91EAE4",
  void: "#05060f",
  deep: "#0b1030",
  bg: "#0d1117",
  panel: "#11182a",
  line: "#2a3350",
  text: "#e6edf3",
  muted: "#8b98b8",
  green: "#7ee787",
  red: "#ff7b72",
  flame: "#ffb86b",
  rock: "#2a3350",
  rockEdge: "#5b6b9a",
  tg: "#2AABEE",
  star: "#f2cc60",
};

const MONO = `ui-monospace, SFMono-Regular, Menlo, Consolas, 'DejaVu Sans Mono', 'Liberation Mono', monospace`;
const SANS = `-apple-system, 'Segoe UI', Helvetica, Arial, sans-serif`;

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Small deterministic random, so the pictures don't change between runs. */
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function stars(w, h, count, seed, { x0 = 0, y0 = 0 } = {}) {
  const r = rng(seed);
  let out = "";
  for (let i = 0; i < count; i++) {
    const depth = 0.15 + r() * 0.85;
    out += `<rect x="${(x0 + r() * w).toFixed(1)}" y="${(y0 + r() * h).toFixed(1)}" width="${(0.6 + depth).toFixed(2)}" height="${(1 + depth * 2.5).toFixed(2)}" fill="#c9d6ff" opacity="${(0.2 + depth * 0.6).toFixed(2)}"/>`;
  }
  return out;
}

function rock(x, y, size, seed, rot = 0) {
  const r = rng(seed);
  const n = 7 + Math.floor(r() * 4);
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const k = 0.75 + r() * 0.35;
    pts.push(`${(Math.cos(a) * k * size).toFixed(1)},${(Math.sin(a) * k * size).toFixed(1)}`);
  }
  return `<polygon transform="translate(${x} ${y}) rotate(${rot})" points="${pts.join(" ")}" fill="${C.rock}" stroke="${C.rockEdge}" stroke-width="1.5"/>`;
}

function shard(x, y, s, rot = 20) {
  return `<circle cx="${x}" cy="${y}" r="${s * 2.6}" fill="url(#shardGlow)"/>
  <polygon transform="translate(${x} ${y}) rotate(${rot})" points="0,${-s} ${s * 0.65},0 0,${s} ${-s * 0.65},0" fill="${C.mint}"/>`;
}

function ship(x, y, scale = 1, tilt = 0) {
  return `<g transform="translate(${x} ${y}) rotate(${tilt}) scale(${scale})">
    <polygon points="-6,12 0,24 6,12" fill="${C.flame}"/>
    <polygon points="0,-20 14,14 0,8 -14,14" fill="${C.text}"/>
  </g>`;
}

const defs = `
  <radialGradient id="shardGlow">
    <stop offset="0" stop-color="${C.mint}" stop-opacity="0.45"/>
    <stop offset="1" stop-color="${C.mint}" stop-opacity="0"/>
  </radialGradient>
  <linearGradient id="voidGrad" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="${C.void}"/>
    <stop offset="1" stop-color="${C.deep}"/>
  </linearGradient>
  <linearGradient id="brand" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="${C.violet}"/>
    <stop offset="0.5" stop-color="${C.blue}"/>
    <stop offset="1" stop-color="${C.mint}"/>
  </linearGradient>
  <filter id="soft" x="-20%" y="-20%" width="140%" height="140%">
    <feDropShadow dx="0" dy="8" stdDeviation="12" flood-color="#000" flood-opacity="0.45"/>
  </filter>`;

function save(name, svg) {
  writeFileSync(join(OUT, name), svg.trim() + "\n");
  console.log(`assets/${name}`);
}

// ------------------------------------------------------------------ banner
function banner() {
  const W = 1280;
  const H = 440;
  const pills = ["Telegram Stars", "Verified leaderboard", "Haptics", "Fullscreen + safe areas", "CloudStorage saves", "Zero runtime deps"];
  let px = 64;
  let py = 300;
  const pillSvg = pills
    .map((p, i) => {
      if (i === 3) {
        px = 64;
        py += 42;
      }
      const w = p.length * 8.2 + 30;
      const g = `<g transform="translate(${px} ${py})"><rect width="${w}" height="32" rx="16" fill="#ffffff" fill-opacity="0.06" stroke="${C.line}"/><text x="${w / 2}" y="21" font-family="${SANS}" font-size="14" fill="${C.text}" text-anchor="middle">${esc(p)}</text></g>`;
      px += w + 10;
      return g;
    })
    .join("");

  // Phone on the right with a little scene inside.
  const phX = 930;
  const phY = 40;
  const phW = 210;
  const phH = 360;
  const scene = `
    <clipPath id="screen"><rect x="${phX + 8}" y="${phY + 8}" width="${phW - 16}" height="${phH - 16}" rx="26"/></clipPath>
    <g clip-path="url(#screen)">
      <rect x="${phX}" y="${phY}" width="${phW}" height="${phH}" fill="url(#voidGrad)"/>
      ${stars(phW, phH, 70, 4, { x0: phX, y0: phY })}
      ${rock(phX + 60, phY + 90, 16, 3, 10)}
      ${rock(phX + 150, phY + 150, 22, 8, 40)}
      ${rock(phX + 52, phY + 230, 13, 12, 70)}
      ${rock(phX + 168, phY + 300, 18, 21, 5)}
      ${shard(phX + 112, phY + 120, 8)}
      ${shard(phX + 95, phY + 205, 7, -10)}
      ${ship(phX + 105, phY + 285, 1, -8)}
      <text x="${phX + 22}" y="${phY + 64}" font-family="${SANS}" font-weight="700" font-size="20" fill="${C.text}">1290</text>
      <polygon points="${phX + 160},${phY + 52} ${phX + 164},${phY + 57} ${phX + 160},${phY + 62} ${phX + 156},${phY + 57}" fill="${C.mint}"/>
      <text x="${phX + 170}" y="${phY + 63}" font-family="${SANS}" font-weight="700" font-size="15" fill="${C.mint}">14</text>
    </g>
    <rect x="${phX}" y="${phY}" width="${phW}" height="${phH}" rx="34" fill="none" stroke="#3a4466" stroke-width="2"/>
    <rect x="${phX + phW / 2 - 32}" y="${phY + 16}" width="64" height="18" rx="9" fill="#000"/>`;

  save(
    "banner.svg",
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
  <defs>${defs}</defs>
  <rect width="${W}" height="${H}" rx="22" fill="url(#voidGrad)"/>
  ${stars(W, H, 260, 1)}
  ${rock(860, 70, 26, 5, 15)}
  ${rock(1210, 340, 34, 9, 60)}
  ${rock(800, 360, 16, 14, 30)}
  ${shard(1215, 90, 10)}
  <rect x="${phX - 6}" y="${phY - 6}" width="${phW + 12}" height="${phH + 12}" rx="38" fill="#1b2133" filter="url(#soft)"/>
  ${scene}
  <g transform="translate(64 92)">
    <circle cx="16" cy="16" r="16" fill="${C.tg}"/>
    <path d="M8.5 15.6 22.6 10.2c.7-.3 1.3.2 1 1.4l-2.4 11.3c-.2.8-.7 1-1.4.6l-3.7-2.7-1.8 1.7c-.2.2-.4.4-.8.4l.3-3.8 6.9-6.2c.3-.3-.1-.4-.5-.2l-8.5 5.4-3.7-1.1c-.8-.3-.8-.8.2-1.2Z" fill="#fff"/>
    <text x="44" y="22" font-family="${SANS}" font-size="16" fill="${C.muted}">Telegram Mini App · game starter</text>
  </g>
  <text x="64" y="186" font-family="${SANS}" font-weight="800" font-size="64" fill="url(#brand)">tma-game-starter</text>
  <text x="64" y="236" font-family="${SANS}" font-size="24" fill="${C.text}">Ship a game inside Telegram this weekend, not next month.</text>
  <text x="64" y="270" font-family="${SANS}" font-size="17" fill="${C.muted}">Vite + TypeScript canvas game, a tiny Node server, and all the Telegram parts wired up.</text>
  ${pillSvg}
  <text x="64" y="410" font-family="${MONO}" font-size="15" fill="${C.muted}">github.com/cagatyllc/tma-game-starter</text>
</svg>`,
  );
}

// ------------------------------------------------------------ architecture
function architecture() {
  const W = 1240;
  const H = 520;
  const box = (x, y, w, h, title, lines, accent) => `
  <g filter="url(#soft)">
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="18" fill="${C.panel}" stroke="${C.line}"/>
  </g>
  <rect x="${x}" y="${y}" width="${w}" height="6" rx="3" fill="${accent}"/>
  <text x="${x + 22}" y="${y + 44}" font-family="${SANS}" font-weight="700" font-size="20" fill="${C.text}">${esc(title)}</text>
  ${lines.map((l, i) => `<text x="${x + 22}" y="${y + 78 + i * 26}" font-family="${MONO}" font-size="14" fill="${C.muted}" xml:space="preserve">${esc(l)}</text>`).join("")}`;

  const arrow = (x1, y, x2, label, sub, color = C.blue, back = false) => {
    const head = back
      ? `<polygon points="${x1},${y} ${x1 + 10},${y - 6} ${x1 + 10},${y + 6}" fill="${color}"/>`
      : `<polygon points="${x2},${y} ${x2 - 10},${y - 6} ${x2 - 10},${y + 6}" fill="${color}"/>`;
    return `<line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" stroke="${color}" stroke-width="2" stroke-dasharray="${back ? "6 5" : "0"}"/>${head}
    <text x="${(x1 + x2) / 2}" y="${y - 10}" font-family="${SANS}" font-size="13" fill="${C.text}" text-anchor="middle">${esc(label)}</text>
    ${sub ? `<text x="${(x1 + x2) / 2}" y="${y + 20}" font-family="${MONO}" font-size="12" fill="${C.muted}" text-anchor="middle">${esc(sub)}</text>` : ""}`;
  };

  save(
    "architecture.svg",
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
  <defs>${defs}</defs>
  <rect width="${W}" height="${H}" rx="22" fill="${C.bg}"/>
  <text x="40" y="52" font-family="${SANS}" font-weight="700" font-size="24" fill="${C.text}">How the pieces talk</text>
  <text x="40" y="80" font-family="${SANS}" font-size="15" fill="${C.muted}">The client never decides who the player is or what they own. The server checks Telegram's signature and keeps the score.</text>

  ${box(40, 120, 290, 340, "Mini App (client)", ["src/game/     sim, render", "src/engine/   loop, input", "src/telegram/ theme, viewport,", "              haptics, storage,", "              payments", "src/api/      typed fetch", "", "Vite · TypeScript · Canvas 2D"], C.violet)}
  ${box(475, 120, 290, 340, "Game server", ["app.ts       routes", "initData.ts  HMAC check", "webhook.ts   Stars", "store.ts     JSON file", "score.ts     anti-cheat", "", "", "node:http · no framework"], C.mint)}
  ${box(910, 120, 290, 340, "Telegram", ["Mini App container", "  initData, theme, insets", "  haptics, CloudStorage", "  native payment sheet", "", "Bot API", "  createInvoiceLink", "  webhook updates"], C.tg)}

  ${arrow(338, 200, 467, "tma <initData>", "on every request")}
  ${arrow(338, 280, 467, "run result", "/runs/:id/finish")}
  ${arrow(338, 360, 467, "invoice link", "/api/invoice", C.mint, true)}
  ${arrow(773, 200, 902, "createInvoiceLink", "currency XTR")}
  ${arrow(773, 280, 902, "payment updates", "webhook", C.star, true)}
  ${arrow(773, 360, 902, "setWebhook", "secret_token")}

  <path d="M185 460 C 185 500, 1055 500, 1055 460" fill="none" stroke="${C.tg}" stroke-width="2" stroke-dasharray="6 5"/>
  <polygon points="185,460 179,472 191,472" fill="${C.tg}"/>
  <text x="620" y="508" font-family="${SANS}" font-size="13" fill="${C.text}" text-anchor="middle">openInvoice(url) shows Telegram's own Stars sheet inside the app</text>
</svg>`,
  );
}

// -------------------------------------------------------------- stars flow
function starsFlow() {
  const W = 1200;
  const cols = [
    { x: 130, name: "Player" },
    { x: 430, name: "Mini App" },
    { x: 760, name: "Your server" },
    { x: 1060, name: "Telegram" },
  ];
  const steps = [
    [0, 1, "taps \"Revive for 3 Stars\"", C.text],
    [1, 2, "POST /api/invoice { productId: \"revive\" }", C.blue],
    [2, 3, "createInvoiceLink · currency XTR · payload revive:42", C.blue],
    [1, 3, "openInvoice(url) · native payment sheet", C.blue],
    [3, 2, "pre_checkout_query · check price and buyer, answer in 10 s", C.star],
    [3, 2, "successful_payment · credit once per charge id", C.green],
    [3, 1, "invoice status: \"paid\"", C.blue],
    [1, 2, "POST /api/revives/consume (retries until credited)", C.blue],
    [1, 0, "ship comes back with a shield", C.text],
  ];
  const top = 130;
  const gap = 46;
  const H = top + steps.length * gap + 60;
  const lifelines = cols
    .map(
      (c) => `<rect x="${c.x - 75}" y="70" width="150" height="40" rx="10" fill="${C.panel}" stroke="${C.line}"/>
  <text x="${c.x}" y="96" font-family="${SANS}" font-weight="700" font-size="16" fill="${C.text}" text-anchor="middle">${c.name}</text>
  <line x1="${c.x}" y1="110" x2="${c.x}" y2="${H - 30}" stroke="${C.line}" stroke-width="2" stroke-dasharray="4 6"/>`,
    )
    .join("");
  const arrows = steps
    .map(([from, to, label, color], i) => {
      const y = top + 20 + i * gap;
      const x1 = cols[from].x;
      const x2 = cols[to].x;
      const dir = x2 > x1 ? 1 : -1;
      const tip = x2 - dir * 4;
      const tx = (x1 + x2) / 2;
      return `<circle cx="${x1}" cy="${y}" r="4" fill="${color}"/>
  <line x1="${x1}" y1="${y}" x2="${tip - dir * 8}" y2="${y}" stroke="${color}" stroke-width="2"/>
  <polygon points="${tip},${y} ${tip - dir * 11},${y - 6} ${tip - dir * 11},${y + 6}" fill="${color}"/>
  <rect x="${tx - (label.length * 3.7 + 14)}" y="${y - 27}" width="${label.length * 7.4 + 28}" height="20" rx="6" fill="${C.bg}"/>
  <text x="${tx}" y="${y - 12}" font-family="${SANS}" font-size="13" fill="${C.text}" text-anchor="middle"><tspan fill="${C.muted}">${i + 1}.</tspan> ${esc(label)}</text>`;
    })
    .join("");
  save(
    "stars-flow.svg",
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
  <rect width="${W}" height="${H}" rx="22" fill="${C.bg}"/>
  <text x="40" y="46" font-family="${SANS}" font-weight="700" font-size="24" fill="${C.text}">Buying a revive with Telegram Stars</text>
  ${lifelines}
  ${arrows}
</svg>`,
  );
}

// ---------------------------------------------------------- terminal demo
function terminal() {
  const lines = [
    ["$ ", "git clone https://github.com/cagatyllc/tma-game-starter my-game", C.text],
    ["$ ", "cd my-game && npm install", C.text],
    ["$ ", "npm run dev", C.text],
    ["", "[server] Game server on http://localhost:8787", C.muted],
    ["", "[server] DEV_AUTH is on: the game works in a normal browser tab.", C.muted],
    ["", "[client]   VITE v8.4.2  ready in 154 ms", C.muted],
    ["", "[client]   ➜  Local:   http://localhost:5173/", C.mint],
    ["", "", C.muted],
    ["$ ", "npm test", C.text],
    ["", " Test Files  6 passed (6)", C.green],
    ["", "      Tests  63 passed (63)", C.green],
  ];
  const W = 900;
  const H = 70 + lines.length * 26 + 24;
  const body = lines
    .map(
      ([p, t, color], i) =>
        `<text x="28" y="${84 + i * 26}" font-family="${MONO}" font-size="15" fill="${color}" xml:space="preserve"><tspan fill="${C.violet}">${esc(p)}</tspan>${esc(t)}</text>`,
    )
    .join("");
  save(
    "terminal.svg",
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
  <rect width="${W}" height="${H}" rx="14" fill="${C.panel}" stroke="${C.line}"/>
  <circle cx="26" cy="24" r="6" fill="#ff5f57"/><circle cx="46" cy="24" r="6" fill="#febc2e"/><circle cx="66" cy="24" r="6" fill="#28c840"/>
  <text x="${W / 2}" y="29" font-family="${SANS}" font-size="13" fill="${C.muted}" text-anchor="middle">~/my-game</text>
  <line x1="0" y1="46" x2="${W}" y2="46" stroke="${C.line}"/>
  ${body}
</svg>`,
  );
}

banner();
architecture();
starsFlow();
terminal();
