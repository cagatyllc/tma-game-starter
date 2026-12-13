<p align="center">
  <img src="assets/banner.svg" alt="tma-game-starter: ship a game inside Telegram" width="100%" />
</p>

<p align="center">
  <a href="https://github.com/cagatyllc/tma-game-starter/actions/workflows/ci.yml"><img src="https://github.com/cagatyllc/tma-game-starter/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <img src="https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white" alt="TypeScript strict" />
  <img src="https://img.shields.io/badge/tests-63%20passing-7ee787" alt="63 tests passing" />
  <img src="https://img.shields.io/badge/Telegram%20Bot%20API-8.0%20ready-2AABEE?logo=telegram&logoColor=white" alt="Telegram Bot API 8.0 ready" />
  <img src="https://img.shields.io/badge/payments-Telegram%20Stars-f2cc60" alt="Telegram Stars" />
  <img src="https://img.shields.io/badge/runtime%20deps-0-86A8E7" alt="Zero runtime dependencies" />
  <img src="https://img.shields.io/badge/license-MIT-91EAE4" alt="License: MIT" />
</p>

<p align="center">
  <a href="#quick-start">Quick start</a> •
  <a href="#run-it-inside-telegram">Inside Telegram</a> •
  <a href="#telegram-stars">Stars</a> •
  <a href="#a-leaderboard-you-can-trust">Leaderboard</a> •
  <a href="#make-it-your-game">Make it yours</a> •
  <a href="#türkçe">Türkçe</a>
</p>

A starter for **games that run inside Telegram** as a Mini App. It comes with a small but complete game (Drift: steer, dodge, collect) and every Telegram piece a game needs already wired up: Stars payments, a server-verified leaderboard, haptics, fullscreen with safe areas, cloud saves and theme colors.

> 🇹🇷 Türkçe açıklama aşağıda: [Türkçe](#türkçe)

There are good general Mini App templates for React and Next.js. Games need different things: a fixed-timestep loop, touch controls that don't fight Telegram's swipe-to-close, a HUD that stays clear of the notch in fullscreen, and a score the server can actually check. That's what this repo is about. It grew out of what I learned building my own game, G-VOID.

<p align="center">
  <img src="assets/screens.png" alt="Three phone screens: the Drift menu, the game running with score and shards, and the crash screen with a Revive for 3 Stars button" width="92%" />
</p>
<p align="center"><sub>The game scenes are drawn by Drift's own renderer.</sub></p>

## What you get

| | |
| --- | --- |
| 🎮 **Game loop** | Fixed timestep, so physics run the same on 60 Hz and 120 Hz phones. Pauses in the background. |
| 👆 **Touch controls** | Relative drag: the ship follows your finger without hiding under it. |
| ⭐ **Telegram Stars** | Invoice links, the native payment sheet, `pre_checkout_query` checks and once-only crediting. |
| 🏆 **Leaderboard** | Every request is signed by Telegram and checked on the server. Scores are checked against the run. |
| 📳 **Haptics** | Shards, near misses, crashes and new records each have their own feel. Players can turn it off. |
| 📱 **Fullscreen + safe areas** | Bot API 8.0 fullscreen, with the HUD kept clear of the notch and Telegram's own buttons. |
| ☁️ **Cloud saves** | Settings and best score in Telegram CloudStorage, with a localStorage fallback. |
| 🎨 **Theme colors** | Menus follow the user's Telegram theme. Header and background colors match the game. |
| 🧪 **Tests** | 63 tests, including an `initData` hash checked against OpenSSL and a full payment flow. |
| 🪶 **Small** | Vite, TypeScript and Canvas 2D on the client, `node:http` on the server. No runtime dependencies. |

## Quick start

<p align="center">
  <img src="assets/terminal.svg" alt="Terminal: clone, npm install, npm run dev starts the game server and Vite; npm test shows 63 passing tests" width="80%" />
</p>

```bash
git clone https://github.com/cagatyllc/tma-game-starter my-game
cd my-game
npm install
npm run dev
```

Open http://localhost:5173. Without a bot token the server runs with `DEV_AUTH=1`, which lets a normal browser tab play as a fake user. A small stand-in for `Telegram.WebApp` logs haptics to the console and turns payments into a `confirm()` dialog, so you can build the whole game before you touch Telegram.

Requires Node 20.19 or newer.

## Run it inside Telegram

1. Talk to [@BotFather](https://t.me/BotFather): `/newbot`, and keep the token.
2. Give your machine a public HTTPS address. Any tunnel works, for example `cloudflared tunnel --url http://localhost:5173`.
3. Copy `.env.example` to `.env` and fill it in:
   ```bash
   BOT_TOKEN=123456:ABC...
   PUBLIC_URL=https://your-tunnel.trycloudflare.com
   WEBHOOK_SECRET=any-random-string
   DEV_AUTH=0
   ```
   With these three set, the server registers the bot's webhook when it starts.
4. In BotFather, set the bot's Mini App or menu button URL to `PUBLIC_URL` (`/newapp` gives you a direct `t.me/your_bot/app` link; put it in `VITE_APP_LINK` to turn on the share button).
5. `npm run dev`, open the bot in Telegram and send `/start`.

For production: `npm run build && npm start`. One Node process serves the built game and the API. Telegram only opens Mini Apps and sends webhooks over HTTPS, so put it behind a domain with a certificate.

## How it fits together

<p align="center">
  <img src="assets/architecture.svg" alt="Diagram: the Mini App sends signed initData to the game server; the server talks to the Telegram Bot API for invoices and receives payment updates by webhook" width="100%" />
</p>

```
src/
  engine/      loop, input, canvas sizing, seeded random, math
  game/        Drift: sim.ts (rules, no DOM), render.ts (canvas), game.ts (glue)
  telegram/    webapp, theme, viewport, haptics, storage, payments, browser mock
  api/         typed client for the server
  shared/      API types and score rules, used by both sides
  main.ts      screens and app flow
server/
  app.ts       routes on node:http
  initData.ts  Telegram signature check
  webhook.ts   pre_checkout_query, successful_payment, /start
  store.ts     storage interface + JSON file store
  products.ts  what can be bought, priced in Stars
test/          vitest
```

## Telegram Stars

<p align="center">
  <img src="assets/stars-flow.svg" alt="Sequence: player taps revive, the server creates an XTR invoice link, Telegram shows the payment sheet, the bot answers pre_checkout_query, credits on successful_payment, and the app consumes the revive" width="100%" />
</p>

Digital goods inside Telegram are sold for Stars (currency `XTR`). No payment provider token is needed. The starter sells a **Revive** (3 Stars) and a **Revive pack** (5 for 12 Stars). Add your own items in `server/products.ts`.

What the server takes care of:

- The invoice payload says who is buying what. `pre_checkout_query` is only approved when the item, price, currency and buyer all match.
- Telegram can send the same update twice. Items are credited once per `telegram_payment_charge_id`, and that id is kept, which you need for `refundStarPayment`.
- The client's "paid" can arrive before the bot hears about the payment, so the app retries for a moment before giving up. Nothing is unlocked because the client says so.

## A leaderboard you can trust

- Every API call carries Telegram's `initData`. The server checks its HMAC signature with the bot token and its age before it trusts the user id. The check in `server/initData.ts` is tested against a hash made with OpenSSL.
- A run starts on the server, which hands out a run id and the random seed.
- The score is computed by one function in `src/shared/score.ts` that both sides use. The server rejects results that can't come from a real run: longer than the time that passed, more shards than the game can spawn, or a score that doesn't add up.
- A revive continues the same run, so a run can be submitted again, but only with a longer result.
- Writes are rate limited per player.

This won't stop someone who rewrites the game to play itself, and nothing on the client can. It does stop the usual "POST a big number" leaderboard.

## Make it your game

Drift lives in three files. Replace them and keep the rest:

- `src/game/sim.ts`: the rules. Plain data and a `stepSim(sim, dt, input)` function, no DOM, easy to test.
- `src/game/render.ts`: drawing. Swap it for PixiJS, Phaser or three.js if you like.
- `src/shared/score.ts`: how a run turns into a score, and what the server accepts.

The Telegram layer in `src/telegram/` doesn't know anything about Drift.

## Things Telegram games trip over

- **Swipe down closes the app.** In a game that is mostly dragging, that is a disaster. `disableVerticalSwipes()` (Bot API 7.7) is called on start.
- **Call `ready()` when the first screen is drawn**, not at the top of your script, or players see a blank frame.
- **Fullscreen has two insets.** The device's (`safeAreaInset`) and Telegram's buttons on top of your app (`contentSafeAreaInset`). The HUD needs both added together.
- **`initDataUnsafe` is unsafe.** Use it for a greeting, never for anything you store.
- **CloudStorage is small**: keys up to 128 characters, values up to 4096. Fine for settings, not for save files.
- **Answer `pre_checkout_query` within 10 seconds**, or the payment fails for the user.
- **Haptics are seasoning.** One per meaningful moment, and a setting to turn them off.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Vite dev server and the game server together |
| `npm run build` | Builds the client to `dist/` and the server to `dist-server/` |
| `npm start` | Runs the built server, which also serves the game |
| `npm test` | Runs the tests |
| `npm run typecheck` | Checks client, server and tests |
| `npm run assets` | Redraws the README diagrams |

## License

[MIT](LICENSE) © 2026 Çağatay Lüleci ([cagatyllc](https://github.com/cagatyllc))

---

## Türkçe

**Telegram içinde Mini App olarak çalışan oyunlar** için bir başlangıç şablonu. İçinde küçük ama eksiksiz bir oyun (Drift: kaç, topla, hayatta kal) ve bir oyunun ihtiyaç duyduğu bütün Telegram parçaları hazır geliyor: Stars ile ödeme, sunucunun doğruladığı liderlik tablosu, titreşim, güvenli alanlarıyla tam ekran, bulut kayıt ve tema renkleri.

React ve Next.js için iyi genel Mini App şablonları var. Oyunların ihtiyacı başka: sabit adımlı bir oyun döngüsü, Telegram'ın aşağı kaydırıp kapatma hareketiyle çakışmayan dokunmatik kontrol, tam ekranda çentiğe girmeyen bir gösterge ve sunucunun gerçekten kontrol edebildiği bir skor. Bu repo bunun için var. Kendi oyunum G-VOID'i yaparken öğrendiklerimden doğdu.

### Neler var

- **Oyun döngüsü:** Sabit zaman adımı; fizik 60 Hz ve 120 Hz telefonlarda aynı çalışır. Uygulama arka plana geçince durur.
- **Dokunmatik kontrol:** Göreceli sürükleme; gemi parmağı takip eder ama altında kalmaz.
- **Telegram Stars:** Fatura linki, Telegram'ın kendi ödeme ekranı, `pre_checkout_query` kontrolü ve her ödemenin tek sefer işlenmesi.
- **Liderlik tablosu:** Her istek Telegram imzalı ve sunucuda kontrol ediliyor; skor, oynanan turla karşılaştırılıyor.
- **Titreşim:** Parça toplama, kıl payı kaçış, çarpma ve yeni rekor için ayrı his. Oyuncu kapatabilir.
- **Tam ekran ve güvenli alan:** Bot API 8.0 tam ekran; gösterge çentiğe ve Telegram'ın düğmelerine girmez.
- **Bulut kayıt:** Ayarlar ve en iyi skor Telegram CloudStorage'da, eski istemcilerde localStorage'da.
- **Testler:** 63 test; `initData` imzası OpenSSL ile üretilmiş bir değere karşı test ediliyor, ödeme akışı baştan sona deneniyor.
- **Hafif:** İstemcide Vite, TypeScript ve Canvas 2D, sunucuda `node:http`. Çalışma zamanı bağımlılığı yok.

### Hızlı başlangıç

```bash
git clone https://github.com/cagatyllc/tma-game-starter oyunum
cd oyunum
npm install
npm run dev
```

http://localhost:5173 adresini aç. Bot token'ı yoksa sunucu `DEV_AUTH=1` ile çalışır ve normal bir tarayıcı sekmesi sahte bir kullanıcıyla oynayabilir. Titreşimler konsola yazılır, ödemeler bir `confirm()` penceresine dönüşür; yani Telegram'a hiç girmeden oyunun tamamını yazabilirsin. Node 20.19 veya üstü gerekir.

### Telegram içinde çalıştırma

1. [@BotFather](https://t.me/BotFather) ile `/newbot` yap ve token'ı sakla.
2. Bilgisayarına herkese açık bir HTTPS adresi ver; örneğin `cloudflared tunnel --url http://localhost:5173`.
3. `.env.example` dosyasını `.env` olarak kopyala; `BOT_TOKEN`, `PUBLIC_URL`, `WEBHOOK_SECRET` doldur ve `DEV_AUTH=0` yap. Üçü doluysa sunucu açılırken botun webhook'unu kendisi kurar.
4. BotFather'da botun Mini App ya da menü düğmesi adresini `PUBLIC_URL` yap. `/newapp` sana `t.me/botun/app` şeklinde bir link verir; bunu `VITE_APP_LINK` içine yazarsan paylaş düğmesi açılır.
5. `npm run dev`, sonra Telegram'da botu açıp `/start` gönder.

Canlıya almak için: `npm run build && npm start`. Tek bir Node süreci hem oyunu hem API'yi sunar. Telegram Mini App'leri ve webhook'ları yalnızca HTTPS üzerinden çalıştırır.

### Telegram Stars

Telegram içindeki dijital ürünler Stars (`XTR`) ile satılır, ödeme sağlayıcı token'ı gerekmez. Şablon **Revive** (3 Stars) ve **Revive paketi** (12 Stars'a 5 tane) satıyor; kendi ürünlerini `server/products.ts` dosyasına eklersin. Sunucu ürün, fiyat, para birimi ve alıcı tutmuyorsa `pre_checkout_query`'yi reddeder; aynı ödeme iki kez gelirse `telegram_payment_charge_id` sayesinde bir kez işler ve iade (`refundStarPayment`) için bu kimliği saklar. İstemcinin "ödendi" demesiyle hiçbir şey açılmaz.

### Güvenilir liderlik tablosu

Her API isteği Telegram'ın `initData`'sını taşır; sunucu imzayı bot token'ıyla ve yaşını kontrol etmeden kullanıcıya güvenmez. Tur sunucuda başlar, tur kimliğini ve rastgelelik tohumunu sunucu verir. Skor iki tarafın da kullandığı tek bir fonksiyonla (`src/shared/score.ts`) hesaplanır; geçen süreden uzun tur, oyunun üretemeyeceği kadar parça ya da tutmayan skor reddedilir. Yazma istekleri oyuncu başına sınırlıdır. Bu, oyunu kendi kendine oynatan birini durdurmaz, ama "büyük bir sayı POST et" hilesini durdurur.

### Kendi oyununa çevir

Drift üç dosyada: kurallar `src/game/sim.ts`, çizim `src/game/render.ts`, skor kuralları `src/shared/score.ts`. Bunları değiştir, gerisi kalsın. `src/telegram/` klasörü Drift hakkında hiçbir şey bilmez.

### Telegram oyunlarında sık yapılan hatalar

- Aşağı kaydırma uygulamayı kapatır; sürüklemeli oyunda bu felakettir. Açılışta `disableVerticalSwipes()` çağrılıyor.
- `ready()` ilk ekran çizildikten sonra çağrılmalı, yoksa oyuncu boş bir kare görür.
- Tam ekranda iki boşluk vardır: cihazınki (`safeAreaInset`) ve Telegram düğmelerininki (`contentSafeAreaInset`). Gösterge ikisinin toplamı kadar içeride durmalı.
- `initDataUnsafe` adı üstünde: selam vermek için kullan, kaydettiğin hiçbir şey için kullanma.
- CloudStorage küçüktür: anahtar en fazla 128, değer en fazla 4096 karakter.
- `pre_checkout_query` 10 saniye içinde cevaplanmalı, yoksa ödeme başarısız olur.
- Titreşim tuz gibidir: her önemli anda bir tane, ve kapatma ayarı.

### Lisans

[MIT](LICENSE) © 2026 Çağatay Lüleci ([cagatyllc](https://github.com/cagatyllc))
