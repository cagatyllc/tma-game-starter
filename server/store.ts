/**
 * tma-game-starter
 * Copyright (c) 2026 Çağatay Lüleci (cagatyllc)
 * Licensed under the MIT License. See LICENSE in the project root.
 *
 * Storage behind the game server. The interface is async on purpose so you
 * can swap the JSON file for Postgres, Redis or SQLite without touching the
 * routes. The JSON store is fine for a jam game or a first few thousand
 * players; it keeps everything in memory and writes it out in the
 * background.
 */

import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import type { ProductId } from "../src/shared/api.js";

export interface PlayerRecord {
  id: number;
  name: string;
  best: number;
  /** When the best score was set; earlier wins a tie. */
  bestAt: number;
  revives: number;
}

export interface RunRecord {
  id: string;
  userId: number;
  seed: number;
  startedAt: number;
  /** Longest result accepted so far. Revives extend a run, they don't start a new one. */
  durationMs: number;
}

export interface PaymentRecord {
  chargeId: string;
  userId: number;
  productId: ProductId;
  stars: number;
  at: number;
}

export interface Store {
  getPlayer(id: number): Promise<PlayerRecord | undefined>;
  /** Creates the player on first sight and keeps the display name fresh. */
  touchPlayer(id: number, name: string): Promise<PlayerRecord>;
  savePlayer(player: PlayerRecord): Promise<void>;
  topPlayers(limit: number): Promise<PlayerRecord[]>;
  rankOf(id: number): Promise<number | null>;
  createRun(run: RunRecord): Promise<void>;
  getRun(id: string): Promise<RunRecord | undefined>;
  saveRun(run: RunRecord): Promise<void>;
  /** Returns false when the payment was already recorded (Telegram can retry). */
  addPayment(payment: PaymentRecord): Promise<boolean>;
}

interface Snapshot {
  players: PlayerRecord[];
  runs: RunRecord[];
  payments: PaymentRecord[];
}

const RUN_TTL_MS = 6 * 60 * 60 * 1000;

const ranksAbove = (a: PlayerRecord, b: PlayerRecord): boolean =>
  a.best > b.best || (a.best === b.best && a.bestAt < b.bestAt);

export class MemoryStore implements Store {
  protected players = new Map<number, PlayerRecord>();
  protected runs = new Map<string, RunRecord>();
  protected payments = new Map<string, PaymentRecord>();

  constructor(private now: () => number = Date.now) {}

  protected changed(): void {}

  async getPlayer(id: number) {
    const p = this.players.get(id);
    return p && { ...p };
  }

  async touchPlayer(id: number, name: string) {
    let p = this.players.get(id);
    if (!p) {
      p = { id, name, best: 0, bestAt: 0, revives: 0 };
      this.players.set(id, p);
      this.changed();
    } else if (p.name !== name) {
      p.name = name;
      this.changed();
    }
    return { ...p };
  }

  async savePlayer(player: PlayerRecord) {
    this.players.set(player.id, { ...player });
    this.changed();
  }

  async topPlayers(limit: number) {
    return [...this.players.values()]
      .filter((p) => p.best > 0)
      .sort((a, b) => (ranksAbove(a, b) ? -1 : ranksAbove(b, a) ? 1 : 0))
      .slice(0, limit)
      .map((p) => ({ ...p }));
  }

  async rankOf(id: number) {
    const me = this.players.get(id);
    if (!me || me.best === 0) return null;
    let rank = 1;
    for (const p of this.players.values()) if (p !== me && ranksAbove(p, me)) rank++;
    return rank;
  }

  async createRun(run: RunRecord) {
    const cutoff = this.now() - RUN_TTL_MS;
    for (const [id, r] of this.runs) if (r.startedAt < cutoff) this.runs.delete(id);
    this.runs.set(run.id, { ...run });
    this.changed();
  }

  async getRun(id: string) {
    const r = this.runs.get(id);
    return r && { ...r };
  }

  async saveRun(run: RunRecord) {
    this.runs.set(run.id, { ...run });
    this.changed();
  }

  async addPayment(payment: PaymentRecord) {
    if (this.payments.has(payment.chargeId)) return false;
    this.payments.set(payment.chargeId, { ...payment });
    this.changed();
    return true;
  }

  snapshot(): Snapshot {
    return {
      players: [...this.players.values()],
      runs: [...this.runs.values()],
      payments: [...this.payments.values()],
    };
  }

  protected load(data: Snapshot): void {
    this.players = new Map(data.players.map((p) => [p.id, p]));
    this.runs = new Map(data.runs.map((r) => [r.id, r]));
    this.payments = new Map(data.payments.map((p) => [p.chargeId, p]));
  }
}

/**
 * MemoryStore that saves to a JSON file. Writes go to a temp file first and
 * are renamed into place, so a crash mid-write never leaves half a file.
 */
export class JsonFileStore extends MemoryStore {
  private timer: NodeJS.Timeout | null = null;
  private writing: Promise<void> = Promise.resolve();

  private constructor(
    private file: string,
    private delayMs: number,
    now?: () => number,
  ) {
    super(now);
  }

  static async open(file: string, { delayMs = 500, now }: { delayMs?: number; now?: () => number } = {}) {
    const store = new JsonFileStore(file, delayMs, now);
    try {
      store.load(JSON.parse(await readFile(file, "utf8")) as Snapshot);
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== "ENOENT") throw err;
    }
    return store;
  }

  protected override changed(): void {
    if (this.timer) return;
    this.timer = setTimeout(() => {
      this.timer = null;
      void this.flush();
    }, this.delayMs);
  }

  /** Writes pending changes now. Call it on shutdown. */
  async flush(): Promise<void> {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    const data = JSON.stringify(this.snapshot());
    this.writing = this.writing.then(async () => {
      await mkdir(dirname(this.file), { recursive: true });
      const tmp = `${this.file}.tmp`;
      await writeFile(tmp, data);
      await rename(tmp, this.file);
    });
    return this.writing;
  }
}
