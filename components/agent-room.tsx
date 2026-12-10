"use client";

import { useEffect, useRef } from "react";
import type { AgentState, AgentStatus, EquityPoint, OpenPosition } from "@/lib/types";

const STALE_MS = 24 * 60 * 60 * 1000;
const INK = "#f5f8ff";
const BLUE = "#c2d6ff";
const GREEN = "#99ffbc";
const RED = "#ff3d5e";
const MARK = "#F5F5F5";
const MARK_TOP =
  "M328.373 0L232.985 181.528H130.652L128.14 186.798L106.792 231.575H0L78.0242 83.4806H88.5718C144.657 83.4806 196.284 51.3822 225.378 0H328.373Z";
const MARK_BOTTOM =
  "M351 200.059L273.128 348.609H262.594C206.313 348.609 154.729 380.585 125.575 432.318H22.5811L118.118 250.24H220.414L222.94 245.014L244.663 200.059H351Z";

const LABELS: Record<AgentState, string> = {
  idle: "Idle",
  researching: "Researching",
  trading: "Trading",
  waiting: "Waiting",
  celebrating: "Celebrating",
  licking_wounds: "Licking wounds",
};

type Pose = "stand" | "walk" | "type" | "slump" | "jump";

const ROOM = {
  hero: [640, 280],
  wide: [960, 320],
  side: [640, 280],
  phone: [640, 300],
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
    let frame = 0;
    let x = 0;
    let target = 0;
    let ready = false;
    let wanderAt = 0;
    let last = performance.now();
    const bits: Bit[] = [];

    const fit = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cssW = Math.max(32, rect.width);
      const cssH = Math.max(32, rect.height);
      const bw = Math.floor(cssW * dpr);
      const bh = Math.floor(cssH * dpr);
      if (canvas.width !== bw || canvas.height !== bh) {
        canvas.width = bw;
        canvas.height = bh;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return { w: cssW, h: cssH };
    };

    const paint = (now: number, animate: boolean) => {
      const { w, h } = fit();
      if (w < 40 || h < 40) return;
      const dt = animate ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      const floor = Math.round(h * 0.68);
      const mode = resolveStatus(status).state;
      const places = stations(w);
      if (!ready) {
        x = places[mode === "idle" ? "desk" : mode === "researching" ? "board" : mode === "waiting" ? "coffee" : "desk"];
        target = x;
        ready = true;
      }
      if (mode === "idle") {
        wanderAt -= dt;
        if (wanderAt <= 0) {
          const keys = ["board", "desk", "coffee"] as const;
          target = places[keys[Math.floor(Math.random() * keys.length)]];
          wanderAt = 3.4 + Math.random() * 1.8;
        }
      } else {
        target = places[mode === "researching" ? "board" : mode === "waiting" ? "coffee" : "desk"];
      }
      const speed = Math.max(50, w * 0.18);
      if (animate) {
        const step = speed * dt;
        if (Math.abs(target - x) <= step) x = target;
        else x += Math.sign(target - x) * step;
      } else {
        x = target;
      }
      const moving = Math.abs(target - x) > 1;
      const pose: Pose = moving
        ? "walk"
        : mode === "licking_wounds"
          ? "slump"
          : mode === "celebrating"
            ? "jump"
            : mode === "trading"
              ? "type"
              : "stand";
      const scale = Math.max(2, Math.round(h * 0.3 / 16));
      const hop = pose === "jump" ? (animate ? Math.abs(Math.sin(now / 170)) * scale * 3 : scale * 2) : 0;
      if (animate && mode === "celebrating" && bits.length < 16 && Math.random() < 0.35) {
        bits.push({ x: x + scale * 4, y: floor - scale * 14 - hop, vy: -30 - Math.random() * 20, life: 1 });
      }
      for (const bit of bits) {
        bit.y += bit.vy * dt;
        bit.vy += 50 * dt;
        bit.life -= dt * 0.55;
      }
      for (let i = bits.length - 1; i >= 0; i -= 1) if (bits[i].life <= 0 || bits[i].y > floor) bits.splice(i, 1);

      drawOffice(ctx, w, h, floor, now, animate, mode, positions, equity, status?.message || "");
      drawAgent(ctx, x, floor - hop, pose, animate ? Math.floor(now / 140) % 2 : 0, target < x, scale);
      ctx.fillStyle = GREEN;
      for (const bit of bits) ctx.fillRect(Math.round(bit.x), Math.round(bit.y), scale, scale);
    };

    const tick = (now: number) => {
      paint(now, true);
      frame = requestAnimationFrame(tick);
    };
    const start = () => {
      cancelAnimationFrame(frame);
      paint(performance.now(), false);
      canvas.dataset.ready = "1";
      if (!motion.matches) frame = requestAnimationFrame(tick);
    };
    const observer = new ResizeObserver(start);
    observer.observe(canvas);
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

function stations(width: number) {
  return {
    board: Math.round(width * 0.14),
    desk: Math.round(width * 0.42),
    coffee: Math.round(width * 0.74),
  };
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

function drawOffice(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  floor: number,
  now: number,
  animate: boolean,
  mode: AgentState,
  positions: OpenPosition[],
  equity: EquityPoint[],
  message: string,
) {
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "#10131a";
  ctx.fillRect(0, 0, w, floor);
  for (let i = 0; i < 6; i += 1) {
    ctx.fillStyle = i % 2 ? "#141820" : "#12151c";
    ctx.fillRect((w / 6) * i, 18, w / 6 - 2, floor - 28);
  }
  ctx.fillStyle = "#1c2433";
  ctx.fillRect(0, floor - 8, w, 8);

  const sky = { x: w * 0.3, y: h * 0.08, w: w * 0.24, h: floor * 0.42 };
  drawWindow(ctx, sky, now, animate);
  drawSign(ctx, w * 0.58, h * 0.07, Math.min(w * 0.1, h * 0.34));
  drawBoard(ctx, w * 0.72, h * 0.07, w * 0.24, floor * 0.4, positions, now);
  drawWhiteboard(ctx, w * 0.03, h * 0.1, w * 0.18, floor * 0.38, message);
  drawShelf(ctx, w * 0.015, floor - h * 0.22, w * 0.07, h * 0.2);
  drawTrophies(ctx, w * 0.1, floor - h * 0.16, w * 0.08);
  drawRack(ctx, w * 0.9, floor - h * 0.24, now, animate);

  ctx.fillStyle = "#0c0e13";
  ctx.fillRect(0, floor, w, h - floor);
  ctx.strokeStyle = "#1a2030";
  ctx.lineWidth = 1;
  for (let i = 1; i <= 6; i += 1) {
    const y = floor + ((h - floor) * i) / 7;
    const inset = (i / 7) * w * 0.12;
    ctx.beginPath();
    ctx.moveTo(inset, y);
    ctx.lineTo(w - inset, y);
    ctx.stroke();
  }
  ctx.fillStyle = "#151a24";
  ctx.fillRect(w * 0.28, floor + 4, w * 0.4, Math.max(8, (h - floor) * 0.45));
  ctx.strokeStyle = BLUE;
  ctx.globalAlpha = 0.35;
  ctx.strokeRect(w * 0.28, floor + 4, w * 0.4, Math.max(8, (h - floor) * 0.45));
  ctx.globalAlpha = 1;

  lamp(ctx, w * 0.48, floor - 6, w * 0.18, animate ? now : 0);
  drawDesk(ctx, w * 0.34, floor, w * 0.3, positions, equity, now, animate, mode === "trading");
  drawCoffeeMachine(ctx, w * 0.7, floor, now, animate);
  drawPlant(ctx, w * 0.22, floor);

  drawTicker(ctx, w, now, animate, positions);
}

function drawWindow(ctx: CanvasRenderingContext2D, box: { x: number; y: number; w: number; h: number }, now: number, animate: boolean) {
  ctx.fillStyle = "#0b0c0f";
  ctx.fillRect(box.x, box.y, box.w, box.h);
  ctx.strokeStyle = BLUE;
  ctx.strokeRect(box.x, box.y, box.w, box.h);
  const towers = [0.08, 0.22, 0.4, 0.55, 0.72, 0.86];
  towers.forEach((start, index) => {
    const bh = box.h * (0.35 + (index % 3) * 0.16);
    ctx.fillStyle = index % 2 ? "#161b26" : "#121722";
    ctx.fillRect(box.x + box.w * start, box.y + box.h - bh, box.w * 0.12, bh);
    for (let row = 2; row < bh; row += 7) {
      const on = !animate || Math.sin(now / 700 + index * 2 + row) > 0;
      if (!on) continue;
      ctx.fillStyle = (index + row) % 4 === 0 ? BLUE : INK;
      ctx.globalAlpha = 0.8;
      ctx.fillRect(box.x + box.w * start + 3, box.y + box.h - bh + row, 2, 2);
      ctx.globalAlpha = 1;
    }
  });
}

function drawSign(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  const pw = size * (351 / 433);
  ctx.fillStyle = "#0b0c0f";
  ctx.fillRect(x - 6, y - 6, pw + 12, size + 12);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.strokeRect(x - 6, y - 6, pw + 12, size + 12);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(pw / 351, size / 433);
  ctx.fillStyle = MARK;
  ctx.fill(new Path2D(MARK_TOP));
  ctx.fill(new Path2D(MARK_BOTTOM));
  ctx.restore();
}

function drawBoard(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  bw: number,
  bh: number,
  positions: OpenPosition[],
  now: number,
) {
  ctx.fillStyle = "#0e121a";
  ctx.fillRect(x, y, bw, bh);
  ctx.strokeStyle = BLUE;
  ctx.strokeRect(x, y, bw, bh);
  const market = positions[0];
  ctx.fillStyle = INK;
  ctx.font = "11px Inter, sans-serif";
  ctx.textBaseline = "top";
  const title = market ? trim(market.market, 22) : "No open market";
  ctx.fillText(title, x + 8, y + 8);
  if (market) {
    const level = clamp(market.currentPrice, 0.05, 0.95);
    ctx.fillStyle = "#1c2433";
    ctx.fillRect(x + 8, y + 28, bw - 16, 8);
    ctx.fillStyle = INK;
    ctx.fillRect(x + 8, y + 28, (bw - 16) * level, 8);
    ctx.fillStyle = market.unrealizedPnl >= 0 ? GREEN : RED;
    ctx.font = "12px Inter, sans-serif";
    ctx.fillText(`${market.side}  ${market.currentPrice.toFixed(2)}`, x + 8, y + 42);
  }
  const clock = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kuala_Lumpur",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(now));
  ctx.fillStyle = BLUE;
  ctx.font = "11px Inter, sans-serif";
  ctx.fillText(`${clock} MYT`, x + 8, y + bh - 18);
}

function drawWhiteboard(ctx: CanvasRenderingContext2D, x: number, y: number, bw: number, bh: number, message: string) {
  ctx.fillStyle = "#d5dced";
  ctx.fillRect(x, y, bw, bh);
  ctx.strokeStyle = "#8ea0b8";
  ctx.strokeRect(x, y, bw, bh);
  ctx.fillStyle = "#3a4d66";
  ctx.font = "10px Inter, sans-serif";
  const words = trim(message || "Watch the book", 42);
  wrapText(ctx, words, x + 6, y + 8, bw - 12, 12);
}

function drawShelf(ctx: CanvasRenderingContext2D, x: number, y: number, bw: number, bh: number) {
  ctx.fillStyle = "#1a2030";
  ctx.fillRect(x, y, bw, bh);
  for (let i = 0; i < 3; i += 1) {
    ctx.fillStyle = "#243044";
    ctx.fillRect(x, y + (bh / 3) * i, bw, 2);
    for (let b = 0; b < 4; b += 1) {
      ctx.fillStyle = b % 2 ? BLUE : INK;
      ctx.globalAlpha = 0.85;
      ctx.fillRect(x + 3 + b * (bw / 5), y + 4 + (bh / 3) * i, bw / 7, bh / 3 - 8);
      ctx.globalAlpha = 1;
    }
  }
}

function drawTrophies(ctx: CanvasRenderingContext2D, x: number, y: number, bw: number) {
  ctx.fillStyle = "#1a2030";
  ctx.fillRect(x, y + 16, bw, 4);
  for (let i = 0; i < 3; i += 1) {
    ctx.fillStyle = i === 1 ? GREEN : INK;
    ctx.fillRect(x + 4 + i * 16, y + 6, 8, 10);
    ctx.fillRect(x + 6 + i * 16, y + 2, 4, 5);
  }
}

function drawRack(ctx: CanvasRenderingContext2D, x: number, floor: number, now: number, animate: boolean) {
  const h = 52;
  ctx.fillStyle = "#121722";
  ctx.fillRect(x, floor - h, 28, h);
  ctx.strokeStyle = BLUE;
  ctx.strokeRect(x, floor - h, 28, h);
  for (let i = 0; i < 4; i += 1) {
    const blink = !animate || Math.floor(now / 280 + i) % 3 !== 0;
    ctx.fillStyle = blink ? (i % 2 ? GREEN : RED) : "#1c2433";
    ctx.fillRect(x + 6, floor - h + 8 + i * 10, 5, 3);
    ctx.fillStyle = "#243044";
    ctx.fillRect(x + 14, floor - h + 8 + i * 10, 8, 3);
  }
}

function drawDesk(
  ctx: CanvasRenderingContext2D,
  x: number,
  floor: number,
  dw: number,
  positions: OpenPosition[],
  equity: EquityPoint[],
  now: number,
  animate: boolean,
  flash: boolean,
) {
  const top = floor - 36;
  ctx.fillStyle = "#1a2030";
  ctx.fillRect(x, top, dw, 14);
  ctx.fillStyle = "#121722";
  ctx.fillRect(x + 8, top + 14, 6, 22);
  ctx.fillRect(x + dw - 14, top + 14, 6, 22);
  const screens = [positions[0], positions[1] || positions[0], positions[2] || positions[0]];
  screens.forEach((position, index) => {
    const sx = x + 10 + index * (dw / 3.3);
    monitor(ctx, sx, top - 46, position, equity, index === 2, flash && index === 0, now, animate);
  });
  ctx.fillStyle = "#243044";
  ctx.fillRect(x + dw * 0.28, top - 8, dw * 0.34, 5);
  ctx.fillStyle = INK;
  ctx.globalAlpha = 0.7;
  ctx.fillRect(x + dw * 0.55, top - 12, 10, 8);
  ctx.globalAlpha = 1;
}

function monitor(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  position: OpenPosition | undefined,
  equity: EquityPoint[],
  chart: boolean,
  flash: boolean,
  now: number,
  animate: boolean,
) {
  ctx.fillStyle = "#0b0c0f";
  ctx.fillRect(x - 4, y - 4, 58, 48);
  ctx.globalAlpha = 0.18;
  ctx.fillStyle = BLUE;
  ctx.fillRect(x - 6, y - 6, 62, 52);
  ctx.globalAlpha = 1;
  ctx.fillStyle = "#1a2030";
  ctx.fillRect(x, y, 50, 40);
  ctx.fillStyle = flash && (!animate || Math.floor(now / 260) % 2 === 0) ? "#243044" : "#0b0c0f";
  ctx.fillRect(x + 3, y + 3, 44, 30);
  ctx.fillRect(x + 22, y + 40, 6, 6);
  if (chart) {
    const series = equity.length > 1 ? equity : [{ t: "", equity: 1 }, { t: "", equity: 1 }];
    const values = series.map((point) => point.equity);
    const min = Math.min(...values);
    const max = Math.max(...values);
    const span = max - min || 1;
    ctx.fillStyle = INK;
    for (let i = 1; i < series.length; i += 1) {
      const x0 = x + 6 + ((i - 1) / (series.length - 1)) * 36;
      const y0 = y + 26 - ((series[i - 1].equity - min) / span) * 16;
      const x1 = x + 6 + (i / (series.length - 1)) * 36;
      ctx.fillRect(x0, y0, Math.max(1, x1 - x0), 1.5);
    }
    return;
  }
  if (!position) return;
  const wobble = animate ? Math.sin(now / 480 + x) * 0.03 : 0;
  const level = clamp((position.currentPrice || 0.5) + wobble, 0.08, 0.92);
  ctx.fillStyle = "#1c2433";
  ctx.fillRect(x + 6, y + 16, 36, 6);
  ctx.fillStyle = INK;
  ctx.fillRect(x + 6, y + 16, 36 * level, 6);
  ctx.fillStyle = position.unrealizedPnl >= 0 ? GREEN : RED;
  ctx.fillRect(x + 6, y + 26, 10, 3);
}

function drawCoffeeMachine(ctx: CanvasRenderingContext2D, x: number, floor: number, now: number, animate: boolean) {
  ctx.fillStyle = "#1a2030";
  ctx.fillRect(x, floor - 48, 28, 48);
  ctx.fillStyle = "#243044";
  ctx.fillRect(x + 4, floor - 36, 12, 10);
  ctx.fillStyle = INK;
  ctx.fillRect(x + 6, floor - 16, 10, 8);
  ctx.fillStyle = BLUE;
  if (!animate) {
    ctx.fillRect(x + 10, floor - 56, 2, 4);
    return;
  }
  const puff = Math.floor(now / 180) % 3;
  ctx.fillRect(x + 8, floor - 58 - puff * 3, 2, 2);
  ctx.fillRect(x + 14, floor - 54 - ((puff + 1) % 3) * 3, 2, 2);
}

function drawPlant(ctx: CanvasRenderingContext2D, x: number, floor: number) {
  ctx.fillStyle = "#1a2030";
  ctx.fillRect(x, floor - 14, 18, 14);
  ctx.fillStyle = BLUE;
  ctx.fillRect(x + 6, floor - 28, 4, 14);
  ctx.fillRect(x + 1, floor - 36, 8, 8);
  ctx.fillRect(x + 8, floor - 42, 9, 9);
  ctx.fillStyle = INK;
  ctx.fillRect(x + 11, floor - 40, 3, 3);
}

function lamp(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, now: number) {
  const pulse = now ? 0.9 + Math.sin(now / 900) * 0.08 : 1;
  ctx.save();
  ctx.globalAlpha = 0.1 * pulse;
  ctx.fillStyle = "#ff8825";
  ctx.beginPath();
  ctx.ellipse(x, y, width, 18, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawTicker(ctx: CanvasRenderingContext2D, width: number, now: number, animate: boolean, positions: OpenPosition[]) {
  const text = positions.length
    ? positions.map((position) => `${position.market}  ${position.side} ${position.currentPrice.toFixed(2)}`).join("     ")
    : "No open positions";
  ctx.fillStyle = "#0b0c0f";
  ctx.fillRect(0, 0, width, 16);
  ctx.fillStyle = "#1c2433";
  ctx.fillRect(0, 16, width, 1);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, width, 16);
  ctx.clip();
  ctx.fillStyle = BLUE;
  ctx.font = "11px Inter, sans-serif";
  ctx.textBaseline = "middle";
  const textWidth = Math.max(ctx.measureText(text).width, 40);
  const gap = textWidth + 48;
  const shift = animate ? (now / 40) % gap : 0;
  ctx.fillText(text, 12 - shift, 8);
  ctx.fillText(text, 12 - shift + gap, 8);
  ctx.restore();
}

function drawAgent(ctx: CanvasRenderingContext2D, x: number, foot: number, pose: Pose, frame: number, faceLeft: boolean, scale: number) {
  const sprite = pose === "slump" ? SLUMP : pose === "type" ? (frame ? TYPE_B : TYPE_A) : pose === "walk" && frame ? WALK : STAND;
  const body = pose === "jump" ? STAND : sprite;
  const top = foot - body.length * scale;
  ctx.save();
  if (faceLeft) {
    ctx.translate(x + body[0].length * scale, 0);
    ctx.scale(-1, 1);
    blit(ctx, body, 0, top, scale);
  } else {
    blit(ctx, body, x, top, scale);
  }
  ctx.restore();
}

function blit(ctx: CanvasRenderingContext2D, rows: string[], x: number, y: number, scale: number) {
  rows.forEach((row, dy) => {
    for (let dx = 0; dx < row.length; dx += 1) {
      const cell = row[dx];
      if (cell === ".") continue;
      ctx.fillStyle = cell === "e" ? "#0b0c0f" : cell === "b" ? BLUE : cell === "s" ? "#9aa3b2" : INK;
      ctx.fillRect(x + dx * scale, y + dy * scale, scale, scale);
    }
  });
}

const STAND = [
  "...hhhh...",
  "..hhhhhh..",
  "..hheehh..",
  "..hhhhhh..",
  "...hhhh...",
  "...bbbb...",
  "..bbbbbb..",
  ".bb.bb.bb.",
  "..b.bb.b..",
  "...b..b...",
  "..bb..bb..",
  ".bb....bb.",
  "bb......bb",
];

const WALK = [
  "...hhhh...",
  "..hhhhhh..",
  "..hheehh..",
  "..hhhhhh..",
  "...hhhh...",
  "...bbbb...",
  "..bbbbbb..",
  ".bb.bb.bb.",
  "..b.bb.b..",
  "..bb....b.",
  ".b......bb",
  "b......b..",
  ".......bb.",
];

const TYPE_A = [
  "...hhhh...",
  "..hhhhhh..",
  "..hheehh..",
  "..hhhhhh..",
  "...bbbb...",
  "..bbbbbb..",
  "bbb.bb.bbb",
  "..b.bb.b..",
  "...b..b...",
  "..bb..bb..",
];

const TYPE_B = [
  "...hhhh...",
  "..hhhhhh..",
  "..hheehh..",
  "..hhhhhh..",
  "...bbbb...",
  "..bbbbbb..",
  "bb..bb..bb",
  "..b.bb.b..",
  "...b..b...",
  "..bb..bb..",
];

const SLUMP = [
  "....hhhhhh",
  "...hheehh.",
  "..hhhhhh..",
  "...bbbbbb.",
  "..bbbbbbbb",
  ".bb.bb.bb.",
  "..bbbbbb..",
  "...bbbb...",
];

function wrapText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, max: number, line: number) {
  const words = text.split(" ");
  let row = "";
  let cy = y;
  for (const word of words) {
    const next = row ? `${row} ${word}` : word;
    if (ctx.measureText(next).width > max && row) {
      ctx.fillText(row, x, cy);
      row = word;
      cy += line;
      if (cy > y + line * 3) return;
    } else {
      row = next;
    }
  }
  if (row) ctx.fillText(row, x, cy);
}

function trim(value: string, max: number) {
  return value.length > max ? `${value.slice(0, max - 3)}...` : value;
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

type Bit = { x: number; y: number; vy: number; life: number };
