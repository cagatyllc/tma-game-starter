/**
 * tma-game-starter
 * Copyright (c) 2026 Çağatay Lüleci (cagatyllc)
 * Licensed under the MIT License. See LICENSE in the project root.
 *
 * Draws "Drift" on a 2D canvas. Plain canvas calls, no engine: easy to read
 * and easy to throw away when you plug in Phaser, PixiJS or your own code.
 */

import { clamp } from "../engine/math";
import { createRng, type Rng } from "../engine/rng";
import type { Rock, Sim, SimEvent } from "./sim";

export const PALETTE = {
  void: "#05060f",
  deep: "#0b1030",
  star: "#c9d6ff",
  ship: "#e6edf3",
  flame: "#ffb86b",
  shard: "#91EAE4",
  rock: "#2a3350",
  rockEdge: "#5b6b9a",
  shield: "#86A8E7",
  crash: "#ff7b72",
};

interface Star {
  x: number;
  y: number;
  size: number;
  depth: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

export class Renderer {
  private stars: Star[] = [];
  private particles: Particle[] = [];
  private outlines = new Map<number, Array<[number, number]>>();
  private shake = 0;
  /** Real time, so the star field keeps drifting behind the menus too. */
  private clock = 0;
  private fx: Rng = createRng(7);

  constructor(private ctx: CanvasRenderingContext2D) {}

  resize(width: number, height: number): void {
    const rng = createRng(1);
    const count = Math.round((width * height) / 2600);
    this.stars = Array.from({ length: count }, () => ({
      x: rng.range(0, width),
      y: rng.range(0, height),
      size: rng.range(0.4, 1.6),
      depth: rng.range(0.15, 1),
    }));
  }

  /** Turns game events into particles and screen shake. */
  react(events: SimEvent[]): void {
    for (const e of events) {
      if (e.type === "shard") this.burst(e.x, e.y, PALETTE.shard, 14, 160);
      if (e.type === "crash") {
        this.burst(e.x, e.y, PALETTE.crash, 40, 320);
        this.burst(e.x, e.y, PALETTE.flame, 24, 220);
        this.shake = 12;
      }
    }
  }

  draw(sim: Sim, dt: number): void {
    const { ctx } = this;
    const { width, height } = sim;

    this.clock += dt;
    ctx.save();
    if (this.shake > 0.2) {
      ctx.translate(this.fx.range(-1, 1) * this.shake, this.fx.range(-1, 1) * this.shake);
      this.shake *= Math.pow(0.002, dt);
    }

    const bg = ctx.createLinearGradient(0, 0, 0, height);
    bg.addColorStop(0, PALETTE.void);
    bg.addColorStop(1, PALETTE.deep);
    ctx.fillStyle = bg;
    ctx.fillRect(-20, -20, width + 40, height + 40);

    this.drawStars(sim);
    for (const shard of sim.shards) this.drawShard(shard.x, shard.y, shard.r, sim.elapsed + shard.phase);
    for (const rock of sim.rocks) this.drawRock(rock);
    if (sim.state === "running") this.drawShip(sim);
    this.drawParticles(dt);

    ctx.restore();
  }

  private drawStars(sim: Sim): void {
    const { ctx } = this;
    const scroll = this.clock * 50;
    ctx.fillStyle = PALETTE.star;
    for (const s of this.stars) {
      const y = (s.y + scroll * s.depth) % sim.height;
      ctx.globalAlpha = 0.25 + s.depth * 0.6;
      ctx.fillRect(s.x, y, s.size, s.size * (1 + s.depth * 2));
    }
    ctx.globalAlpha = 1;
  }

  private outline(rock: Rock): Array<[number, number]> {
    let pts = this.outlines.get(rock.id);
    if (!pts) {
      const rng = createRng(rock.shape);
      const n = rng.int(7, 10);
      pts = Array.from({ length: n }, (_, i) => {
        const a = (i / n) * Math.PI * 2;
        const r = rng.range(0.75, 1.1);
        return [Math.cos(a) * r, Math.sin(a) * r] as [number, number];
      });
      this.outlines.set(rock.id, pts);
      // Rocks only live for a few seconds; don't let the cache grow forever.
      if (this.outlines.size > 200) {
        const oldest = this.outlines.keys().next().value;
        if (oldest !== undefined) this.outlines.delete(oldest);
      }
    }
    return pts;
  }

  private drawRock(rock: Rock): void {
    const { ctx } = this;
    const pts = this.outline(rock);
    ctx.save();
    ctx.translate(rock.x, rock.y);
    ctx.rotate(rock.angle);
    ctx.beginPath();
    pts.forEach(([x, y], i) => {
      if (i === 0) ctx.moveTo(x * rock.r, y * rock.r);
      else ctx.lineTo(x * rock.r, y * rock.r);
    });
    ctx.closePath();
    ctx.fillStyle = PALETTE.rock;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = PALETTE.rockEdge;
    ctx.stroke();
    ctx.restore();
  }

  private drawShard(x: number, y: number, r: number, t: number): void {
    const { ctx } = this;
    // A radial gradient is much cheaper than shadowBlur on mobile GPUs.
    const glow = ctx.createRadialGradient(x, y, 0, x, y, r * 2.6);
    glow.addColorStop(0, "rgba(145, 234, 228, 0.45)");
    glow.addColorStop(1, "rgba(145, 234, 228, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(x - r * 3, y - r * 3, r * 6, r * 6);

    const s = r * (0.85 + Math.sin(t * 5) * 0.12);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(t * 1.5);
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.lineTo(s * 0.65, 0);
    ctx.lineTo(0, s);
    ctx.lineTo(-s * 0.65, 0);
    ctx.closePath();
    ctx.fillStyle = PALETTE.shard;
    ctx.fill();
    ctx.restore();
  }

  private drawShip(sim: Sim): void {
    const { ctx } = this;
    const { ship } = sim;
    const tilt = clamp(ship.vx / 900, -0.45, 0.45);

    ctx.save();
    ctx.translate(ship.x, ship.y);
    ctx.rotate(tilt);

    const flame = 10 + Math.sin(sim.elapsed * 40) * 3;
    ctx.beginPath();
    ctx.moveTo(-6, 12);
    ctx.lineTo(0, 12 + flame);
    ctx.lineTo(6, 12);
    ctx.closePath();
    ctx.fillStyle = PALETTE.flame;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(0, -20);
    ctx.lineTo(14, 14);
    ctx.lineTo(0, 8);
    ctx.lineTo(-14, 14);
    ctx.closePath();
    ctx.fillStyle = PALETTE.ship;
    ctx.fill();

    if (sim.shield > 0) {
      // Blink faster as the shield runs out.
      const on = sim.shield > 0.8 || Math.floor(sim.shield * 12) % 2 === 0;
      if (on) {
        ctx.beginPath();
        ctx.arc(0, 0, 28, 0, Math.PI * 2);
        ctx.strokeStyle = PALETTE.shield;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  private burst(x: number, y: number, color: string, count: number, speed: number): void {
    for (let i = 0; i < count; i++) {
      const a = this.fx.range(0, Math.PI * 2);
      const v = this.fx.range(0.2, 1) * speed;
      const life = this.fx.range(0.35, 0.8);
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        life,
        maxLife: life,
        color,
        size: this.fx.range(1.5, 3.5),
      });
    }
  }

  private drawParticles(dt: number): void {
    const { ctx } = this;
    for (const p of this.particles) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.pow(0.08, dt);
      p.vy *= Math.pow(0.08, dt);
      ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
    this.particles = this.particles.filter((p) => p.life > 0);
  }
}
