"use client";

import { useEffect, useRef } from "react";
import type { AgentState, AgentStatus, EquityPoint, OpenPosition } from "@/lib/types";

const STALE_MS = 24 * 60 * 60 * 1000;
const W = 200;
const H = 104;
const FLOOR = 82;

const INK = "#f5f8ff";
const MUTED = "#9aa3b2";
const FAINT = "#6d7585";
const LINE = "#2a2e38";
const WALL = "#12141a";
const GREEN = "#99ffbc";
const RED = "#ff3d5e";
const CYAN = "#00ffff";
const MAGENTA = "#ff00f2";

const LABELS: Record<AgentState, string> = {
  idle: "Idle",
  researching: "Researching",
  trading: "Trading",
  waiting: "Waiting",
  celebrating: "Celebrating",
  licking_wounds: "Licking wounds",
};

const STATIONS: Record<Exclude<AgentState, "idle">, number> = {
  researching: 16,
  trading: 86,
  waiting: 154,
  celebrating: 86,
  licking_wounds: 86,
};

type Pose = "stand" | "walk" | "slump" | "jump";

export function AgentRoom({
  status,
  positions,
  equity,
}: {
  status: AgentStatus | null;
  positions: OpenPosition[];
  equity: EquityPoint[];
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const live = resolveStatus(status);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const root = document.documentElement;
    let frame = 0;
    let x = stationX(live.state);
    let target = x;
    let wanderAt = 0;
    let last = performance.now();
    const bits: Bit[] = [];

    const paint = (now: number, animate: boolean) => {
      const dt = animate ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      const active = root.dataset.theme === "d";
      if (!active) return;
      const mode = resolveStatus(status).state;
      if (mode === "idle") {
        wanderAt -= dt;
        if (wanderAt <= 0) {
          const spots = [16, 86, 130, 154];
          target = spots[Math.floor(Math.random() * spots.length)];
          wanderAt = 3.2 + Math.random() * 2;
        }
      } else {
        target = stationX(mode);
      }
      if (animate) {
        const step = 42 * dt;
        if (Math.abs(target - x) <= step) x = target;
        else x += Math.sign(target - x) * step;
      } else {
        x = target;
      }
      const moving = Math.abs(target - x) > 0.6;
      const pose: Pose = mode === "licking_wounds" && !moving ? "slump" : mode === "celebrating" && !moving ? "jump" : moving ? "walk" : "stand";
      const hop = pose === "jump" && animate ? Math.abs(Math.sin(now / 180)) * 8 : pose === "jump" ? 6 : 0;
      if (animate && mode === "celebrating" && bits.length < 18 && Math.random() < 0.4) {
        bits.push({ x: x + 4, y: FLOOR - 20 - hop, vy: -18 - Math.random() * 20, life: 1 });
      }
      for (const bit of bits) {
        bit.y += bit.vy * dt;
        bit.vy += 30 * dt;
        bit.life -= dt * 0.6;
      }
      for (let i = bits.length - 1; i >= 0; i -= 1) if (bits[i].life <= 0 || bits[i].y > FLOOR) bits.splice(i, 1);

      ctx.clearRect(0, 0, W, H);
      drawRoom(ctx, now, animate, mode, positions, equity);
      drawAgent(ctx, Math.round(x), FLOOR - hop, pose, moving ? Math.floor(now / 160) % 2 : 0, target < x);
      for (const bit of bits) {
        ctx.fillStyle = GREEN;
        ctx.fillRect(Math.round(bit.x), Math.round(bit.y), 2, 2);
      }
    };

    const tick = (now: number) => {
      paint(now, true);
      frame = requestAnimationFrame(tick);
    };

    const start = () => {
      cancelAnimationFrame(frame);
      const reduced = motion.matches;
      paint(performance.now(), false);
      canvas.dataset.ready = "1";
      if (!reduced && root.dataset.theme === "d") frame = requestAnimationFrame(tick);
    };

    const observer = new MutationObserver(start);
    observer.observe(root, { attributes: true, attributeFilter: ["data-theme"] });
    motion.addEventListener("change", start);
    start();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      motion.removeEventListener("change", start);
    };
  }, [status, positions, equity]);

  return (
    <aside className="agent-room" aria-label="Agent room">
      <p className="agent-kicker">Agent room</p>
      <canvas ref={canvasRef} width={W} height={H} className="agent-canvas" aria-hidden="true" />
      <p className="agent-status">{live.line}</p>
    </aside>
  );
}

function resolveStatus(status: AgentStatus | null): { state: AgentState; line: string } {
  const state = normalizeState(status?.state);
  const stamp = status?.updatedAt ? Date.parse(status.updatedAt) : Number.NaN;
  const fresh = Number.isFinite(stamp) && Date.now() - stamp <= STALE_MS;
  if (!state || !fresh || state === "idle") {
    return { state: "idle", line: "Idle: wandering the room" };
  }
  const detail = (status?.message || "").trim();
  return { state, line: detail ? `${LABELS[state]}: ${detail}` : LABELS[state] };
}

function normalizeState(value: string | undefined): AgentState | null {
  if (
    value === "idle" ||
    value === "researching" ||
    value === "trading" ||
    value === "waiting" ||
    value === "celebrating" ||
    value === "licking_wounds"
  ) {
    return value;
  }
  return null;
}

function stationX(state: AgentState) {
  if (state === "idle") return 86;
  return STATIONS[state];
}

function drawRoom(
  ctx: CanvasRenderingContext2D,
  now: number,
  animate: boolean,
  mode: AgentState,
  positions: OpenPosition[],
  equity: EquityPoint[],
) {
  ctx.fillStyle = "#0b0c0f";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = WALL;
  ctx.fillRect(0, 14, W, FLOOR - 14);
  ctx.fillStyle = "#0e1016";
  ctx.fillRect(0, FLOOR, W, H - FLOOR);
  ctx.fillStyle = LINE;
  ctx.fillRect(0, FLOOR, W, 1);

  drawMark(ctx, 8, 16);
  drawBoard(ctx, now, animate && mode === "researching");
  drawScreen(ctx, equity);
  drawDesk(ctx, positions, mode === "trading" && (!animate || Math.floor(now / 280) % 2 === 0));
  drawCoffee(ctx, now, animate && (mode === "waiting" || mode === "idle"));
  drawPlant(ctx, 164, 64);
  drawTicker(ctx, now, animate, positions);
}

function drawMark(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.fillStyle = CYAN;
  ctx.beginPath();
  ctx.moveTo(x + 8, y);
  ctx.lineTo(x + 4, y + 7);
  ctx.lineTo(x, y + 7);
  ctx.lineTo(x + 5, y);
  ctx.fill();
  ctx.fillStyle = MAGENTA;
  ctx.beginPath();
  ctx.moveTo(x + 9, y + 8);
  ctx.lineTo(x + 5, y + 15);
  ctx.lineTo(x + 1, y + 15);
  ctx.lineTo(x + 6, y + 8);
  ctx.fill();
}

function drawBoard(ctx: CanvasRenderingContext2D, now: number, writing: boolean) {
  ctx.fillStyle = LINE;
  ctx.fillRect(36, 24, 46, 34);
  ctx.fillStyle = "#e7edf7";
  ctx.fillRect(38, 26, 42, 30);
  ctx.fillStyle = "#8b93a3";
  for (let i = 0; i < 4; i += 1) ctx.fillRect(42, 30 + i * 6, 18 + ((i * 7) % 12), 1);
  ctx.fillStyle = FAINT;
  ctx.fillRect(62, 32, 8, 14);
  ctx.fillStyle = INK;
  ctx.fillRect(63, 40, 6, 1);
  if (writing) {
    const tip = 30 + (Math.floor(now / 180) % 4) * 6;
    ctx.fillStyle = "#3a4150";
    ctx.fillRect(58, tip, 3, 2);
  }
}

function drawScreen(ctx: CanvasRenderingContext2D, equity: EquityPoint[]) {
  ctx.fillStyle = LINE;
  ctx.fillRect(128, 22, 40, 30);
  ctx.fillStyle = "#0b0c0f";
  ctx.fillRect(130, 24, 36, 26);
  const series = equity.length > 1 ? equity : [{ t: "", equity: 1 }, { t: "", equity: 1 }];
  const values = series.map((point) => point.equity);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  ctx.fillStyle = INK;
  for (let i = 1; i < series.length; i += 1) {
    const x0 = 132 + ((i - 1) / (series.length - 1)) * 32;
    const y0 = 46 - ((series[i - 1].equity - min) / span) * 18;
    const x1 = 132 + (i / (series.length - 1)) * 32;
    const y1 = 46 - ((series[i].equity - min) / span) * 18;
    ctx.fillRect(Math.round(x0), Math.round(y0), Math.max(1, Math.round(x1 - x0)), 1);
  }
}

function drawDesk(ctx: CanvasRenderingContext2D, positions: OpenPosition[], flash: boolean) {
  const left = positions[0];
  const right = positions[1] || positions[0];
  monitor(ctx, 72, 46, left, false);
  monitor(ctx, 96, 46, right, flash);
  ctx.fillStyle = "#1a1d24";
  ctx.fillRect(68, 74, 56, 8);
  ctx.fillRect(72, 82, 2, 6);
  ctx.fillRect(118, 82, 2, 6);
}

function monitor(ctx: CanvasRenderingContext2D, x: number, y: number, position: OpenPosition | undefined, flash: boolean) {
  ctx.fillStyle = "#232833";
  ctx.fillRect(x, y, 22, 20);
  ctx.fillStyle = flash ? "#1a2740" : "#0b0c0f";
  ctx.fillRect(x + 2, y + 2, 18, 14);
  ctx.fillRect(x + 9, y + 20, 4, 3);
  if (!position) return;
  const width = Math.max(1, Math.round(16 * clamp(position.currentPrice, 0, 1)));
  ctx.fillStyle = "#2c3340";
  ctx.fillRect(x + 3, y + 8, 16, 3);
  ctx.fillStyle = INK;
  ctx.fillRect(x + 3, y + 8, width, 3);
  if (position.unrealizedPnl > 0) ctx.fillStyle = GREEN;
  else if (position.unrealizedPnl < 0) ctx.fillStyle = RED;
  else ctx.fillStyle = FAINT;
  ctx.fillRect(x + 3, y + 13, 4, 2);
}

function drawCoffee(ctx: CanvasRenderingContext2D, now: number, steamOn: boolean) {
  ctx.fillStyle = "#232833";
  ctx.fillRect(176, 58, 14, 18);
  ctx.fillStyle = "#3a4150";
  ctx.fillRect(178, 62, 6, 5);
  ctx.fillStyle = MUTED;
  ctx.fillRect(190, 64, 4, 2);
  ctx.fillStyle = LINE;
  ctx.fillRect(176, 76, 14, 6);
  if (!steamOn) return;
  ctx.fillStyle = "#c2d6ff";
  const puff = Math.floor(now / 200) % 3;
  ctx.fillRect(180 + (puff % 2), 52 - puff * 2, 2, 2);
  ctx.fillRect(184, 50 - ((puff + 1) % 3) * 2, 2, 2);
}

function drawPlant(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.fillStyle = "#3a4150";
  ctx.fillRect(x, y + 12, 10, 6);
  ctx.fillStyle = MUTED;
  ctx.fillRect(x + 3, y + 6, 4, 6);
  ctx.fillRect(x, y + 4, 5, 4);
  ctx.fillRect(x + 5, y, 5, 5);
  ctx.fillStyle = "#c2d6ff";
  ctx.fillRect(x + 6, y + 1, 2, 2);
}

function drawTicker(ctx: CanvasRenderingContext2D, now: number, animate: boolean, positions: OpenPosition[]) {
  const text = positions.length
    ? positions.map((position) => `${position.market} ${position.side} ${position.currentPrice.toFixed(2)}`).join("    ")
    : "No open positions";
  ctx.fillStyle = "#0b0c0f";
  ctx.fillRect(0, 0, W, 12);
  ctx.fillStyle = LINE;
  ctx.fillRect(0, 12, W, 1);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, 12);
  ctx.clip();
  ctx.fillStyle = MUTED;
  ctx.font = "8px sans-serif";
  ctx.textBaseline = "top";
  const width = Math.max(ctx.measureText(text).width, 40);
  const gap = width + 28;
  const shift = animate ? (now / 28) % gap : 0;
  ctx.fillText(text, 6 - shift, 2);
  ctx.fillText(text, 6 - shift + gap, 2);
  ctx.restore();
}

function drawAgent(ctx: CanvasRenderingContext2D, x: number, foot: number, pose: Pose, frame: number, faceLeft: boolean) {
  const sprite = pose === "slump" ? SLUMP : pose === "walk" && frame === 1 ? WALK : STAND;
  const scale = 2;
  const top = foot - sprite.length * scale;
  ctx.save();
  if (faceLeft) {
    ctx.translate(x + sprite[0].length * scale, 0);
    ctx.scale(-1, 1);
    blit(ctx, sprite, 0, top, scale);
  } else {
    blit(ctx, sprite, x, top, scale);
  }
  ctx.restore();
}

function blit(ctx: CanvasRenderingContext2D, rows: string[], x: number, y: number, scale = 1) {
  rows.forEach((row, dy) => {
    for (let dx = 0; dx < row.length; dx += 1) {
      const cell = row[dx];
      if (cell === ".") continue;
      ctx.fillStyle = cell === "e" ? "#0b0c0f" : cell === "s" ? MUTED : INK;
      ctx.fillRect(x + dx * scale, y + dy * scale, scale, scale);
    }
  });
}

const STAND = [
  ".hhhh.",
  "hhhhhh",
  "hheehh",
  "hhhhhh",
  ".ssss.",
  "ssssss",
  "s.ss.s",
  ".s..s.",
  "s....s",
];

const WALK = [
  ".hhhh.",
  "hhhhhh",
  "hheehh",
  "hhhhhh",
  ".ssss.",
  "ssssss",
  "s.ss.s",
  "s....s",
  ".s..s.",
];

const SLUMP = [
  "..hhhh",
  ".hhee.",
  "hhhhh.",
  ".ssss.",
  "ssssss",
  "s.ss.s",
  ".ssss.",
];

type Bit = { x: number; y: number; vy: number; life: number };

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}
