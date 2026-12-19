"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useTransform, type MotionValue } from "framer-motion";

const BUCKETS = [
  { name: "Rent", amt: 22000, color: "hsl(172, 70%, 60%)" },
  { name: "Food", amt: 11420, color: "hsl(166, 72%, 52%)" },
  { name: "Shopping", amt: 8240, color: "hsl(180, 70%, 64%)" },
  { name: "Groceries", amt: 5720, color: "hsl(160, 60%, 48%)" },
  { name: "Travel", amt: 4380, color: "hsl(186, 74%, 66%)" },
  { name: "Subscriptions", amt: 3187, color: "#ff7b7b" },
];
const TOTAL = BUCKETS.reduce((s, b) => s + b.amt, 0);
const fmt = (n: number) => new Intl.NumberFormat("en-IN").format(n);

type Rect = { x: number; y: number; w: number; h: number };
type Geo = { panel: Rect; bars: Rect[]; padB: number };

function layout(W: number, H: number): Geo {
  const pw = Math.min(W * 0.82, 1080), ph = Math.min(H * 0.52, 470);
  const panel = { x: (W - pw) / 2, y: H * 0.16, w: pw, h: ph };
  const padX = pw * 0.05, padT = ph * 0.22, padB = ph * 0.24;
  const slot = (pw - padX * 2) / BUCKETS.length;
  const bw = Math.min(slot * 0.5, 92);
  const full = ph - padT - padB;
  const bars = BUCKETS.map((b, i) => {
    const h = Math.max(10, full * (b.amt / BUCKETS[0].amt));
    return { x: panel.x + padX + slot * i + (slot - bw) / 2, y: panel.y + ph - padB - h, w: bw, h };
  });
  return { panel, bars, padB };
}

type Part = { hx: number; hy: number; ex: number; ey: number; ez: number; tx: number; ty: number; d: number; s: number; r: number; b: number };

const clamp = (v: number) => Math.max(0, Math.min(1, v));
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/**
 * The ₹ glyph, made of a few thousand points, comes apart in depth (out-of-focus
 * points blur into bokeh) and then settles into a bar per spending category.
 */
export function Scatter({ progress }: { progress: MotionValue<number> }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [geo, setGeo] = useState<Geo | null>(null);
  const panelO = useTransform(progress, [0.55, 0.8], [0, 1]);
  const labelO = useTransform(progress, [0.8, 0.9], [0, 1]);

  useEffect(() => {
    const wrap = wrapRef.current!;
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d")!;
    let W = 0, H = 0, dpr = 1, raf = 0, visible = true;
    let parts: Part[] = [];

    const seed = () => {
      if (!wrap.clientWidth || !wrap.clientHeight) return;
      W = wrap.clientWidth; H = wrap.clientHeight;
      dpr = Math.min(devicePixelRatio || 1, 2);
      canvas.width = W * dpr; canvas.height = H * dpr;
      const g = layout(W, H);
      setGeo(g);

      const off = document.createElement("canvas");
      off.width = W; off.height = H;
      const o = off.getContext("2d")!;
      const fam = getComputedStyle(wrap).getPropertyValue("--fin-display").trim() || "system-ui";
      o.fillStyle = "#fff"; o.textAlign = "center"; o.textBaseline = "middle";
      o.font = `700 ${Math.min(W, H) * 0.6}px ${fam}, system-ui, sans-serif`;
      const cx = W / 2, cy = H * 0.46;
      o.fillText("₹", cx, cy);
      const data = o.getImageData(0, 0, W, H).data;
      const pts: [number, number][] = [];
      const step = Math.max(2, Math.round(Math.min(W, H) / 320));
      for (let y = 0; y < H; y += step) for (let x = 0; x < W; x += step) if (data[(y * W + x) * 4 + 3] > 140) pts.push([x, y]);
      for (let i = pts.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [pts[i], pts[j]] = [pts[j], pts[i]]; }

      const weights = g.bars.map((b) => b.h);
      const wSum = weights.reduce((a, b) => a + b, 0);
      const N = Math.min(pts.length, W < 760 ? 1800 : 4200);
      parts = [];
      for (let i = 0; i < N; i++) {
        const [hx, hy] = pts[i];
        let r = Math.random() * wSum, b = 0;
        while (b < weights.length - 1 && r > weights[b]) { r -= weights[b]; b++; }
        const bar = g.bars[b];
        const ang = Math.atan2(hy - cy, hx - cx) + (Math.random() - 0.5) * 0.9;
        const dist = (0.3 + Math.random() * 0.7) * Math.max(W, H) * 0.55;
        parts.push({
          hx, hy,
          ex: cx + Math.cos(ang) * dist, ey: cy + Math.sin(ang) * dist * 0.75, ez: (Math.random() - 0.5) * 1500,
          tx: bar.x + Math.random() * bar.w, ty: bar.y + Math.random() * bar.h,
          d: Math.random(), s: Math.random() * Math.PI * 2, r: 0.7 + Math.random() * 1.1, b,
        });
      }
    };

    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      if (!visible) return;
      const p = progress.get();
      const t = now / 1000;
      const cx = W / 2, cy = H * 0.46;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalCompositeOperation = "source-over";
      ctx.clearRect(0, 0, W, H);

      const glow = 1 - clamp((p - 0.04) / 0.18);
      if (glow > 0) {
        const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.min(W, H) * 0.5);
        grad.addColorStop(0, `rgba(94,234,212,${0.28 * glow})`);
        grad.addColorStop(1, "rgba(94,234,212,0)");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, W, H);
      }

      ctx.globalCompositeOperation = "lighter";
      const e1 = ease(clamp((p - 0.1) / 0.32));
      for (const q of parts) {
        const e2 = ease(clamp((p - 0.48 - q.d * 0.12) / 0.3));
        const drift = e1 * (1 - e2);
        let x = q.hx + (q.ex - q.hx) * e1 + Math.sin(t * 0.5 + q.s) * 16 * drift;
        let y = q.hy + (q.ey - q.hy) * e1 + Math.cos(t * 0.4 + q.s) * 16 * drift;
        let z = q.ez * e1;
        x += (q.tx - x) * e2; y += (q.ty - y) * e2; z *= 1 - e2;
        const k = 900 / (900 + z);
        const dof = Math.min(1, Math.abs(z) / 600);
        ctx.globalAlpha = 0.9 - dof * 0.74;
        ctx.fillStyle = e2 > 0.5 ? BUCKETS[q.b].color : "#5eead4";
        ctx.beginPath();
        ctx.arc(cx + (x - cx) * k, cy + (y - cy) * k, (q.r + dof * 5) * k, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    seed();
    document.fonts.ready.then(seed);
    const ro = new ResizeObserver(seed);
    ro.observe(wrap);
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; });
    io.observe(wrap);
    raf = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); };
  }, [progress]);

  return (
    <div ref={wrapRef} className="scatter__wrap">
      {geo && (
        <motion.div
          className="scatter__panel"
          style={{ left: geo.panel.x, top: geo.panel.y, width: geo.panel.w, height: geo.panel.h, opacity: panelO }}
        />
      )}
      <canvas ref={canvasRef} className="scatter__canvas" aria-hidden />
      {geo && (
        <motion.div style={{ opacity: labelO }}>
          <div className="scatter__head" style={{ left: geo.panel.x + 28, top: geo.panel.y + 24, width: geo.panel.w - 56 }}>
            <span><b>₹{fmt(TOTAL)}</b>spent in November</span>
            <span>6 categories · 61 transactions</span>
          </div>
          {geo.bars.map((b, i) => (
            <div
              key={BUCKETS[i].name}
              className={`scatter__label${BUCKETS[i].name === "Subscriptions" ? " is-red" : ""}`}
              style={{ left: b.x + b.w / 2, top: geo.panel.y + geo.panel.h - geo.padB + 16 }}
            >
              <span>{BUCKETS[i].name}</span>
              <b>₹{fmt(BUCKETS[i].amt)}</b>
            </div>
          ))}
        </motion.div>
      )}
    </div>
  );
}
