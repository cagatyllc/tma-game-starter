/**
 * tma-game-starter
 * Copyright (c) 2026 Çağatay Lüleci (cagatyllc)
 * Licensed under the MIT License. See LICENSE in the project root.
 *
 * Saves small JSON values in Telegram CloudStorage (Bot API 6.9+), which
 * follows the player to every device they use Telegram on. Falls back to
 * localStorage on older clients and in the browser.
 *
 * Limits: keys are 1-128 chars of A-Z a-z 0-9 _ -, values up to 4096 chars.
 */

import type { CloudStorage } from "./types";

export const KEY_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;
export const MAX_VALUE_LENGTH = 4096;

export interface KeyValue {
  get<T>(key: string, fallback: T): Promise<T>;
  set(key: string, value: unknown): Promise<void>;
}

export interface LocalLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function encode(key: string, value: unknown): string {
  if (!KEY_PATTERN.test(key)) throw new Error(`Invalid storage key: "${key}"`);
  const text = JSON.stringify(value);
  if (text.length > MAX_VALUE_LENGTH) {
    throw new Error(`Value for "${key}" is ${text.length} chars; the limit is ${MAX_VALUE_LENGTH}`);
  }
  return text;
}

function decode<T>(text: string | null | undefined, fallback: T): T {
  if (!text) return fallback;
  try {
    return JSON.parse(text) as T;
  } catch {
    return fallback;
  }
}

export function cloudKeyValue(cloud: CloudStorage): KeyValue {
  return {
    get: (key, fallback) =>
      new Promise((resolve) => {
        cloud.getItem(key, (err, value) => resolve(err ? fallback : decode(value, fallback)));
      }),
    set: (key, value) =>
      new Promise((resolve, reject) => {
        const text = encode(key, value);
        cloud.setItem(key, text, (err) => (err ? reject(new Error(err)) : resolve()));
      }),
  };
}

export function localKeyValue(local: LocalLike, prefix = "tma:"): KeyValue {
  return {
    get: async (key, fallback) => decode(local.getItem(prefix + key), fallback),
    set: async (key, value) => local.setItem(prefix + key, encode(key, value)),
  };
}
