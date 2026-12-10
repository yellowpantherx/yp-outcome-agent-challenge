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

const ROOM = {
  hero: [360, 200],
  wide: [640, 210],
  side: [300, 176],
  phone: [320, 180],
} as const;

export type RoomVariant = keyof typeof ROOM;

export function AgentRoom({
  status,
  positions,
  equity,
  variant = "side",
}: {
  status: AgentStatus | null;
  positions: OpenPosition[];
  equity: EquityPoint[];
  variant?: RoomVariant;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const live = resolveStatus(status);
  const [roomW, roomH] = ROOM[variant];

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const root = document.documentElement;
    let frame = 0;
    let x = stationX(canvas.width, live.state);
    let target = x;
    let wanderAt = 0;
    let last = performance.now();
    const bits: Bit[] = [];

    const paint = (now: number, animate: boolean) => {
      const dt = animate ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      const width = canvas.width;
      const floor = Math.round(canvas.height * 0.8);
      const mode = resolveStatus(status).state;
      if (mode === "idle") {
        wanderAt -= dt;
        if (wanderAt <= 0) {
          const spots = [0.06, 0.4, 0.58, 0.74].map((part) => Math.round(width * part));
          target = spots[Math.floor(Math.random() * spots.length)];
          wanderAt = 3.2 + Math.random() * 2;
        }
      } else {
        target = stationX(width, mode);
      }
      if (animate) {
        const step = 36 * dt;
        if (Math.abs(target - x) <= step) x = target;
        else x += Math.sign(target - x) * step;
      } else {
        x = target;
      }
      const moving = Math.abs(target - x) > 0.6;
      const pose: Pose = mode === "licking_wounds" && !moving ? "slump" : mode === "celebrating" && !moving ? "jump" : moving ? "walk" : "stand";
      const hop = pose === "jump" && animate ? Math.abs(Math.sin(now / 180)) * 8 : pose === "jump" ? 6 : 0;
      if (animate && mode === "celebrating" && bits.length < 18 && Math.random() < 0.4) {
        bits.push({ x: x + 4, y: floor - 20 - hop, vy: -18 - Math.random() * 20, life: 1 });
      }
      for (const bit of bits) {
        bit.y += bit.vy * dt;
        bit.vy += 30 * dt;
        bit.life -= dt * 0.6;
      }
      for (let i = bits.length - 1; i >= 0; i -= 1) if (bits[i].life <= 0 || bits[i].y > floor) bits.splice(i, 1);

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      drawRoom(ctx, now, animate, mode, positions, equity);
      drawAgent(ctx, Math.round(x), floor - hop, pose, moving ? Math.floor(now / 160) % 2 : 0, target < x);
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
      if (!reduced) frame = requestAnimationFrame(tick);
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
  }, [status, positions, equity, live.state]);

  return (
    <aside className="agent-room" aria-label="Agent room">
      <div className="agent-top">
        <span className="live-pill"><i />Live</span>
        <p className="agent-status">{live.line}</p>
      </div>
      <canvas ref={canvasRef} width={roomW} height={roomH} className="agent-canvas" aria-hidden="true" />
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

function stationX(width: number, state: AgentState) {
  const spot = state === "researching" ? 0.06 : state === "waiting" ? 0.74 : 0.4;
  return Math.round(width * spot);
}

function drawRoom(
  ctx: CanvasRenderingContext2D,
  now: number,
  animate: boolean,
  mode: AgentState,
  positions: OpenPosition[],
  equity: EquityPoint[],
) {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  const floor = Math.round(h * 0.8);
  const boardX = Math.round(w * 0.08);
  const deskX = Math.round(w * 0.34);
  const screenX = Math.min(Math.round(w * 0.56), w - 92);
  const coffeeX = w - 28;
  const plantX = w - 62;
  ctx.fillStyle = "#0b0c0f";
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = WALL;
  ctx.fillRect(0, 14, w, floor - 14);
  ctx.fillStyle = "#0e1016";
  ctx.fillRect(0, floor, w, h - floor);
  ctx.fillStyle = LINE;
  ctx.fillRect(0, floor, w, 1);

  drawMark(ctx, 8, 16);
  drawBoard(ctx, boardX, floor, now, animate && mode === "researching");
  drawScreen(ctx, screenX, floor, equity);
  drawDesk(ctx, deskX, floor, positions, mode === "trading" && (!animate || Math.floor(now / 280) % 2 === 0), now);
  drawCoffee(ctx, coffeeX, floor, now, animate && (mode === "waiting" || mode === "idle"));
  if (plantX > screenX + 46) drawPlant(ctx, plantX, floor - 22);
  scanRoom(ctx, w, floor);
  drawTicker(ctx, w, now, animate, positions);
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

function drawBoard(ctx: CanvasRenderingContext2D, x: number, floor: number, now: number, writing: boolean) {
  const y = Math.max(18, floor - 56);
  ctx.fillStyle = LINE;
  ctx.fillRect(x, y, 46, 34);
  ctx.fillStyle = "#e7edf7";
  ctx.fillRect(x + 2, y + 2, 42, 30);
  ctx.fillStyle = "#8b93a3";
  for (let i = 0; i < 4; i += 1) ctx.fillRect(x + 6, y + 6 + i * 6, 18 + ((i * 7) % 12), 1);
  ctx.fillStyle = FAINT;
  ctx.fillRect(x + 26, y + 8, 8, 14);
  ctx.fillStyle = INK;
  ctx.fillRect(x + 27, y + 16, 6, 1);
  if (writing) {
    const tip = y + 6 + (Math.floor(now / 180) % 4) * 6;
    ctx.fillStyle = "#3a4150";
    ctx.fillRect(x + 22, tip, 3, 2);
  }
}

function drawScreen(ctx: CanvasRenderingContext2D, x: number, floor: number, equity: EquityPoint[]) {
  const y = Math.max(18, floor - 58);
  ctx.fillStyle = LINE;
  ctx.fillRect(x, y, 40, 30);
  ctx.fillStyle = "#0b0c0f";
  ctx.fillRect(x + 2, y + 2, 36, 26);
  const series = equity.length > 1 ? equity : [{ t: "", equity: 1 }, { t: "", equity: 1 }];
  const values = series.map((point) => point.equity);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  ctx.fillStyle = INK;
  for (let i = 1; i < series.length; i += 1) {
    const x0 = x + 4 + ((i - 1) / (series.length - 1)) * 32;
    const y0 = y + 22 - ((series[i - 1].equity - min) / span) * 16;
    const x1 = x + 4 + (i / (series.length - 1)) * 32;
    const y1 = y + 22 - ((series[i].equity - min) / span) * 16;
    ctx.fillRect(Math.round(x0), Math.round(y0), Math.max(1, Math.round(x1 - x0)), 1);
  }
}

function drawDesk(ctx: CanvasRenderingContext2D, x: number, floor: number, positions: OpenPosition[], flash: boolean, now: number) {
  const left = positions[0];
  const right = positions[1] || positions[0];
  const deskY = floor - 8;
  monitor(ctx, x + 2, deskY - 30, left, false, now);
  monitor(ctx, x + 36, deskY - 30, right, flash, now + 200);
  ctx.fillStyle = "#1a1d24";
  ctx.fillRect(x, deskY, 72, 8);
  ctx.fillRect(x + 6, floor, 3, Math.max(0, ctx.canvas.height - floor));
  ctx.fillRect(x + 64, floor, 3, Math.max(0, ctx.canvas.height - floor));
}

function monitor(ctx: CanvasRenderingContext2D, x: number, y: number, position: OpenPosition | undefined, flash: boolean, now = 0) {
  ctx.save();
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = "#c2d6ff";
  ctx.fillRect(x - 3, y - 3, 34, 32);
  ctx.restore();
  ctx.fillStyle = "#232833";
  ctx.fillRect(x, y, 28, 24);
  ctx.fillStyle = flash ? "#243044" : "#0b0c0f";
  ctx.fillRect(x + 2, y + 2, 24, 18);
  ctx.fillRect(x + 12, y + 24, 4, 3);
  if (!position) return;
  const wobble = Math.sin(now / 420 + x) * 0.035;
  const level = clamp(position.currentPrice + wobble, 0.08, 0.92);
  const width = Math.max(2, Math.round(20 * level));
  ctx.fillStyle = "#2c3340";
  ctx.fillRect(x + 4, y + 8, 20, 4);
  ctx.fillStyle = INK;
  ctx.fillRect(x + 4, y + 8, width, 4);
  ctx.fillStyle = position.side === "YES" ? "#c2d6ff" : "#8b97ad";
  ctx.fillRect(x + 4, y + 4, position.side === "YES" ? 6 : 5, 2);
  if (position.unrealizedPnl > 0) ctx.fillStyle = GREEN;
  else if (position.unrealizedPnl < 0) ctx.fillStyle = RED;
  else ctx.fillStyle = FAINT;
  ctx.fillRect(x + 4, y + 15, 6, 2);
}

function drawCoffee(ctx: CanvasRenderingContext2D, x: number, floor: number, now: number, steamOn: boolean) {
  const y = floor - 32;
  ctx.fillStyle = "#1c2028";
  ctx.fillRect(x - 1, y + 20, 18, 12);
  ctx.fillStyle = "#232833";
  ctx.fillRect(x, y + 4, 16, 20);
  ctx.fillStyle = "#3a4150";
  ctx.fillRect(x + 3, y + 8, 7, 6);
  ctx.fillStyle = MUTED;
  ctx.fillRect(x + 16, y + 10, 5, 3);
  ctx.fillStyle = "#c2d6ff";
  ctx.fillRect(x + 4, y + 16, 5, 2);
  if (!steamOn) return;
  ctx.fillStyle = "#c2d6ff";
  const puff = Math.floor(now / 200) % 3;
  ctx.fillRect(x + 4 + (puff % 2), y - 6 - puff * 2, 2, 2);
  ctx.fillRect(x + 8, y - 8 - ((puff + 1) % 3) * 2, 2, 2);
}

function drawPlant(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.fillStyle = "#3a4150";
  ctx.fillRect(x + 2, y + 16, 12, 7);
  ctx.fillStyle = "#2a2e38";
  ctx.fillRect(x + 4, y + 14, 8, 3);
  ctx.fillStyle = MUTED;
  ctx.fillRect(x + 6, y + 8, 4, 6);
  ctx.fillRect(x + 1, y + 6, 6, 5);
  ctx.fillRect(x + 7, y + 2, 7, 6);
  ctx.fillRect(x + 4, y + 4, 5, 4);
  ctx.fillStyle = "#c2d6ff";
  ctx.fillRect(x + 9, y + 3, 2, 2);
  ctx.fillRect(x + 3, y + 7, 2, 2);
}

function scanRoom(ctx: CanvasRenderingContext2D, width: number, floor: number) {
  ctx.save();
  ctx.globalAlpha = 0.14;
  ctx.fillStyle = "#000000";
  for (let y = 16; y < floor; y += 3) ctx.fillRect(0, y, width, 1);
  ctx.globalAlpha = 0.35;
  ctx.fillRect(0, floor - 8, width, 10);
  ctx.restore();
}

function drawTicker(ctx: CanvasRenderingContext2D, width: number, now: number, animate: boolean, positions: OpenPosition[]) {
  const text = positions.length
    ? positions.map((position) => `${position.market} ${position.side} ${position.currentPrice.toFixed(2)}`).join("    ")
    : "No open positions";
  ctx.fillStyle = "#0b0c0f";
  ctx.fillRect(0, 0, width, 12);
  ctx.fillStyle = LINE;
  ctx.fillRect(0, 12, width, 1);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, width, 12);
  ctx.clip();
  ctx.fillStyle = MUTED;
  ctx.font = "8px sans-serif";
  ctx.textBaseline = "top";
  const textWidth = Math.max(ctx.measureText(text).width, 40);
  const gap = textWidth + 28;
  const shift = animate ? (now / 45) % gap : 0;
  ctx.fillText(text, 6 - shift, 2);
  ctx.fillText(text, 6 - shift + gap, 2);
  ctx.restore();
}

function drawAgent(ctx: CanvasRenderingContext2D, x: number, foot: number, pose: Pose, frame: number, faceLeft: boolean) {
  const sprite = pose === "slump" ? SLUMP : pose === "walk" && frame === 1 ? WALK : STAND;
  const scale = 3;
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
