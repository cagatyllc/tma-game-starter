/**
 * tma-game-starter
 * Copyright (c) 2026 Çağatay Lüleci (cagatyllc)
 * Licensed under the MIT License. See LICENSE in the project root.
 */

import { describe, expect, it } from "vitest";
import { dataCheckString, displayName, signInitData, validateInitData } from "../server/initData";

const TOKEN = "123456:TEST-token_for-unit-tests";
const NOW = 1_765_600_000;
const user = { id: 42, first_name: "Ada", last_name: "Lovelace", username: "ada" };

const make = (extra: Record<string, string> = {}, token = TOKEN) =>
  signInitData(
    {
      query_id: "AAHdF6IQAAAAAN0XohDhrOrc",
      user: JSON.stringify(user),
      auth_date: String(NOW - 60),
      ...extra,
    },
    token,
  );

describe("validateInitData", () => {
  it("accepts data signed with the bot token", () => {
    const result = validateInitData(make(), TOKEN, { now: NOW });
    expect(result).toEqual({
      ok: true,
      data: { user, authDate: NOW - 60, queryId: "AAHdF6IQAAAAAN0XohDhrOrc", startParam: undefined },
    });
  });

  it("matches a hash computed with openssl", () => {
    // Reference hash computed separately with openssl, not with this code.
    const raw = "auth_date=1700000000&user=%7B%22id%22%3A1%2C%22first_name%22%3A%22A%22%7D";
    const signed = signInitData(Object.fromEntries(new URLSearchParams(raw)), "1:abc");
    expect(new URLSearchParams(signed).get("hash")).toBe("26fe9d8758212ba6186c95502f4c825e2b769a018f68b931e42dce3ffb139154");
  });

  it("keeps the signature field in the data-check-string", () => {
    const params = new URLSearchParams({ hash: "x", signature: "sig", auth_date: "1", user: "{}" });
    expect(dataCheckString(params)).toBe("auth_date=1\nsignature=sig\nuser={}");
    expect(validateInitData(make({ signature: "abc" }), TOKEN, { now: NOW }).ok).toBe(true);
  });

  it("rejects tampered data", () => {
    const raw = make().replace("Ada", "Eve");
    expect(validateInitData(raw, TOKEN, { now: NOW })).toEqual({ ok: false, error: "BAD_HASH" });
  });

  it("rejects data signed by another bot", () => {
    expect(validateInitData(make({}, "999:other"), TOKEN, { now: NOW })).toEqual({ ok: false, error: "BAD_HASH" });
  });

  it("rejects old data", () => {
    const raw = make({ auth_date: String(NOW - 3 * 24 * 3600) });
    expect(validateInitData(raw, TOKEN, { now: NOW })).toEqual({ ok: false, error: "EXPIRED" });
    expect(validateInitData(raw, TOKEN, { now: NOW, maxAgeSeconds: 7 * 24 * 3600 }).ok).toBe(true);
  });

  it("rejects missing or malformed hashes", () => {
    expect(validateInitData("", TOKEN)).toEqual({ ok: false, error: "MISSING" });
    expect(validateInitData("auth_date=1", TOKEN)).toEqual({ ok: false, error: "NO_HASH" });
    expect(validateInitData("auth_date=1&hash=zz", TOKEN)).toEqual({ ok: false, error: "NO_HASH" });
  });

  it("needs a usable user", () => {
    const noUser = signInitData({ auth_date: String(NOW) }, TOKEN);
    expect(validateInitData(noUser, TOKEN, { now: NOW })).toEqual({ ok: false, error: "NO_USER" });
    const badUser = signInitData({ auth_date: String(NOW), user: '{"id":"42"}' }, TOKEN);
    expect(validateInitData(badUser, TOKEN, { now: NOW })).toEqual({ ok: false, error: "BAD_USER" });
  });

  it("reads start_param", () => {
    const result = validateInitData(make({ start_param: "ref_77" }), TOKEN, { now: NOW });
    expect(result.ok && result.data.startParam).toBe("ref_77");
  });
});

describe("displayName", () => {
  it("prefers the full name, then the username", () => {
    expect(displayName(user)).toBe("Ada Lovelace");
    expect(displayName({ id: 1, first_name: "", username: "neo" })).toBe("neo");
    expect(displayName({ id: 7, first_name: " " })).toBe("Player 7");
  });
});
