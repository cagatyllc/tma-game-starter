/**
 * tma-game-starter
 * Copyright (c) 2026 Çağatay Lüleci (cagatyllc)
 * Licensed under the MIT License. See LICENSE in the project root.
 *
 * Telegram Stars purchases from inside the Mini App:
 *   1. the server creates an invoice link (currency XTR)
 *   2. openInvoice shows Telegram's native payment sheet
 *   3. Telegram tells the bot (pre_checkout_query, then successful_payment)
 *   4. the server credits the item; the client only trusts the server
 */

import type { ApiClient } from "../api/client";
import type { ProductId } from "../shared/api";
import type { InvoiceStatus, WebApp } from "./types";

export async function buyWithStars(
  api: Pick<ApiClient, "createInvoice">,
  app: Pick<WebApp, "openInvoice">,
  productId: ProductId,
): Promise<InvoiceStatus> {
  const { url } = await api.createInvoice(productId);
  return new Promise((resolve) => app.openInvoice(url, resolve));
}

/**
 * "paid" in the client arrives before or after the bot's webhook, there is
 * no guarantee. So after a payment we retry the server call for a moment
 * instead of failing on the first try.
 */
export async function retry<T>(
  fn: () => Promise<T>,
  { attempts = 6, delayMs = 500 }: { attempts?: number; delayMs?: number } = {},
): Promise<T> {
  let lastError: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (i < attempts - 1) await new Promise((r) => setTimeout(r, delayMs * (i + 1)));
    }
  }
  throw lastError;
}
