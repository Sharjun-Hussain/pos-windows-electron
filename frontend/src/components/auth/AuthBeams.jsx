"use client";

import { useEffect, useRef } from "react";

// Every corner sits on a 64px grid intersection, so the light turns exactly
// where the background grid turns.
const ROUTES = [
  [
    [-64, 192],
    [512, 192],
    [512, 448],
    [1024, 448],
    [1024, 640],
    [1664, 640],
  ],
  [
    [-64, 640],
    [256, 640],
    [256, 320],
    [832, 320],
    [832, 128],
    [1472, 128],
  ],
  [
    [320, -64],
    [320, 320],
    [768, 320],
    [768, 576],
    [1280, 576],
    [1280, 896],
  ],
  [
    [1600, -64],
    [1600, 256],
    [960, 256],
    [960, 512],
    [256, 512],
    [256, 832],
  ],
  [
    [-64, 896],
    [448, 896],
    [448, 1152],
    [1216, 1152],
    [1216, 704],
  ],
  // top band: a long run entering from the left, and one diving off the top
  [
    [-64, 64],
    [832, 64],
    [832, 256],
    [1408, 256],
  ],
  [
    [1664, 320],
    [1024, 320],
    [1024, -64],
  ],
  // bottom band: a snake across the lower third, and an exit to the right
  [
    [-64, 960],
    [512, 960],
    [512, 768],
    [1216, 768],
    [1216, 960],
    [1664, 960],
  ],
  [
    [1664, 832],
    [1088, 832],
    [1088, 1088],
    [256, 1088],
  ],
];

// The whole sequence repeats on one clock, so the beams arrive in a fixed
// order instead of drifting against each other.
const SPEED = 175; // px per second, identical for every beam
const CYCLE = 15; // seconds for one full sequence
const GAP = 1.55; // seconds between two beams setting off

// The tail is drawn as this many tapered slices, which is what makes the fade
// read as a smooth ramp instead of discrete bands.
const STEPS = 64;

// Corners are rounded off so the light banks through a turn instead of
// snapping 90 degrees. The radius stays well inside one 64px grid cell.
const CORNER_RADIUS = 40;
const CORNER_STEPS = 8;

function roundCorners(points, radius) {
  const out = [points[0]];
  for (let i = 1; i < points.length - 1; i += 1) {
    const [px, py] = points[i - 1];
    const [cx, cy] = points[i];
    const [nx, ny] = points[i + 1];
    const inLength = Math.hypot(cx - px, cy - py) || 1;
    const outLength = Math.hypot(nx - cx, ny - cy) || 1;
    const r = Math.min(radius, inLength / 2, outLength / 2);

    const ax = cx + ((px - cx) / inLength) * r;
    const ay = cy + ((py - cy) / inLength) * r;
    const bx = cx + ((nx - cx) / outLength) * r;
    const by = cy + ((ny - cy) / outLength) * r;

    out.push([ax, ay]);
    for (let s = 1; s <= CORNER_STEPS; s += 1) {
      const t = s / (CORNER_STEPS + 1);
      const u = 1 - t;
      out.push([
        u * u * ax + 2 * u * t * cx + t * t * bx,
        u * u * ay + 2 * u * t * cy + t * t * by,
      ]);
    }
    out.push([bx, by]);
  }
  out.push(points[points.length - 1]);
  return out;
}

function buildRoute(points) {
  const segments = [];
  let total = 0;
  for (let i = 1; i < points.length; i += 1) {
    const [x0, y0] = points[i - 1];
    const [x1, y1] = points[i];
    const length = Math.hypot(x1 - x0, y1 - y0);
    segments.push({ x0, y0, x1, y1, start: total, length });
    total += length;
  }
  return { segments, total };
}

const GEOMETRY = ROUTES.map((points) =>
  buildRoute(roundCorners(points, CORNER_RADIUS)),
);

const SCHEDULE = GEOMETRY.map((route, index) => ({
  travel: route.total / SPEED,
  offset: index * GAP,
}));

function pointAt(route, distance) {
  if (distance <= 0) {
    const first = route.segments[0];
    return [first.x0, first.y0];
  }
  if (distance >= route.total) {
    const last = route.segments[route.segments.length - 1];
    return [last.x1, last.y1];
  }
  for (const segment of route.segments) {
    if (distance <= segment.start + segment.length) {
      const t = (distance - segment.start) / segment.length;
      return [
        segment.x0 + (segment.x1 - segment.x0) * t,
        segment.y0 + (segment.y1 - segment.y0) * t,
      ];
    }
  }
  return [0, 0];
}

function parseHex(value, fallback) {
  const raw = (value || "").trim().replace("#", "");
  const hex =
    raw.length === 3
      ? raw
          .split("")
          .map((c) => c + c)
          .join("")
      : raw;
  const n = Number.parseInt(hex, 16);
  if (!Number.isFinite(n) || hex.length !== 6) return fallback;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mix(a, b, t) {
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t),
  ];
}

const rgba = (c, a) => `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a})`;

/**
 * The routed light beams behind the auth screens.
 *
 * Each beam is a comet: a bright head with a halo, and a long tail that fades
 * through a colour ramp. The tail is tapered and re-coloured per slice, which
 * is what keeps it reading as light rather than a dashed line.
 */
export default function AuthBeams() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let dpr = 1;
    let width = 0;
    let height = 0;
    let raf = 0;
    let onScreen = true;
    let palette = null;

    const readPalette = () => {
      const styles = getComputedStyle(canvas);
      const dark = document.documentElement.classList.contains("dark");
      palette = {
        dark,
        head: parseHex(
          styles.getPropertyValue("--auth-comet-head"),
          [29, 78, 216],
        ),
        from: parseHex(
          styles.getPropertyValue("--auth-comet-from"),
          [37, 99, 235],
        ),
        to: parseHex(styles.getPropertyValue("--auth-comet-to"), [79, 70, 229]),
      };
    };

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const drawComet = (route, progress) => {
      const headDistance = progress * route.total;
      const tailScale = palette.dark ? 0.34 : 0.22;
      const tailLength = Math.min(
        Math.max(route.total * tailScale, 200),
        palette.dark ? 820 : 560,
      );
      const slice = tailLength / STEPS;
      // On the dark surface the light adds up, so it can be bright and long.
      // On the light surface it is ink: keep it shorter and much fainter, or it
      // stops reading as a comet and starts reading as a drawn line.
      const baseAlpha = palette.dark ? 1 : 0.5;
      const bloomAlpha = palette.dark ? 0.12 : 0.06;
      const fadePower = palette.dark ? 2.2 : 2.6;

      ctx.lineCap = "butt";

      // Two passes: a wide, faint bloom under a thin bright core. That is what
      // gives the tail volume instead of a hairline.
      for (let pass = 0; pass < 2; pass += 1) {
        for (let i = STEPS; i >= 0; i -= 1) {
          const t = i / STEPS; // 0 at the head, 1 at the tip of the tail
          const from = headDistance - t * tailLength;
          if (from + slice <= 0) continue;

          const start = Math.max(from, 0);
          const end = Math.min(start + slice * 1.04, headDistance);
          const [ax, ay] = pointAt(route, start);
          const [bx, by] = pointAt(route, end);
          const fade = (1 - t) ** fadePower;

          ctx.strokeStyle = rgba(
            mix(palette.from, palette.to, t),
            (pass === 0 ? bloomAlpha : baseAlpha) * fade,
          );
          ctx.lineWidth = pass === 0 ? 3 + 5 * (1 - t) : 0.8 + 1.7 * (1 - t);
          ctx.beginPath();
          ctx.moveTo(ax, ay);
          ctx.lineTo(bx, by);
          ctx.stroke();
        }
      }

      // Head: one small bead with a short halo, so the run stays smooth from
      // start to end instead of ending in a separate white bar.
      const [hx, hy] = pointAt(route, headDistance);

      const outer = palette.dark ? 20 : 14;
      const inner = palette.dark ? 8 : 6;

      const wide = ctx.createRadialGradient(hx, hy, 0, hx, hy, outer);
      wide.addColorStop(0, rgba(palette.head, palette.dark ? 0.24 : 0.12));
      wide.addColorStop(0.45, rgba(palette.head, palette.dark ? 0.07 : 0.04));
      wide.addColorStop(1, rgba(palette.head, 0));
      ctx.fillStyle = wide;
      ctx.beginPath();
      ctx.arc(hx, hy, outer, 0, Math.PI * 2);
      ctx.fill();

      const tight = ctx.createRadialGradient(hx, hy, 0, hx, hy, inner);
      tight.addColorStop(0, rgba(palette.head, palette.dark ? 0.8 : 0.5));
      tight.addColorStop(0.45, rgba(palette.head, palette.dark ? 0.3 : 0.18));
      tight.addColorStop(1, rgba(palette.head, 0));
      ctx.fillStyle = tight;
      ctx.beginPath();
      ctx.arc(hx, hy, inner, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = rgba(palette.head, palette.dark ? 0.95 : 0.7);
      ctx.beginPath();
      ctx.arc(hx, hy, palette.dark ? 2.4 : 2, 0, Math.PI * 2);
      ctx.fill();
    };

    const draw = (time) => {
      ctx.clearRect(0, 0, width, height);
      ctx.globalCompositeOperation = palette.dark ? "lighter" : "source-over";
      for (let i = 0; i < GEOMETRY.length; i += 1) {
        const { travel, offset } = SCHEDULE[i];
        const local = (time + offset) % CYCLE;
        // Each beam gets its slot in the sequence, then rests until the next one.
        if (local > travel) continue;
        drawComet(GEOMETRY[i], local / travel);
      }
    };

    const tick = (now) => {
      draw(now / 1000);
      raf = requestAnimationFrame(tick);
    };

    const start = () => {
      if (raf || motionQuery.matches || !onScreen || document.hidden) return;
      readPalette();
      resize();
      raf = requestAnimationFrame(tick);
    };

    const stop = () => {
      if (!raf) return;
      cancelAnimationFrame(raf);
      raf = 0;
      ctx.clearRect(0, 0, width, height);
    };

    const onVisibility = () => {
      if (document.hidden) stop();
      else start();
    };

    const onMotionChange = () => {
      if (motionQuery.matches) stop();
      else start();
    };

    const observer = new MutationObserver(() => {
      readPalette();
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class", "style"],
    });

    const resizeObserver = new ResizeObserver(() => {
      if (!raf) return;
      resize();
    });
    resizeObserver.observe(canvas);

    const intersection = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      if (onScreen) start();
      else stop();
    });
    intersection.observe(canvas);

    document.addEventListener("visibilitychange", onVisibility);
    motionQuery.addEventListener("change", onMotionChange);

    readPalette();
    resize();
    start();

    return () => {
      stop();
      observer.disconnect();
      resizeObserver.disconnect();
      intersection.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      motionQuery.removeEventListener("change", onMotionChange);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  );
}
