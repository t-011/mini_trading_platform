"use client";

import { useEffect, useRef } from "react";
import { cssColor, useTheme } from "@/lib/live/colors";
import { cn } from "@/lib/cn";

export type Scene = {
  resize(cols: number, rows: number): void;
  step(time: number): void;
  value(col: number, row: number, time: number): number;
};

const RAMP = " .,:;-=+*#%@";
const BAND_LIMITS = [0.22, 0.5, 0.8, Infinity];
const SPACE = 32;
const LENS_RADIUS_PX = 140;
const RIPPLE_SPEED_PX_PER_MS = 0.45;
const RIPPLE_LIFE_MS = 1800;
const MAX_RIPPLES = 8;

type Ripple = { x: number; y: number; start: number };

type AsciiCanvasProps = { scene: Scene; className?: string; fontSize?: number; fps?: number };

export function AsciiCanvas({ scene, className, fontSize = 12, fps = 30 }: AsciiCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const theme = useTheme();

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;

    const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const colors = [
      cssColor("--muted-foreground", 0.35),
      cssColor("--muted-foreground", 0.85),
      cssColor("--foreground", 0.9),
      cssColor("--primary"),
    ];
    const font = `${fontSize}px ${getComputedStyle(document.documentElement).getPropertyValue("--font-mono")}`;
    const rampCodes = Array.from(RAMP, (char) => char.charCodeAt(0));
    const pointer = { x: 0, y: 0, inside: false };
    const ripples: Ripple[] = [];

    let cols = 0;
    let rows = 0;
    let cellWidth = 0;
    let cellHeight = 0;
    let bands: Uint16Array[] = [];
    let frame = 0;
    let lastDraw = 0;
    let visible = true;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(rect.width * ratio);
      canvas.height = Math.round(rect.height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.font = font;
      context.textBaseline = "top";
      cellWidth = context.measureText("M").width;
      cellHeight = Math.round(fontSize * 1.3);
      cols = Math.max(1, Math.ceil(rect.width / cellWidth));
      rows = Math.max(1, Math.ceil(rect.height / cellHeight));
      bands = colors.map(() => new Uint16Array(cols));
      scene.resize(cols, rows);
    };

    const influence = (x: number, y: number, time: number) => {
      let boost = 0;
      if (pointer.inside) {
        const distance = Math.hypot(x - pointer.x, y - pointer.y);
        if (distance < LENS_RADIUS_PX) boost += 0.75 * (1 - distance / LENS_RADIUS_PX) ** 2;
      }
      for (const ripple of ripples) {
        const age = time - ripple.start;
        const ring = Math.abs(Math.hypot(x - ripple.x, y - ripple.y) - age * RIPPLE_SPEED_PX_PER_MS);
        if (ring < 28) boost += (1 - ring / 28) * (1 - age / RIPPLE_LIFE_MS) * 0.9;
      }
      return boost;
    };

    const draw = (time: number) => {
      scene.step(time);
      while (ripples.length && time - ripples[0]!.start > RIPPLE_LIFE_MS) ripples.shift();
      context.clearRect(0, 0, canvas.width, canvas.height);

      for (let row = 0; row < rows; row++) {
        const used = [false, false, false, false];
        for (const band of bands) band.fill(SPACE);
        const y = row * cellHeight;
        for (let col = 0; col < cols; col++) {
          const raw = scene.value(col, row, time) + (reducedMotion ? 0 : influence(col * cellWidth, y, time));
          const value = raw <= 0 ? 0 : raw >= 1 ? 1 : raw;
          const code = rampCodes[Math.round(value * (rampCodes.length - 1))]!;
          if (code === SPACE) continue;
          const band = BAND_LIMITS.findIndex((limit) => value < limit);
          bands[band]![col] = code;
          used[band] = true;
        }
        for (let band = 0; band < bands.length; band++) {
          if (!used[band]) continue;
          context.fillStyle = colors[band]!;
          context.fillText(String.fromCharCode(...bands[band]!), 0, y);
        }
      }
    };

    const loop = (time: number) => {
      frame = requestAnimationFrame(loop);
      if (!visible || document.hidden || time - lastDraw < 1000 / fps) return;
      lastDraw = time;
      draw(time);
    };

    const onPointerMove = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointer.x = event.clientX - rect.left;
      pointer.y = event.clientY - rect.top;
      pointer.inside = pointer.x >= 0 && pointer.y >= 0 && pointer.x <= rect.width && pointer.y <= rect.height;
    };

    const onPointerDown = (event: PointerEvent) => {
      if ((event.target as Element | null)?.closest("a, button, input, select, textarea, label")) return;
      onPointerMove(event);
      if (!pointer.inside) return;
      ripples.push({ x: pointer.x, y: pointer.y, start: performance.now() });
      if (ripples.length > MAX_RIPPLES) ripples.shift();
    };

    resize();
    draw(performance.now());

    const resizeObserver = new ResizeObserver(() => {
      resize();
      draw(performance.now());
    });
    resizeObserver.observe(canvas);

    if (reducedMotion) return () => resizeObserver.disconnect();

    const visibilityObserver = new IntersectionObserver(([entry]) => {
      visible = entry?.isIntersecting ?? true;
    });
    visibilityObserver.observe(canvas);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    frame = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      visibilityObserver.disconnect();
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerdown", onPointerDown);
    };
  }, [scene, theme, fontSize, fps]);

  return <canvas ref={canvasRef} aria-hidden="true" className={cn("block h-full w-full select-none", className)} />;
}
