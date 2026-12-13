/**
 * tma-game-starter
 * Copyright (c) 2026 Çağatay Lüleci (cagatyllc)
 * Licensed under the MIT License. See LICENSE in the project root.
 */

import { describe, expect, it, vi } from "vitest";
import { createHaptics } from "../src/telegram/haptics";
import { buyWithStars, retry } from "../src/telegram/payments";
import { cloudKeyValue, localKeyValue } from "../src/telegram/storage";
import { themeToCssVars } from "../src/telegram/theme";
import type { CloudStorage } from "../src/telegram/types";
import { combinedInsets, insetsToCssVars } from "../src/telegram/viewport";

function fakeCloud(): CloudStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    setItem: (k, v, cb) => {
      data.set(k, v);
      cb?.(null, true);
    },
    getItem: (k, cb) => cb(null, data.get(k) ?? ""),
    removeItem: (k, cb) => {
      data.delete(k);
      cb?.(null, true);
    },
  };
}

describe("storage", () => {
  it("round-trips JSON through CloudStorage", async () => {
    const cloud = fakeCloud();
    const kv = cloudKeyValue(cloud);
    await kv.set("settings", { haptics: false });
    expect(cloud.data.get("settings")).toBe('{"haptics":false}');
    expect(await kv.get("settings", { haptics: true })).toEqual({ haptics: false });
  });

  it("returns the fallback for missing, broken or failed reads", async () => {
    const cloud = fakeCloud();
    cloud.data.set("broken", "{nope");
    const kv = cloudKeyValue(cloud);
    expect(await kv.get("missing", 7)).toBe(7);
    expect(await kv.get("broken", 7)).toBe(7);
    const failing = cloudKeyValue({ ...cloud, getItem: (_k, cb) => cb("STORAGE_ERROR") });
    expect(await failing.get("x", 3)).toBe(3);
  });

  it("enforces Telegram's key and value limits", async () => {
    const kv = cloudKeyValue(fakeCloud());
    await expect(kv.set("bad key!", 1)).rejects.toThrow(/Invalid storage key/);
    await expect(kv.set("big", "x".repeat(5000))).rejects.toThrow(/limit is 4096/);
  });

  it("falls back to localStorage with a prefix", async () => {
    const mem = new Map<string, string>();
    const kv = localKeyValue({ getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) });
    await kv.set("best", 1234);
    expect(mem.get("tma:best")).toBe("1234");
    expect(await kv.get("best", 0)).toBe(1234);
  });
});

describe("theme", () => {
  it("maps Telegram theme params and fills gaps", () => {
    const vars = themeToCssVars({ bg_color: "#ffffff", button_color: "#2481cc" });
    expect(vars["--app-bg"]).toBe("#ffffff");
    expect(vars["--app-accent"]).toBe("#2481cc");
    expect(vars["--app-text"]).toBe("#e6edf3");
    expect(vars["--app-danger"]).toBe("#ff7b72");
  });

  it("prefers section_bg_color for panels", () => {
    expect(themeToCssVars({ section_bg_color: "#111111", secondary_bg_color: "#222222" })["--app-panel"]).toBe(
      "#111111",
    );
  });
});

describe("viewport", () => {
  it("adds the device and Telegram insets together", () => {
    const insets = combinedInsets({ top: 47, bottom: 34, left: 0, right: 0 }, { top: 46, bottom: 0, left: 0, right: 0 });
    expect(insets).toEqual({ top: 93, bottom: 34, left: 0, right: 0 });
    expect(insetsToCssVars(insets)["--hud-top"]).toBe("93px");
  });

  it("treats missing insets (older clients) as zero", () => {
    expect(combinedInsets(undefined, undefined)).toEqual({ top: 0, bottom: 0, left: 0, right: 0 });
  });
});

describe("haptics", () => {
  const fake = () => ({
    HapticFeedback: { impactOccurred: vi.fn(), notificationOccurred: vi.fn(), selectionChanged: vi.fn() },
  });

  it("maps game moments to Telegram haptics", () => {
    const app = fake();
    const h = createHaptics(app, () => true);
    h.shard();
    h.crash();
    h.tap();
    expect(app.HapticFeedback.impactOccurred).toHaveBeenCalledWith("light");
    expect(app.HapticFeedback.notificationOccurred).toHaveBeenCalledWith("error");
    expect(app.HapticFeedback.selectionChanged).toHaveBeenCalledOnce();
  });

  it("stays quiet when turned off or unsupported", () => {
    const app = fake();
    createHaptics(app, () => false).crash();
    createHaptics(app, () => true, false).crash();
    expect(app.HapticFeedback.notificationOccurred).not.toHaveBeenCalled();
  });

  it("never throws", () => {
    const app = fake();
    app.HapticFeedback.impactOccurred.mockImplementation(() => {
      throw new Error("WebAppMethodUnsupported");
    });
    expect(() => createHaptics(app, () => true).shard()).not.toThrow();
  });
});

describe("payments", () => {
  it("opens the invoice from the server and returns Telegram's status", async () => {
    const api = { createInvoice: vi.fn().mockResolvedValue({ url: "https://t.me/$abc" }) };
    const app = { openInvoice: vi.fn((_url: string, cb?: (s: "paid") => void) => cb?.("paid")) };
    await expect(buyWithStars(api, app, "revive")).resolves.toBe("paid");
    expect(api.createInvoice).toHaveBeenCalledWith("revive");
    expect(app.openInvoice.mock.calls[0]?.[0]).toBe("https://t.me/$abc");
  });

  it("retries until the server has the payment", async () => {
    let calls = 0;
    const fn = async () => {
      if (++calls < 3) throw new Error("NO_REVIVES");
      return "ok";
    };
    await expect(retry(fn, { delayMs: 1 })).resolves.toBe("ok");
    expect(calls).toBe(3);
    await expect(retry(async () => Promise.reject(new Error("nope")), { attempts: 2, delayMs: 1 })).rejects.toThrow("nope");
  });
});
