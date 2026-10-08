/**
 * "This portfolio" easter egg: the site turns into an infinity mirror. A picture of the site is
 * redrawn inside itself, each reflection smaller and darker, with neon strands in the theme's
 * colors weaving around the rim of every reflection; the tunnel drifts toward the viewer one
 * reflection at a time, and an info panel arrives from the far end.
 *
 * Two shapes share one renderer:
 * - page:  opened from the project card. A rectangular mirror over the viewport; the picture is a
 *          canvas snapshot of the visible page (backdrop, DOM boxes and text, the map's last frame).
 * - orbit: opened from the constellation's center hub. An elliptical mirror over the map; the
 *          picture is the live constellation over the theme's sky, so every reflection spins.
 *
 * Geometry: the rim is `rim` (a box; an ellipse is inscribed in it). Reflection k is the picture
 * scaled by s = c^(k - phi) about the eye, and covers the inside of reflection k - 1's rim.
 * phi runs 0 -> 1 and wraps; at phi = 1 every reflection sits where the next one started, so the
 * drift loops seamlessly.
 *
 * Performance (the cost is pixels, so every step avoids painting them twice):
 * - rect: reflections come straight from the static page snapshot, each drawn only as the band
 *   the next one leaves visible (four strips), so every pixel is painted about once, unclipped.
 * - ellipse: feedback. Each frame draws only the outermost reflection (sky + tint pre-masked
 *   to a ring once, the live map added with source-atop, at the map's own resolution) and
 *   pastes the previous frame, shrunk, into its porthole, so cost doesn't grow with depth. Once
 *   open, the mirror draws only when the map has drawn a new frame.
 * - Each reflection draws from a halved copy of the picture near its own size (MipChain): cheaper,
 *   and thin lines don't shimmer as the scale drifts.
 * - Neon strand paths are built once per frame at the rim and re-stroked per reflection with a
 *   scale transform; deep reflections get only the core pass.
 * - Reflections hidden behind the info panel are skipped, the render scale is capped and steps
 *   down if frames run slow, and `data-mirror` on <html> idles the site's animations under the
 *   page mirror and renders the map at 1x under the orbit mirror.
 */

import { isTransparent, paintElementBackground, parseHex, rgba, type RGB } from './cssPaint';
import { devStats } from './devStats';
import { bakedSky } from './skyBake';

const REPO_URL = 'https://github.com/JeremyB-py/JeremyB-pydev_Portfolio';

/** Opening / closing length (s) */
const OPEN_SEC = 1.6;
const CLOSE_SEC = 0.55;
/** Seconds for the tunnel to drift forward by one reflection */
const LEVEL_SEC = 7;
/**
 * The info panel waits this long after the opening finishes, so the effect lands as an easter
 * egg before it is explained (ms). Under reduced motion it shows straight away.
 */
const PANEL_DELAY_MS = 400;
/** The panel is opaque enough to skip reflections behind it once it has faded in (ms) */
const PANEL_SETTLE_MS = 600;
/** Reflections dimmer than this are left to the dark glass behind them */
const MIN_LIGHT = 0.03;
const MAX_REFLECTIONS = 40;
/** Dark glass behind the reflections */
const GLASS = '#02040b';
const GLASS_RGB: RGB = { r: 2, g: 4, b: 11 };
/** Render scale (device px per CSS px): capped, then stepped down while frames run slow */
const MAX_QUALITY = 1.5;
const MIN_QUALITY = 0.75;
/** Each step never keeps more than this much of the previous scale */
const QUALITY_MAX_STEP = 0.85;
/** Average frame time that counts as slow (~45 fps), and the frame time a step aims for */
const SLOW_FRAME_MS = 22;
const TARGET_FRAME_MS = 16.7;
/** Frames skipped after opening (import, snapshot), then frames averaged per judgement */
const QUALITY_SKIP_FRAMES = 5;
const QUALITY_WINDOW_FRAMES = 10;
/** Pictures are shown at <= 1x, so they never need more px per CSS px than this */
const MAX_PICTURE_SCALE = 1.25;
/**
 * Neon detail by depth: the wide glow pass dominates the cost, so only the nearest reflections
 * get it; then body + core, then the core alone.
 */
const NEON_FULL_DEPTH = 1.5;
const NEON_BODY_DEPTH = 3;
/**
 * Small rims calm down: below this scale (device px per CSS px at that depth) a reflected rim is
 * one steady line instead of waving strands, whose sub-pixel lines and wiggles flicker there.
 * Between the two values they crossfade.
 */
const NEON_CALM_SCALE = 0.4;
const NEON_WAVY_SCALE = 0.75;

interface Pt {
  x: number;
  y: number;
}

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

type ShapeKind = 'rect' | 'ellipse';

interface MirrorConfig {
  kind: 'page' | 'orbit';
  shape: ShapeKind;
  /** Overlay parent: document.body (fixed, viewport) or the constellation wrapper */
  host: HTMLElement;
  /** Focus returns here on close */
  trigger: HTMLElement;
  /** Scale from one reflection to the next */
  c: number;
  /** Brightness kept per reflection */
  b: number;
  /** How dark the area outside the mirror gets */
  dim: number;
  /** Rect corner radius at the rim */
  radius: number;
  /** Where the mirror opens from and closes back into (overlay coords, read every frame) */
  origin(): Box;
  originRadius: number;
  /** Resting vanishing point (overlay coords) */
  eye(w: number, h: number): Pt;
  /** The mirror's rim for a vanishing point */
  rim(eye: Pt, w: number, h: number): Box;
  /**
   * This frame's picture and the region it covers (overlay coords); reflections are that box
   * scaled about the eye. An ellipse picture is a ring: opaque between the rim and the rim
   * scaled by 1 / c, transparent elsewhere (the feedback fills its middle).
   */
  picture(eye: Pt, rim: Box, w: number, h: number): { source: HTMLCanvasElement; box: Box; version: number };
  /**
   * Frame counter of a live picture source. Once open, the mirror only redraws when it changes,
   * so content and drift move together (no back-and-forth) and no work is spent on repeats.
   */
  frame?(): number;
  /** The overlay was resized */
  resize?(w: number, h: number): void;
  dispose?(): void;
}

/** Only one mirror at a time */
let openMirror: { close(): void } | null = null;

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const smoothstep = (a: number, b: number, t: number) => {
  const x = clamp01((t - a) / (b - a));
  return x * x * (3 - 2 * x);
};
const center = (b: Box): Pt => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });

function mixRgb(a: RGB, b: RGB, t: number): RGB {
  return { r: lerp(a.r, b.r, t), g: lerp(a.g, b.g, t), b: lerp(a.b, b.b, t) };
}

function lerpBox(a: Box, b: Box, t: number): Box {
  return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), w: lerp(a.w, b.w, t), h: lerp(a.h, b.h, t) };
}

function scaleBox(b: Box, eye: Pt, s: number): Box {
  return { x: eye.x + (b.x - eye.x) * s, y: eye.y + (b.y - eye.y) * s, w: b.w * s, h: b.h * s };
}

function intersect(a: Box, b: Box): Box | null {
  const x = Math.max(a.x, b.x);
  const y = Math.max(a.y, b.y);
  const r = Math.min(a.x + a.w, b.x + b.w);
  const btm = Math.min(a.y + a.h, b.y + b.h);
  return r > x && btm > y ? { x, y, w: r - x, h: btm - y } : null;
}

function inside(inner: Box, outer: Box): boolean {
  return inner.x >= outer.x && inner.y >= outer.y && inner.x + inner.w <= outer.x + outer.w && inner.y + inner.h <= outer.y + outer.h;
}

function tracePath(ctx: CanvasRenderingContext2D, shape: ShapeKind, b: Box, radius: number): void {
  ctx.beginPath();
  if (shape === 'ellipse') {
    ctx.ellipse(b.x + b.w / 2, b.y + b.h / 2, Math.max(0.5, b.w / 2), Math.max(0.5, b.h / 2), 0, 0, Math.PI * 2);
  } else {
    ctx.roundRect(b.x, b.y, b.w, b.h, Math.min(radius, b.w / 2, b.h / 2));
  }
}

// ---- Neon strands ----

/** Closed outline sampled as [x, y, nx, ny] per point, with outward unit normals. */
function sampleOutline(shape: ShapeKind, b: Box, radius: number, n: number): Float32Array {
  const out = new Float32Array(n * 4);
  if (shape === 'ellipse') {
    const rx = b.w / 2;
    const ry = b.h / 2;
    const cx = b.x + rx;
    const cy = b.y + ry;
    for (let i = 0; i < n; i++) {
      const t = (i / n) * Math.PI * 2;
      const cos = Math.cos(t);
      const sin = Math.sin(t);
      const nx = ry * cos;
      const ny = rx * sin;
      const len = Math.hypot(nx, ny) || 1;
      out.set([cx + rx * cos, cy + ry * sin, nx / len, ny / len], i * 4);
    }
    return out;
  }
  // Rounded rect walked by arc length, so normals turn smoothly through the corners.
  const r = Math.max(4, Math.min(radius, b.w / 2, b.h / 2));
  const lw = b.w - 2 * r;
  const lh = b.h - 2 * r;
  const arc = (Math.PI / 2) * r;
  const segs: Array<[len: number, at: (d: number) => [number, number, number, number]]> = [
    [lw, (d) => [b.x + r + d, b.y, 0, -1]],
    [arc, (d) => corner(b.x + b.w - r, b.y + r, -Math.PI / 2 + d / r)],
    [lh, (d) => [b.x + b.w, b.y + r + d, 1, 0]],
    [arc, (d) => corner(b.x + b.w - r, b.y + b.h - r, d / r)],
    [lw, (d) => [b.x + b.w - r - d, b.y + b.h, 0, 1]],
    [arc, (d) => corner(b.x + r, b.y + b.h - r, Math.PI / 2 + d / r)],
    [lh, (d) => [b.x, b.y + b.h - r - d, -1, 0]],
    [arc, (d) => corner(b.x + r, b.y + r, Math.PI + d / r)],
  ];
  function corner(cx: number, cy: number, a: number): [number, number, number, number] {
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    return [cx + r * cos, cy + r * sin, cos, sin];
  }
  const total = 2 * lw + 2 * lh + 4 * arc;
  let seg = 0;
  let segStart = 0;
  for (let i = 0; i < n; i++) {
    const d = (i / n) * total;
    while (seg < segs.length - 1 && d > segStart + segs[seg][0]) {
      segStart += segs[seg][0];
      seg++;
    }
    out.set(segs[seg][1](d - segStart), i * 4);
  }
  return out;
}

/** Each strand weaves around the outline; whole-number wave counts keep the loop seamless. */
const STRANDS = [
  { k1: 5, k2: 2, w1: 0.9, w2: -0.35, ph: 0, amp: 1 },
  { k1: 7, k2: 3, w1: -0.7, w2: 0.5, ph: 2.1, amp: 0.85 },
  { k1: 4, k2: 9, w1: 1.15, w2: -0.6, ph: 4.2, amp: 0.7 },
];

interface NeonStyle {
  colors: RGB[];
  /** The strands' colors blended: the single line a small rim calms down to */
  calm: RGB;
  /** Light themes (Paper) draw ink strokes; dark themes add glowing light */
  light: boolean;
}

function neonStyle(): NeonStyle {
  const css = getComputedStyle(document.documentElement);
  const colors = css
    .getPropertyValue('--mirror-neon')
    .split(',')
    .map(parseHex)
    .filter((c): c is RGB => c !== null);
  const bg = parseHex(css.getPropertyValue('--color-bg')) ?? GLASS_RGB;
  const accent = parseHex(css.getPropertyValue('--color-accent')) ?? { r: 56, g: 189, b: 248 };
  const strands = colors.length > 0 ? colors : [accent];
  const avg = (k: keyof RGB) => strands.reduce((sum, c) => sum + c[k], 0) / strands.length;
  return {
    colors: strands,
    calm: { r: avg('r'), g: avg('g'), b: avg('b') },
    light: (0.2126 * bg.r + 0.7152 * bg.g + 0.0722 * bg.b) / 255 > 0.5,
  };
}

/** One Path2D per strand around the outline at time t (s). */
function neonPaths(shape: ShapeKind, b: Box, radius: number, t: number): Path2D[] {
  const perimeter = shape === 'ellipse' ? Math.PI * (b.w + b.h) * 0.5 : 2 * (b.w + b.h);
  // ~20 points per wave even on the largest rim; more only costs stroking time
  const n = Math.round(Math.min(180, Math.max(72, perimeter / 14)));
  const pts = sampleOutline(shape, b, radius, n);
  const amp = Math.min(16, 0.035 * Math.min(b.w, b.h));
  return STRANDS.map((st) => {
    const p = new Path2D();
    for (let i = 0; i <= n; i++) {
      const j = (i % n) * 4;
      const u = (i / n) * Math.PI * 2;
      const d = amp * st.amp * (0.7 * Math.sin(st.k1 * u + st.w1 * t + st.ph) + 0.3 * Math.sin(st.k2 * u + st.w2 * t + 1.7 * st.ph));
      const x = pts[j] + pts[j + 2] * d;
      const y = pts[j + 1] + pts[j + 3] * d;
      if (i === 0) p.moveTo(x, y);
      else p.lineTo(x, y);
    }
    return p;
  });
}

/** Glow, body and hot core passes; overlapping strands add up like light. */
/** `skip` drops passes from the outside in: 0 = glow + body + core, 1 = body + core, 2 = core. */
function strokeNeon(ctx: CanvasRenderingContext2D, paths: Path2D[], style: NeonStyle, alpha: number, skip = 0): void {
  if (alpha < 0.01) return;
  const all: Array<[width: number, a: number, whiten: number]> = style.light
    ? [
        [3, 0.22, 0],
        [1.3, 0.9, 0],
      ]
    : [
        [10, 0.16, 0],
        [3.6, 0.5, 0],
        [1.4, 0.9, 0.3],
      ];
  const passes = all.slice(Math.min(skip, all.length - 1));
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  if (!style.light) ctx.globalCompositeOperation = 'lighter';
  for (const [width, a, whiten] of passes) {
    ctx.lineWidth = width;
    paths.forEach((p, i) => {
      ctx.strokeStyle = rgba(mixRgb(style.colors[i % style.colors.length], { r: 255, g: 255, b: 255 }, whiten), a * alpha);
      ctx.stroke(p);
    });
  }
  ctx.restore();
}

// ---- Mipmaps ----

/**
 * Halved copies of a picture (each a 2x2 box filter of the one before). A reflection draws from the
 * smallest copy still at least its own size, so it is never shrunk more than 2x at once: plain
 * bilinear filtering beyond that skips pixels, and thin high-contrast lines (Paper's ink, each
 * reflection's edge) shimmer as the tunnel drifts. Smaller sources are also cheaper to draw.
 */
class MipChain {
  private levels: HTMLCanvasElement[] = [];
  private pool: HTMLCanvasElement[] = [];

  /** A new picture: copies are rebuilt lazily, only as far down as a visible reflection asks. */
  reset(src: HTMLCanvasElement): void {
    this.levels = [src];
  }

  /** The smallest copy at least `deviceWidth` px wide (or the full picture). */
  pick(deviceWidth: number): HTMLCanvasElement {
    for (let i = 0; ; i++) {
      const cur = this.levels[i];
      const half = Math.floor(cur.width / 2);
      if (half < deviceWidth || half < 64 || i >= 4) return cur;
      this.levels[i + 1] ??= this.halve(cur, i);
    }
  }

  private halve(prev: HTMLCanvasElement, i: number): HTMLCanvasElement {
    const next = (this.pool[i] ??= document.createElement('canvas'));
    const w = Math.floor(prev.width / 2);
    const h = Math.floor(prev.height / 2);
    if (next.width !== w || next.height !== h) {
      next.width = w;
      next.height = h;
    } else {
      next.getContext('2d')?.clearRect(0, 0, w, h);
    }
    // Bilinear at exactly half size averages each 2x2 block: a box filter.
    next.getContext('2d')?.drawImage(prev, 0, 0, w, h);
    return next;
  }
}

// ---- Overlay: canvas, info panel, focus, open/close choreography ----

/** The page mirror gets the full panel; the round one stays compact so the tunnel shows. */
function panelHtml(kind: MirrorConfig['kind']): string {
  const body =
    kind === 'page'
      ? `<p id="mirror-lead" class="mirror__lead">You found the easter egg. Here's what's going on behind it:</p>
      <ul class="mirror__facts">
        <li>Vite + TypeScript, no UI framework</li>
        <li>Constellation map and theme effects drawn with Canvas 2D</li>
        <li>Case studies written in Markdown, built into static pages by a Node script on every deploy</li>
        <li>The recursion: one snapshot of the page, drawn inside itself at every depth</li>
      </ul>`
      : `<p id="mirror-lead" class="mirror__lead">You found me. Each frame paints one reflection, then pastes the
        previous frame inside it to make the rest. All hand-built with TypeScript and Canvas 2D.</p>`;
  return `
    <div class="mirror__panel">
      <p class="mirror__kicker">Intentional infinite recursion</p>
      <h2 id="mirror-title" class="mirror__title">This site</h2>
      ${body}
      <div class="mirror__actions">
        <a class="btn" href="${REPO_URL}" target="_blank" rel="noopener noreferrer">See the code</a>
        <button type="button" class="btn btn--ghost" data-mirror-close>
          Step back out <kbd class="mirror__key">Esc</kbd>
        </button>
      </div>
    </div>`;
}

function runMirror(cfg: MirrorConfig): void {
  openMirror?.close();
  const reduced = reducedMotion();

  const root = document.createElement('div');
  root.className = `mirror mirror--${cfg.kind}`;
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-labelledby', 'mirror-title');
  root.setAttribute('aria-describedby', 'mirror-lead');
  root.tabIndex = -1;
  const canvas = document.createElement('canvas');
  canvas.className = 'mirror__canvas';
  canvas.setAttribute('aria-hidden', 'true');
  root.append(canvas);
  root.insertAdjacentHTML('beforeend', panelHtml(cfg.kind));
  const panel = root.querySelector<HTMLElement>('.mirror__panel');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const c = ctx;
  const neon = neonStyle();
  document.documentElement.setAttribute('data-mirror', cfg.kind);

  let w = 0;
  let h = 0;
  /** Extra neon passes dropped on reflected rims once resolution can't go lower */
  let neonTrim = 0;
  let quality = Math.min(window.devicePixelRatio || 1, MAX_QUALITY);
  // Start where the last opening of this mirror settled (per tab session).
  const detailKey = `mirror-detail:${cfg.kind}`;
  try {
    const saved = JSON.parse(sessionStorage.getItem(detailKey) ?? 'null') as { quality: number; neonTrim: number } | null;
    if (saved) {
      quality = Math.min(quality, Math.max(MIN_QUALITY, saved.quality));
      neonTrim = Math.min(2, Math.max(0, saved.neonTrim));
    }
  } catch {
    /* storage unavailable: start at full detail */
  }
  /**
   * Size the canvas to the overlay at the current quality. `cfg.resize` (which may re-snapshot
   * the page) runs only when the overlay's size changed, not on a quality step.
   */
  function syncSize(force = false): boolean {
    const resized = root.clientWidth !== w || root.clientHeight !== h;
    if (!force && !resized) return false;
    w = root.clientWidth;
    h = root.clientHeight;
    canvas.width = Math.max(1, Math.floor(w * quality));
    canvas.height = Math.max(1, Math.floor(h * quality));
    if (resized) cfg.resize?.(w, h);
    return true;
  }

  const t0 = performance.now();
  let closingAt = 0;
  let rafId = 0;
  let arrivedAt = 0;
  let panelBox: Box | null = null;

  /** 0..1 opening progress (runs backward while closing) */
  function progress(now: number): number {
    if (reduced) return 1;
    if (closingAt) return 1 - clamp01((now - closingAt) / 1000 / CLOSE_SEC);
    return clamp01((now - t0) / 1000 / OPEN_SEC);
  }

  const mips = new MipChain();
  let mipSource: HTMLCanvasElement | null = null;
  let mipVersion = -1;

  /** Draw part of a reflection: dest (overlay coords) maps back through scale s about the eye. */
  function strip(src: HTMLCanvasElement, box: Box, eye: Pt, s: number, d: Box): void {
    if (d.w <= 0 || d.h <= 0) return;
    const k = src.width / box.w;
    const sx = (eye.x + (d.x - eye.x) / s - box.x) * k;
    const sy = (eye.y + (d.y - eye.y) / s - box.y) * k;
    c.drawImage(src, sx, sy, (d.w / s) * k, (d.h / s) * k, d.x, d.y, d.w, d.h);
  }

  /** A small reflected rim: one steady line, one device pixel wide (plus a faint halo when dark). */
  function calmRim(b: Box, radius: number, alpha: number): void {
    c.save();
    if (!neon.light) c.globalCompositeOperation = 'lighter';
    tracePath(c, cfg.shape, b, radius);
    if (!neon.light) {
      c.lineWidth = 3 / quality;
      c.strokeStyle = rgba(neon.calm, 0.18 * alpha);
      c.stroke();
    }
    c.lineWidth = 1 / quality;
    c.strokeStyle = rgba(neon.light ? neon.calm : mixRgb(neon.calm, { r: 255, g: 255, b: 255 }, 0.2), 0.9 * alpha);
    c.stroke();
    c.restore();
  }

  // Ellipse mirrors render by feedback: each frame draws only the outermost reflection and pastes
  // the previous frame, shrunk by c and dimmed by b, into its porthole. Every deeper reflection
  // comes from that one copy, so the cost doesn't grow with depth, and each copy shrinks the last
  // by only c, so nothing aliases. Deeper reflections trail by a frame per level, like light
  // between mirrors. The rims' neon runs in a second chain of its own (renderRings).
  const feedback = [document.createElement('canvas'), document.createElement('canvas')];
  const ringFeedback = [document.createElement('canvas'), document.createElement('canvas')];
  let feedbackIndex = 0;
  let feedbackKey = '';

  /** Last drift phase drawn: when phi drops below it, the drift has looped */
  let lastPhi = -1;

  function renderFeedback(picture: HTMLCanvasElement, box: Box, eye: Pt, phi: number): HTMLCanvasElement {
    const k = cfg.c;
    const bw = Math.max(1, Math.ceil(box.w * quality));
    const bh = Math.max(1, Math.ceil(box.h * quality));
    const key = `${bw}x${bh}@${box.x.toFixed(1)},${box.y.toFixed(1)}`;
    if (key !== feedbackKey) {
      // New geometry: start over (the reflections refill within a few frames).
      for (const cv of [...feedback, ...ringFeedback]) {
        cv.width = bw;
        cv.height = bh;
      }
      feedbackKey = key;
    }
    const prev = feedback[feedbackIndex];
    feedbackIndex ^= 1;
    const cur = feedback[feedbackIndex];
    const x = cur.getContext('2d');
    if (!x) return cur;
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.clearRect(0, 0, bw, bh);
    x.setTransform(quality, 0, 0, quality, -box.x * quality, -box.y * quality);
    const s1 = k ** (1 - phi);
    // Deeper reflections: the previous frame shrunk into the rim. At full strength: dimming here
    // would round down a little on every pass, so a reflection's brightness would depend on how
    // many copies deep it is, and every reflection would brighten at once when the drift loops.
    // The depth darkening is applied once on screen instead (draw).
    const inner = scaleBox(box, eye, k);
    x.drawImage(prev, inner.x, inner.y, inner.w, inner.h);
    // The outermost reflection: the picture's ring at scale s1 (it covers everything outside its
    // porthole, rim * s1).
    const outer = scaleBox(box, eye, s1);
    x.drawImage(picture, outer.x, outer.y, outer.w, outer.h);
    return cur;
  }

  /**
   * The rims' neon, as its own feedback chain on a transparent buffer (same geometry, shrunk by c
   * each frame) so nothing opaque ever covers a ring's glow. Full strength, like the reflections:
   * depth darkening is applied on screen. Deeper rings are copies of the outermost one, so fading
   * it would fade them all at once. When the drift loops, last frame's outer ring, shrunk, already
   * is the new outer ring, so it isn't stroked again (both would double it: a flash down every
   * ring).
   */
  /**
   * Depth darkening over the rim ellipse: brightness (r / rim)^(ln b / ln c) toward the dark
   * glass. Where a reflection's rim sits (r = rim * c^depth) that is exactly b^depth, and it
   * depends only on the radius, so it doesn't change when the drift loops.
   */
  function fadeByDepth(x: CanvasRenderingContext2D, eye: Pt, rim: Box): void {
    const r = rim.w / 2;
    x.save();
    x.translate(eye.x, eye.y);
    x.scale(1, rim.h / rim.w); // the rim ellipse becomes a circle of radius r
    const g = x.createRadialGradient(0, 0, 0, 0, 0, r);
    const gamma = Math.log(cfg.b) / Math.log(cfg.c);
    for (let i = 0; i <= 24; i++) {
      const t = i / 24;
      g.addColorStop(t, rgba(GLASS_RGB, 1 - t ** gamma));
    }
    x.fillStyle = g;
    x.beginPath();
    x.arc(0, 0, r, 0, Math.PI * 2);
    x.fill();
    x.restore();
  }

  function renderRings(box: Box, eye: Pt, phi: number, rimNeon: Path2D[], fresh: boolean): HTMLCanvasElement {
    const k = cfg.c;
    const prev = ringFeedback[feedbackIndex ^ 1];
    const cur = ringFeedback[feedbackIndex];
    const x = cur.getContext('2d');
    if (!x) return cur;
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.clearRect(0, 0, cur.width, cur.height);
    x.setTransform(quality, 0, 0, quality, -box.x * quality, -box.y * quality);
    const inner = scaleBox(box, eye, k);
    x.drawImage(prev, inner.x, inner.y, inner.w, inner.h);
    if (fresh) {
      const s1 = k ** (1 - phi);
      x.translate(eye.x, eye.y);
      x.scale(s1, s1);
      x.translate(-eye.x, -eye.y);
      strokeNeon(x, rimNeon, neon, 1, neonTrim);
    }
    return cur;
  }

  function draw(now: number): void {
    const p = progress(now);
    const e = easeInOut(p);
    const tSec = reduced ? 0 : now / 1000;
    const phi = reduced ? 0 : ((now - t0) / 1000 / LEVEL_SEC) % 1;
    const from = cfg.origin();
    const rest = cfg.eye(w, h);
    const fromC = center(from);
    const eye = { x: lerp(fromC.x, rest.x, e), y: lerp(fromC.y, rest.y, e) };
    const rim = cfg.rim(eye, w, h);
    const aperture = lerpBox(from, rim, e);
    const apertureRadius = lerp(cfg.originRadius, cfg.radius, e);
    const opening = e < 0.999;
    const { c: k, b } = cfg;

    c.setTransform(quality, 0, 0, quality, 0, 0);
    c.clearRect(0, 0, w, h);
    c.fillStyle = rgba({ r: 2, g: 4, b: 12 }, cfg.dim * e);
    c.fillRect(0, 0, w, h);
    if (e <= 0.001) return;

    const { source, box, version } = cfg.picture(eye, rim, w, h);
    if (source !== mipSource || version !== mipVersion) {
      mips.reset(source);
      mipSource = source;
      mipVersion = version;
    }
    /* Crossfade from the trigger into the mirror so it never flashes black */
    const reveal = smoothstep(0, 0.35, p);
    const skipBehind = panelBox && arrivedAt && now - arrivedAt > PANEL_SETTLE_MS ? panelBox : null;
    const isRect = cfg.shape === 'rect';
    /** Rect mirrors need no clip once open: everything is drawn inside these bounds */
    const bounds = isRect ? intersect(rim, aperture) : null;

    if (!isRect) {
      const rimNeon = neonPaths(cfg.shape, rim, cfg.radius, tSec);
      const looped = phi < lastPhi;
      lastPhi = phi;
      // Reduced motion draws once: run the feedback until the deeper reflections are filled in.
      let tunnel: HTMLCanvasElement;
      let rings: HTMLCanvasElement;
      let i = reduced ? 12 : 0;
      do {
        tunnel = renderFeedback(source, box, eye, phi);
        rings = renderRings(box, eye, phi, rimNeon, !looped || i > 0);
      } while (i-- > 0);
      // The reflections end at the rim (the buffer runs past it: the next frame's copy needs that
      // part). The rings aren't clipped once open, so the arriving ring reaches the rim whole.
      c.save();
      tracePath(c, 'ellipse', aperture, 0);
      c.clip();
      c.globalAlpha = reveal;
      c.fillStyle = GLASS;
      c.fill();
      c.drawImage(tunnel, box.x, box.y, box.w, box.h);
      if (!opening) {
        c.restore();
        c.save();
      }
      c.globalAlpha = reveal;
      if (!neon.light) c.globalCompositeOperation = 'lighter';
      c.drawImage(rings, box.x, box.y, box.w, box.h);
      c.globalCompositeOperation = 'source-over';
      // Depth darkening, applied once here rather than per feedback copy.
      c.globalAlpha = reveal;
      fadeByDepth(c, eye, rim);
      c.restore();
      c.globalAlpha = 1;
      // The rim's own neon (traces the trigger's outline while opening). As the outermost ring
      // drifts out to meet it, the rim fades out and the ring takes its place: at the loop the ring
      // is exactly the rim (same strands, same spot, full strength), so brightness matches.
      // Same detail as the rings (neonTrim), or the ring taking over would be dimmer than the rim.
      const handover = smoothstep(0, 0.3, 1 - phi);
      strokeNeon(c, opening ? neonPaths(cfg.shape, aperture, apertureRadius, tSec) : rimNeon, neon, opening ? Math.min(1, e * 3) : handover, neonTrim);
      if (import.meta.env.DEV) devStats.set('mirror', `${cfg.kind} · scale ${quality.toFixed(2)} · neon trim ${neonTrim} · feedback`);
      arrive(now, p);
      return;
    }

    c.save();
    if (opening) {
      tracePath(c, cfg.shape, aperture, apertureRadius);
      c.clip();
    }
    c.globalAlpha = reveal;
    c.fillStyle = GLASS;
    if (bounds) c.fillRect(bounds.x, bounds.y, bounds.w, bounds.h);
    else c.fill();

    // Reflections, outermost first. Each covers the inside of the previous one's rim.
    const levels: Array<{ s: number; depth: number; light: number }> = [];
    const levelAt = (i: number) => {
      const depth = i - phi;
      const s = k ** depth;
      return { depth, s, light: b ** depth, dest: scaleBox(box, eye, s) };
    };
    const hidden = (l: ReturnType<typeof levelAt>) => !!skipBehind && inside(l.dest, skipBehind);
    for (let i = 1, l = levelAt(1); i <= MAX_REFLECTIONS; i++) {
      if (l.light < MIN_LIGHT || l.dest.w < 3 || hidden(l)) break;
      const next = levelAt(i + 1);
      levels.push(l);
      if (bounds) {
        // Only the band around the next reflection (left as glass when the panel hides it).
        const o = intersect(l.dest, bounds);
        const nextDrawn = next.light >= MIN_LIGHT && next.dest.w >= 3;
        const hole = o && (nextDrawn || hidden(next)) ? intersect(next.dest, o) : null;
        if (o) {
          // The band at full strength (unsnapped, so edges glide as the tunnel drifts; the side
          // strips overlap the top / bottom ones by a pixel so shared edges leave no seam), then
          // darkened with one fill.
          const src = mips.pick(l.dest.w * quality);
          c.globalAlpha = reveal;
          if (!hole) strip(src, box, eye, l.s, o);
          else {
            strip(src, box, eye, l.s, { x: o.x, y: o.y, w: o.w, h: hole.y - o.y });
            strip(src, box, eye, l.s, { x: o.x, y: hole.y + hole.h, w: o.w, h: o.y + o.h - hole.y - hole.h });
            const sy = Math.max(o.y, hole.y - 1);
            const sh = Math.min(o.y + o.h, hole.y + hole.h + 1) - sy;
            strip(src, box, eye, l.s, { x: o.x, y: sy, w: hole.x - o.x, h: sh });
            strip(src, box, eye, l.s, { x: hole.x + hole.w, y: sy, w: o.x + o.w - hole.x - hole.w, h: sh });
          }
          c.globalAlpha = reveal * (1 - l.light);
          c.fillStyle = GLASS;
          c.beginPath();
          c.rect(o.x, o.y, o.w, o.h);
          if (hole) c.rect(hole.x, hole.y, hole.w, hole.h);
          c.fill('evenodd');
        }
      }
      l = next;
    }

    // Reflected rims: the rim's strands re-stroked at each depth, fading in as they leave the
    // rim so the drift loop has no seam. Depth 0 (the rim itself) is drawn below. They always lie
    // inside the rim, so once open they skip the clip (stroking under a clip mask is costly).
    if (!opening) c.restore();
    const rimNeon = neonPaths(cfg.shape, rim, cfg.radius, tSec);
    for (const l of levels) {
      const alpha = l.light * reveal * smoothstep(0, 0.3, l.depth);
      if (alpha < 0.01) continue;
      const wavy = smoothstep(NEON_CALM_SCALE, NEON_WAVY_SCALE, l.s * quality);
      if (wavy > 0.01) {
        c.save();
        c.translate(eye.x, eye.y);
        c.scale(l.s, l.s);
        c.translate(-eye.x, -eye.y);
        const skip = (l.depth < NEON_FULL_DEPTH ? 0 : l.depth < NEON_BODY_DEPTH ? 1 : 2) + neonTrim;
        strokeNeon(c, rimNeon, neon, alpha * wavy, skip);
        c.restore();
      }
      if (wavy < 0.99) calmRim(scaleBox(rim, eye, l.s), cfg.radius * l.s, alpha * (1 - wavy));
    }
    if (opening) c.restore();
    c.globalAlpha = 1;

    // The rim's own neon (traces the trigger's outline while opening).
    strokeNeon(c, opening ? neonPaths(cfg.shape, aperture, apertureRadius, tSec) : rimNeon, neon, Math.min(1, e * 3));

    if (import.meta.env.DEV) {
      devStats.set('mirror', `${cfg.kind} · scale ${quality.toFixed(2)} · neon trim ${neonTrim} · ${levels.length} reflections`);
    }

    arrive(now, p);
  }

  /** The info panel arrives once the opening has finished and the effect has had a moment. */
  function arrive(now: number, p: number): void {
    if (arrivedAt || closingAt || p < 1 || now - t0 < OPEN_SEC * 1000 + PANEL_DELAY_MS) return;
    arrivedAt = now;
    root.classList.add('is-arrived');
    // Layout box (ignores the arrival transform), in overlay coords.
    panelBox = panel ? { x: panel.offsetLeft, y: panel.offsetTop, w: panel.offsetWidth, h: panel.offsetHeight } : null;
  }

  // Adaptive detail: if frames average slower than ~45 fps, render fewer pixels (one step aims
  // straight for ~60 fps, since cost tracks pixel count), then at the lowest resolution drop the
  // glow passes from the reflected rims. Never steps back up within one opening.
  let lastFrame = 0;
  let frames = 0;
  let windowMs = 0;
  let windowFrames = 0;
  function adaptQuality(now: number): void {
    const dt = lastFrame ? Math.min(now - lastFrame, 100) : 0;
    lastFrame = now;
    if (++frames <= QUALITY_SKIP_FRAMES) return;
    windowMs += dt;
    if (++windowFrames < QUALITY_WINDOW_FRAMES) return;
    const avg = windowMs / windowFrames;
    windowMs = 0;
    windowFrames = 0;
    if (avg <= SLOW_FRAME_MS) return;
    if (quality > MIN_QUALITY) {
      const next = quality * Math.min(QUALITY_MAX_STEP, Math.sqrt(TARGET_FRAME_MS / avg));
      quality = Math.max(MIN_QUALITY, next);
      syncSize(true);
    } else if (neonTrim < 2) {
      neonTrim++;
    } else {
      return;
    }
    try {
      sessionStorage.setItem(detailKey, JSON.stringify({ quality, neonTrim }));
    } catch {
      /* not remembered */
    }
  }

  /** Source frame last drawn, and when (see MirrorConfig.frame) */
  let drawnFrame = -1;
  let drawnAt = 0;

  function tick(now: number): void {
    rafId = 0;
    adaptQuality(now);
    const frame = cfg.frame?.() ?? -1;
    const settled = progress(now) >= 1 && !closingAt;
    // A live source that hasn't changed: nothing new to show. The floor only covers a source that
    // stopped; anything shorter would redraw between the source's frames on slow devices and
    // bring back the back-and-forth this avoids.
    if (cfg.frame && settled && frame === drawnFrame && now - drawnAt < 250) {
      rafId = requestAnimationFrame(tick);
      return;
    }
    drawnFrame = frame;
    drawnAt = now;
    draw(now);
    if (closingAt && progress(now) <= 0) {
      teardown();
      return;
    }
    if (!reduced) rafId = requestAnimationFrame(tick);
  }

  function close(): void {
    if (closingAt) return;
    root.classList.remove('is-arrived');
    panelBox = null;
    if (reduced) {
      teardown();
      return;
    }
    const now = performance.now();
    // Closing partway through opening: start the outro from the current progress.
    closingAt = now - (1 - progress(now)) * CLOSE_SEC * 1000;
    if (!rafId) rafId = requestAnimationFrame(tick);
  }

  function teardown(): void {
    if (import.meta.env.DEV) devStats.delete('mirror');
    cancelAnimationFrame(rafId);
    rafId = 0;
    resizeObs.disconnect();
    document.removeEventListener('keydown', onKeyDown, true);
    document.removeEventListener('wheel', blockScroll);
    document.removeEventListener('touchmove', blockScroll);
    document.documentElement.removeAttribute('data-mirror');
    cfg.dispose?.();
    root.remove();
    if (openMirror === handle) openMirror = null;
    cfg.trigger.focus({ preventScroll: true });
  }

  function focusables(): HTMLElement[] {
    return Array.from(root.querySelectorAll<HTMLElement>('a[href], button'));
  }

  function onKeyDown(e: KeyboardEvent): void {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      close();
      return;
    }
    if (e.key === 'Tab') {
      const items = focusables();
      const i = items.indexOf(document.activeElement as HTMLElement);
      const next = e.shiftKey ? (i <= 0 ? items.length - 1 : i - 1) : (i + 1) % items.length;
      e.preventDefault();
      items[next]?.focus();
      return;
    }
    // The page stays put while a mirror is open (scrolling would move the map under the
    // orbit mirror and force its backdrop to be rebuilt every frame). Space still presses buttons.
    const scrollKeys = [' ', 'PageDown', 'PageUp', 'ArrowDown', 'ArrowUp', 'Home', 'End'];
    const onControl = (e.target as Element | null)?.closest?.('a, button');
    if (scrollKeys.includes(e.key) && !(e.key === ' ' && onControl)) e.preventDefault();
  }

  root.addEventListener('click', (e) => {
    const t = e.target as Element;
    if (t.closest('[data-mirror-close]') || !t.closest('.mirror__panel')) close();
  });
  const blockScroll = (e: Event) => e.preventDefault();
  document.addEventListener('wheel', blockScroll, { passive: false });
  document.addEventListener('touchmove', blockScroll, { passive: false });
  document.addEventListener('keydown', onKeyDown, true);

  const resizeObs = new ResizeObserver(() => {
    if (!syncSize()) return;
    if (panelBox && panel) panelBox = { x: panel.offsetLeft, y: panel.offsetTop, w: panel.offsetWidth, h: panel.offsetHeight };
    if (reduced) draw(performance.now());
  });

  const handle = { close };
  openMirror = handle;
  cfg.host.append(root);
  try {
    syncSize();
  } catch (err) {
    // A picture that fails to paint must not leave an empty overlay: open anyway.
    console.error('mirror: setup failed', err);
  }
  resizeObs.observe(root);
  root.focus({ preventScroll: true });
  if (reduced) {
    arrivedAt = performance.now();
    root.classList.add('is-arrived');
    draw(performance.now());
  } else {
    rafId = requestAnimationFrame(tick);
  }
}

// ---- Page background ----

/**
 * The page's background at viewport size, for pictures of the page: the body's own background
 * (Paper's ruled lines, scrolled into place) under the theme's fixed sky layers, which come from
 * the baked sky when skyBake.ts has one, else are painted from the CSS.
 */
class Backdrop {
  readonly canvas = document.createElement('canvas');
  /** Called whenever a (re)paint finishes; images may still be decoding when resize returns */
  onChange?: () => void;
  private generation = 0;

  resize(w: number, h: number, scale: number): void {
    this.canvas.width = Math.max(1, Math.floor(w * scale));
    this.canvas.height = Math.max(1, Math.floor(h * scale));
    void this.paint(w, h, scale);
  }

  private async paint(w: number, h: number, scale: number): Promise<void> {
    const gen = ++this.generation;
    const off = document.createElement('canvas');
    off.width = this.canvas.width;
    off.height = this.canvas.height;
    const ctx = off.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--color-bg').trim() || GLASS;
    ctx.fillRect(0, 0, w, h);
    const scrollY = getComputedStyle(document.body).backgroundAttachment === 'fixed' ? 0 : window.scrollY;
    await paintElementBackground(ctx, document.body, '', w, h, scale, scrollY);
    const sky = bakedSky();
    if (sky) ctx.drawImage(sky, 0, 0, w, h);
    else {
      for (const pseudo of ['::before', '::after'] as const) {
        await paintElementBackground(ctx, document.body, pseudo, w, h, scale);
      }
    }
    if (gen !== this.generation) return;
    const target = this.canvas.getContext('2d');
    if (!target) return;
    target.clearRect(0, 0, this.canvas.width, this.canvas.height);
    target.drawImage(off, 0, 0);
    this.onChange?.();
  }
}

// ---- Page mirror (project card) ----

/**
 * The visible page painted into one canvas: the theme backdrop, element boxes, the map's last
 * frame and text. Static while the mirror is open (the site's animations pause underneath).
 */
class PageSnapshot {
  private sky = new Backdrop();
  private boxes = document.createElement('canvas');
  private text = document.createElement('canvas');
  /** Sticky / fixed subtrees (the site header): boxes and text above the scrolling page */
  private top = document.createElement('canvas');
  readonly picture = document.createElement('canvas');
  /** Bumped whenever the picture is recomposed */
  version = 0;
  private scale = 1;

  constructor(private constellation: HTMLCanvasElement | null) {
    this.sky.onChange = () => this.compose();
  }

  capture(w: number, h: number): void {
    this.scale = Math.min(window.devicePixelRatio || 1, MAX_PICTURE_SCALE);
    for (const cv of [this.boxes, this.text, this.top, this.picture]) {
      cv.width = Math.max(1, Math.floor(w * this.scale));
      cv.height = Math.max(1, Math.floor(h * this.scale));
    }
    this.sky.resize(w, h, this.scale);
    this.paintDom(w, h);
    this.compose();
  }

  private ctxOf(cv: HTMLCanvasElement): CanvasRenderingContext2D | null {
    const ctx = cv.getContext('2d');
    ctx?.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    return ctx;
  }

  private paintDom(w: number, h: number): void {
    const boxes = this.ctxOf(this.boxes);
    const text = this.ctxOf(this.text);
    const top = this.ctxOf(this.top);
    const root = document.querySelector('.site-wrap');
    if (!boxes || !text || !top || !root) return;
    for (const ctx of [boxes, text, top]) ctx.clearRect(0, 0, w, h);

    const styles = new Map<Element, CSSStyleDeclaration>();
    const style = (el: Element) => {
      let cs = styles.get(el);
      if (!cs) {
        cs = getComputedStyle(el);
        styles.set(el, cs);
      }
      return cs;
    };
    const opacities = new Map<Element, number>();
    const opacity = (el: Element | null): number => {
      if (!el || el === document.documentElement) return 1;
      let o = opacities.get(el);
      if (o === undefined) {
        o = parseFloat(style(el).opacity) * opacity(el.parentElement);
        opacities.set(el, o);
      }
      return o;
    };
    const layered = new Map<Element, boolean>();
    const inTopLayer = (el: Element | null): boolean => {
      if (!el || el === root) return false;
      let v = layered.get(el);
      if (v === undefined) {
        const pos = style(el).position;
        v = pos === 'sticky' || pos === 'fixed' || inTopLayer(el.parentElement);
        layered.set(el, v);
      }
      return v;
    };
    const onScreen = (r: DOMRect) => r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < h && r.right > 0 && r.left < w;

    /** Frosted (backdrop-filter) top-layer boxes: the page under them is blurred out of sight */
    const frosted: DOMRect[] = [];
    for (const el of root.querySelectorAll('*')) {
      if (el.closest('svg, canvas, .sr-only')) continue;
      const r = el.getBoundingClientRect();
      if (!onScreen(r)) continue;
      const cs = style(el);
      const alpha = opacity(el);
      if (cs.visibility === 'hidden' || alpha < 0.02) continue;
      const b: CanvasRenderingContext2D = inTopLayer(el) ? top : boxes;
      if (b === top && cs.getPropertyValue('backdrop-filter') !== 'none') frosted.push(r);
      b.globalAlpha = alpha;

      const radius = (v: string) =>
        Math.min(v.endsWith('%') ? (Math.min(r.width, r.height) * parseFloat(v)) / 100 : parseFloat(v) || 0, r.width / 2, r.height / 2);
      const rad = radius(cs.borderTopLeftRadius);
      const textClip = cs.backgroundClip === 'text' || cs.getPropertyValue('-webkit-background-clip') === 'text';
      if (!textClip && !isTransparent(cs.backgroundColor)) {
        b.fillStyle = cs.backgroundColor;
        b.beginPath();
        b.roundRect(r.x, r.y, r.width, r.height, rad);
        b.fill();
      }

      const sides = [
        { w: parseFloat(cs.borderTopWidth), c: cs.borderTopColor },
        { w: parseFloat(cs.borderRightWidth), c: cs.borderRightColor },
        { w: parseFloat(cs.borderBottomWidth), c: cs.borderBottomColor },
        { w: parseFloat(cs.borderLeftWidth), c: cs.borderLeftColor },
      ];
      const uniform = sides.every((s) => s.w === sides[0].w && s.c === sides[0].c);
      if (uniform && sides[0].w > 0 && !isTransparent(sides[0].c)) {
        const bw = sides[0].w;
        b.strokeStyle = sides[0].c;
        b.lineWidth = bw;
        b.beginPath();
        b.roundRect(r.x + bw / 2, r.y + bw / 2, r.width - bw, r.height - bw, Math.max(0, rad - bw / 2));
        b.stroke();
      } else if (!uniform) {
        const [t, rt, bt, lt] = sides;
        const strip = (s: { w: number; c: string }, x: number, y: number, sw: number, sh: number) => {
          if (s.w <= 0 || isTransparent(s.c)) return;
          b.fillStyle = s.c;
          b.fillRect(x, y, sw, sh);
        };
        strip(t, r.x, r.y, r.width, t.w);
        strip(rt, r.right - rt.w, r.y, rt.w, r.height);
        strip(bt, r.x, r.bottom - bt.w, r.width, bt.w);
        strip(lt, r.x, r.y, lt.w, r.height);
      }

      if (el instanceof HTMLImageElement && el.complete && el.naturalWidth > 0) {
        b.drawImage(el, r.x, r.y, r.width, r.height);
      }
    }
    boxes.globalAlpha = 1;
    top.globalAlpha = 1;

    // Text, word by word at its laid-out position.
    const css = getComputedStyle(document.documentElement);
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const parent = node.parentElement;
      const data = node.nodeValue ?? '';
      if (!parent || !data.trim() || parent.closest('svg, canvas, script, style, .sr-only')) continue;
      const cs = style(parent);
      const alpha = opacity(parent);
      if (cs.visibility === 'hidden' || alpha < 0.02) continue;
      const t = inTopLayer(parent) ? top : text;

      t.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      t.letterSpacing = cs.letterSpacing === 'normal' ? '0px' : cs.letterSpacing;
      t.globalAlpha = alpha;
      const pr = parent.getBoundingClientRect();
      if (isTransparent(cs.color)) {
        // Gradient headings (background-clip: text): approximate the theme's text -> accent sweep.
        const g = t.createLinearGradient(pr.left, pr.top, pr.right, pr.bottom);
        g.addColorStop(0, css.getPropertyValue('--color-text').trim() || '#fff');
        g.addColorStop(1, css.getPropertyValue('--color-accent').trim() || '#fff');
        t.fillStyle = g;
      } else {
        t.fillStyle = cs.color;
      }
      const m = t.measureText('Hg');
      const asc = m.fontBoundingBoxAscent;
      const desc = m.fontBoundingBoxDescent;
      const transform = cs.textTransform;

      for (const word of data.matchAll(/\S+/g)) {
        const start = word.index ?? 0;
        range.setStart(node, start);
        range.setEnd(node, start + word[0].length);
        const r = range.getClientRects()[0];
        if (!r || !onScreen(r)) continue;
        const str =
          transform === 'uppercase'
            ? word[0].toUpperCase()
            : transform === 'lowercase'
              ? word[0].toLowerCase()
              : word[0];
        t.fillText(str, r.left, r.top + (r.height - (asc + desc)) / 2 + asc);
      }
    }
    for (const ctx of [text, top]) {
      ctx.globalAlpha = 1;
      ctx.letterSpacing = '0px';
    }
    for (const ctx of [boxes, text]) {
      ctx.globalCompositeOperation = 'destination-out';
      for (const r of frosted) ctx.fillRect(r.x, r.y, r.width, r.height);
      ctx.globalCompositeOperation = 'source-over';
    }
  }


  /** Flatten the layers into the picture. */
  private compose(): void {
    const ctx = this.ctxOf(this.picture);
    if (!ctx) return;
    this.version++;
    const w = this.picture.width / this.scale;
    const h = this.picture.height / this.scale;
    ctx.drawImage(this.sky.canvas, 0, 0, w, h);
    ctx.drawImage(this.boxes, 0, 0, w, h);
    const map = this.constellation;
    const r = map?.getBoundingClientRect();
    if (map && r && map.width > 0 && r.bottom > 0 && r.top < h) ctx.drawImage(map, r.x, r.y, r.width, r.height);
    ctx.drawImage(this.text, 0, 0, w, h);
    ctx.drawImage(this.top, 0, 0, w, h);
  }
}

/**
 * Open the page mirror from a project card. The card's outline lights up, opens into a mirror
 * over the page, and the page recedes into itself.
 */
/** The rim sits at this fraction of the viewport */
const PAGE_RIM = 0.84;
/**
 * Scale from one reflection to the next: every other step of a true PAGE_RIM mirror, so half as
 * many copies. The page is fitted inside rim / c, so each copy shows more of its edges.
 */
const PAGE_SCALE = PAGE_RIM * PAGE_RIM;

export function openPageMirror(card: HTMLElement, trigger: HTMLElement): void {
  const snapshot = new PageSnapshot(document.getElementById('constellation-canvas') as HTMLCanvasElement | null);
  const cardBox = (): Box => {
    const r = card.getBoundingClientRect();
    return { x: r.x, y: r.y, w: r.width, h: r.height };
  };

  runMirror({
    kind: 'page',
    shape: 'rect',
    host: document.body,
    trigger,
    c: PAGE_SCALE,
    b: 0.68,
    dim: 0.55,
    radius: 14,
    origin: cardBox,
    originRadius: 10,
    eye: (w, h) => ({ x: w / 2, y: h / 2 }),
    rim: (eye, w, h) => scaleBox({ x: 0, y: 0, w, h }, eye, PAGE_RIM),
    picture: (eye, rim) => ({ source: snapshot.picture, box: scaleBox(rim, eye, 1 / PAGE_SCALE), version: snapshot.version }),
    resize: (w, h) => snapshot.capture(w, h),
  });
}

// ---- Orbit mirror (constellation hub) ----

export interface OrbitMirrorSource {
  /** Hub position (canvas CSS px) */
  center(): Pt;
  /** Hub radius (CSS px) */
  radius: number;
  /** Count of map frames drawn so far (the picture is only recomposed when it changes) */
  frame(): number;
}

let centering = false;
/**
 * The eye lands this far above the middle of the visible area, so the map sits a little high:
 * its bottom edge clears the bottom of the screen and the text above it slips under the header
 * instead of showing half a line.
 */
const CENTER_RAISE_PX = 15;

/**
 * Scroll so the map's eye (overlay coords `eyeY`) sits mid-way down the area below the sticky
 * header, unless the whole map is already in view; resolves once the scroll has settled.
 */
async function centerMap(map: HTMLElement, eyeY: number): Promise<void> {
  const r = map.getBoundingClientRect();
  const top = Math.max(0, document.querySelector('.site-header')?.getBoundingClientRect().bottom ?? 0);
  if (r.top >= top && r.bottom <= window.innerHeight) return;
  const target = window.scrollY + r.top + eyeY - (top + (window.innerHeight - top) / 2) + CENTER_RAISE_PX;
  window.scrollTo({ top: Math.max(0, target), behavior: reducedMotion() ? 'auto' : 'smooth' });
  await new Promise<void>((done) => {
    const giveUp = window.setTimeout(done, 1200);
    let last = NaN;
    let still = 0;
    const watch = () => {
      still = Math.abs(window.scrollY - last) < 0.5 ? still + 1 : 0;
      last = window.scrollY;
      if (still >= 3) {
        window.clearTimeout(giveUp);
        done();
      } else requestAnimationFrame(watch);
    };
    requestAnimationFrame(watch);
  });
}

/**
 * Open the elliptical mirror from the constellation's center hub: it grows out of the hub to
 * cover the map, and the live map repeats inside it. The map is scrolled to the middle of the
 * screen first, so the mirror is never cut off.
 */
/**
 * Each reflection only shows its outer band (the next one covers the middle), so the reflected
 * map is fitted inside the rim / c and c is low enough that the bands fall on the galaxy's stars.
 */
const ORBIT_SCALE = 0.6;

export async function openOrbitMirror(canvas: HTMLCanvasElement, src: OrbitMirrorSource): Promise<void> {
  const host = canvas.parentElement;
  if (!host || centering) return;
  centering = true;
  try {
    await centerMap(host, src.center().y);
  } finally {
    centering = false;
  }
  /* The map canvas is transparent: reflect it over the sky and the map's surface tint. That
     backdrop only changes on scroll / resize, so it is masked to the ellipse once and reused. */
  const sky = new Backdrop();
  const surface = getComputedStyle(host).backgroundColor;
  const r0 = src.radius;
  const header = document.querySelector('.site-header');
  const backdrop = document.createElement('canvas');
  const picture = document.createElement('canvas');
  let backdropKey = '';
  let pictureKey = '';
  let pictureVersion = 0;
  sky.onChange = () => (backdropKey = '');

  /** Picture coords -> the map fitted to cover the picture box, scaled about the eye. */
  function fitMap(ctx: CanvasRenderingContext2D, box: Box, eye: Pt, s: number, w: number, h: number): void {
    const f = Math.max(box.w / w, box.h / h);
    ctx.setTransform(s, 0, 0, s, -box.x * s, -box.y * s);
    ctx.translate(eye.x, eye.y);
    ctx.scale(f, f);
    ctx.translate(-eye.x, -eye.y);
  }

  function paintBackdrop(box: Box, rim: Box, eye: Pt, map: DOMRect, s: number, w: number, h: number): void {
    const ctx = backdrop.getContext('2d');
    if (!ctx) return;
    backdrop.width = picture.width = Math.max(1, Math.ceil(box.w * s));
    backdrop.height = picture.height = Math.max(1, Math.ceil(box.h * s));
    ctx.setTransform(s, 0, 0, s, -box.x * s, -box.y * s);
    // A ring: the outermost reflection only shows between its own rim and the porthole it
    // leaves for the deeper ones (filled by feedback, see runMirror).
    const outer = scaleBox(rim, eye, 1 / ORBIT_SCALE);
    ctx.beginPath();
    ctx.ellipse(eye.x, eye.y, outer.w / 2, outer.h / 2, 0, 0, Math.PI * 2);
    ctx.ellipse(eye.x, eye.y, rim.w / 2, rim.h / 2, 0, 0, Math.PI * 2);
    ctx.clip('evenodd');
    ctx.fillStyle = GLASS;
    ctx.fillRect(box.x, box.y, box.w, box.h);
    fitMap(ctx, box, eye, s, w, h);
    // The sky behind the map (shifted on screen if the map is partly scrolled out of view).
    const sx = Math.min(Math.max(map.x, 0), Math.max(0, sky.canvas.width - w));
    const sy = Math.min(Math.max(map.y, 0), Math.max(0, sky.canvas.height - h));
    ctx.drawImage(sky.canvas, sx, sy, w, h, 0, 0, w, h);
    if (!isTransparent(surface)) {
      ctx.fillStyle = surface;
      ctx.fillRect(0, 0, w, h);
    }
  }

  runMirror({
    kind: 'orbit',
    shape: 'ellipse',
    host,
    trigger: canvas,
    frame: () => src.frame(),
    c: ORBIT_SCALE,
    b: 0.78,
    dim: 0.35,
    radius: 0,
    origin() {
      const p = src.center();
      return { x: p.x - r0, y: p.y - r0, w: r0 * 2, h: r0 * 2 };
    },
    originRadius: 0,
    eye: () => src.center(),
    rim(eye, w, h) {
      // As large as the map allows around the hub, leaving room for the glow, and no larger than
      // the part of the screen below the sticky header (a map taller than that is centered in it).
      const margin = Math.max(14, 0.03 * Math.min(w, h));
      const map = canvas.getBoundingClientRect();
      const top = Math.max(0, header?.getBoundingClientRect().bottom ?? 0);
      const eyeOnScreen = { x: map.left + eye.x, y: map.top + eye.y };
      const roomX = Math.min(eye.x, w - eye.x, eyeOnScreen.x, window.innerWidth - eyeOnScreen.x);
      const roomY = Math.min(eye.y, h - eye.y, eyeOnScreen.y - top, window.innerHeight - eyeOnScreen.y);
      const rx = Math.max(r0, roomX - margin);
      const ry = Math.max(r0, roomY - margin);
      return { x: eye.x - rx, y: eye.y - ry, w: rx * 2, h: ry * 2 };
    },
    picture(eye, rim, w, h) {
      const box = scaleBox(rim, eye, 1 / ORBIT_SCALE);
      // The map is a 1x canvas stretched to cover the box (fitMap): a picture finer than that
      // holds no more detail, only more pixels to composite and halve every frame.
      const s = Math.min(window.devicePixelRatio || 1, 1) / Math.max(1, Math.max(box.w / w, box.h / h));
      const map = canvas.getBoundingClientRect();
      const key = [box.x, box.y, box.w, box.h, map.x, map.y].map(Math.round).join();
      if (key !== backdropKey) {
        backdropKey = key;
        paintBackdrop(box, rim, eye, map, s, w, h);
      }
      // Skip recomposing when the map hasn't drawn a new frame since the last one.
      const frameKey = `${key}:${src.frame()}`;
      const ctx = frameKey !== pictureKey ? picture.getContext('2d') : null;
      pictureKey = frameKey;
      if (ctx) {
        pictureVersion++;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalCompositeOperation = 'copy';
        ctx.drawImage(backdrop, 0, 0);
        // The live map, kept inside the ellipse by the backdrop's alpha.
        ctx.globalCompositeOperation = 'source-atop';
        fitMap(ctx, box, eye, s, w, h);
        ctx.drawImage(canvas, 0, 0, w, h);
        ctx.globalCompositeOperation = 'source-over';
      }
      return { source: picture, box, version: pictureVersion };
    },
    resize() {
      sky.resize(document.documentElement.clientWidth, window.innerHeight, 1);
    },
  });
}
