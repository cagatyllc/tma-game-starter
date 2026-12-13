/**
 * tma-game-starter
 * Copyright (c) 2026 Çağatay Lüleci (cagatyllc)
 * Licensed under the MIT License. See LICENSE in the project root.
 *
 * What players can buy with Telegram Stars. Prices are in Stars (XTR);
 * digital goods inside Telegram must be sold for Stars.
 */

import type { ProductId } from "../src/shared/api.js";

export interface Product {
  id: ProductId;
  title: string;
  description: string;
  stars: number;
  revives: number;
}

export const PRODUCTS: Record<ProductId, Product> = {
  revive: {
    id: "revive",
    title: "Revive",
    description: "Pick up right where you crashed, with a short shield.",
    stars: 3,
    revives: 1,
  },
  revive_pack: {
    id: "revive_pack",
    title: "Revive pack",
    description: "Five revives for later runs.",
    stars: 12,
    revives: 5,
  },
};

export function isProductId(value: unknown): value is ProductId {
  return typeof value === "string" && Object.hasOwn(PRODUCTS, value);
}

/** Invoice payload: who bought what. Telegram hands it back on payment. */
export function encodePayload(productId: ProductId, userId: number): string {
  return `${productId}:${userId}`;
}

export function decodePayload(payload: string): { productId: ProductId; userId: number } | null {
  const [productId, user] = payload.split(":");
  const userId = Number(user);
  if (!isProductId(productId) || !Number.isSafeInteger(userId)) return null;
  return { productId, userId };
}
