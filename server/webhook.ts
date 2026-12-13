/**
 * tma-game-starter
 * Copyright (c) 2026 Çağatay Lüleci (cagatyllc)
 * Licensed under the MIT License. See LICENSE in the project root.
 *
 * Handles the bot's updates. For Stars payments Telegram sends two things:
 *   pre_checkout_query  - answer within 10 seconds or the payment fails
 *   successful_payment  - the money is in; credit the item now
 * Telegram may deliver an update more than once, so crediting is keyed on
 * telegram_payment_charge_id and happens only once per charge.
 */

import type { BotApi } from "./botApi.js";
import { PRODUCTS, decodePayload } from "./products.js";
import type { Store } from "./store.js";

interface PreCheckoutQuery {
  id: string;
  from: { id: number };
  currency: string;
  total_amount: number;
  invoice_payload: string;
}

interface SuccessfulPayment {
  currency: string;
  total_amount: number;
  invoice_payload: string;
  telegram_payment_charge_id: string;
}

export interface Update {
  update_id: number;
  pre_checkout_query?: PreCheckoutQuery;
  message?: {
    chat: { id: number };
    from?: { id: number; first_name: string };
    text?: string;
    successful_payment?: SuccessfulPayment;
  };
}

export interface WebhookDeps {
  store: Store;
  bot: BotApi;
  publicUrl: string | null;
  now?: () => number;
}

export async function handleUpdate(update: Update, deps: WebhookDeps): Promise<void> {
  const { store, bot } = deps;
  const now = deps.now ?? Date.now;

  const query = update.pre_checkout_query;
  if (query) {
    const order = decodePayload(query.invoice_payload);
    const product = order && PRODUCTS[order.productId];
    const ok =
      !!order &&
      !!product &&
      order.userId === query.from.id &&
      query.currency === "XTR" &&
      query.total_amount === product.stars;
    await bot.call("answerPreCheckoutQuery", {
      pre_checkout_query_id: query.id,
      ok,
      ...(ok ? {} : { error_message: "This item is no longer available. Please try again." }),
    });
    return;
  }

  const message = update.message;
  const payment = message?.successful_payment;
  if (message && payment) {
    const order = decodePayload(payment.invoice_payload);
    if (!order || payment.currency !== "XTR") return;
    const product = PRODUCTS[order.productId];
    const isNew = await store.addPayment({
      chargeId: payment.telegram_payment_charge_id,
      userId: order.userId,
      productId: order.productId,
      stars: payment.total_amount,
      at: now(),
    });
    if (!isNew) return;
    const player = await store.touchPlayer(order.userId, message.from?.first_name ?? `Player ${order.userId}`);
    player.revives += product.revives;
    await store.savePlayer(player);
    return;
  }

  // Any /start gets a button that opens the game.
  if (message?.text?.startsWith("/start") && deps.publicUrl) {
    await bot.call("sendMessage", {
      chat_id: message.chat.id,
      text: "Steer through the void, collect shards, don't touch the rocks.",
      reply_markup: {
        inline_keyboard: [[{ text: "Play Drift", web_app: { url: deps.publicUrl } }]],
      },
    });
  }
}
