import { alphaOf, glowSprite, sprite, stamp } from './canvasSprites';
import { devStats } from './devStats';
import { heatColor } from './emberSparks';

export type OrbitTier = 'featured' | 'outer' | 'archive';

export interface ProjectForMap {
  id: string;
  slug: string;
  title: string;
  writeUpUrl: string;
  tech: string[];
  orbitTier?: OrbitTier;
  orbitGroup?: string | null;
}

export interface ConstellationOptions {
  /**
   * Makes the center hub (Jeremy B.) interactive: hover / select shows this hint, and opening it
   * fires `constellation:hub` on the canvas instead of navigating.
   */
  hubHint?: string;
  /** Embedded maps can use a local palette and a different route layout. */
  themeRoot?: HTMLElement;
  onProject?: (slug: string) => void;
}

/** Detail of the `constellation:hub` event */
export interface ConstellationHubDetail {
  /** Hub position (canvas CSS px) */
  center(): { x: number; y: number };
  /** Hub radius (CSS px) */
  radius: number;
  /** Count of frames drawn so far */
  frame(): number;
}

/** Keyboard / touch selection value for the hub (star indices are >= 0, none = -1) */
const HUB_SEL = -2;
const HUB_HIT_R = 30;
const HUB_R = 21;

const OUTER_ORBIT_MUL = 1.22;
const ARCHIVE_NODE_SCALE = 0.65;
const OUTER_NODE_SCALE = 0.85;
/** Main galaxy position of the Archives sub-hub (rad) */
const ARCHIVE_HUB_ANGLE = Math.PI * 0.78;
const ARCHIVE_HUB_RIPPLE = 0.82;
/** Radius (px) at which archive moons orbit the Archives hub */
const ARCHIVE_MOON_ORBIT_PX = 54;
/** Slow orbit speed for archive moons around the Archives hub (animT units) */
const ARCHIVE_MOON_OMEGA = 0.28;
/** Wall-clock seconds each archive title is shown in the carousel */
const ARCHIVE_LABEL_SLOT_SEC = 4.2;
const ARCHIVE_HUB_HIT_R = 30;
const ARCHIVE_HUB_HINT = 'Earlier work; skills still apply.';
const ARCHIVE_LABEL_FADE_IN = 0.18;
const ARCHIVE_LABEL_HOLD_END = 0.72;

/** Per-slug placement: CCW angle (rad) and orbit ripple for featured projects */
const FEATURED_LAYOUT: Record<string, { angle: number; ripple: number }> = {
  /* Top-left of center, clear of the outer ring's first star (top-right) */
  trellan: { angle: -1.85, ripple: 0.84 },
  'wrinkle-website': { angle: -0.2, ripple: 0.86 },
  'likely-cause': { angle: 0.55, ripple: 0.72 },
  clipspan: { angle: 1.3, ripple: 0.9 },
  /* Upper-left, clear of the Archives hub (lower-left) */
  darkstock: { angle: 3.62, ripple: 0.86 },
};

/** Short canvas labels (avoid long titles on the constellation map) */
function mapLabel(project: ProjectForMap): string {
  const bySlug: Record<string, string> = {
    trellan: 'Trellan',
    darkstock: 'Darkstock',
    'wrinkle-website': 'Wrinkle Witch',
    'likely-cause': 'Likely Cause',
    clipspan: 'ClipSpan',
    'zap-contributions': 'Zap: Open Source',
    ossg: 'Office Supply Stealth',
  };
  return bySlug[project.slug] ?? project.title;
}

/** One archive title at a time: fade in, hold, fade out, then switch index. */
function archiveLabelSpotlight(
  animT: number,
  count: number
): { idx: number; alpha: number } {
  if (count <= 0) return { idx: 0, alpha: 0 };
  const tSec = animT / ANIM_PER_SEC;
  const phase = (tSec % ARCHIVE_LABEL_SLOT_SEC) / ARCHIVE_LABEL_SLOT_SEC;
  const idx = Math.floor(tSec / ARCHIVE_LABEL_SLOT_SEC) % count;
  let alpha = 0;
  if (phase < ARCHIVE_LABEL_FADE_IN) {
    alpha = phase / ARCHIVE_LABEL_FADE_IN;
  } else if (phase < ARCHIVE_LABEL_HOLD_END) {
    alpha = 1;
  } else {
    alpha = (1 - phase) / (1 - ARCHIVE_LABEL_HOLD_END);
  }
  return { idx, alpha: Math.max(0, Math.min(1, alpha)) };
}

interface ArchiveHubState {
  baseAngle: number;
  orbitRx: number;
  orbitRy: number;
  ringRadius: number;
}

interface Star {
  baseAngle: number;
  orbitRx: number;
  orbitRy: number;
  project: ProjectForMap;
  r: number;
  tier: OrbitTier;
  /** When true, this node orbits the Archives hub instead of the galaxy center */
  orbitsArchiveHub?: boolean;
  /** Fixed phase on the archive moon ring (rad) */
  moonAngle?: number;
  /** Index among archive moons for rotating label spotlight */
  archiveIndex?: number;
  /** World position for the current frame (written once per frame by updateStarPositions) */
  wx: number;
  wy: number;
}

function tierOf(p: ProjectForMap): OrbitTier {
  return p.orbitTier ?? 'featured';
}

function buildStars(projects: ProjectForMap[], wCss: number, hCss: number): {
  stars: Star[];
  archiveHub: ArchiveHubState | null;
} {
  const featured = projects.filter((p) => tierOf(p) === 'featured');
  const outer = projects.filter((p) => tierOf(p) === 'outer');
  const archive = projects.filter((p) => tierOf(p) === 'archive');
  const stars: Star[] = [];

  featured.forEach((project, i) => {
    const layout = FEATURED_LAYOUT[project.slug];
    const t = layout?.angle ?? (i / Math.max(featured.length, 1)) * Math.PI * 2 - Math.PI / 2 + 0.12;
    const ripple = layout?.ripple ?? 0.82 + (i % 4) * 0.05;
    stars.push({
      baseAngle: t,
      orbitRx: wCss * 0.36 * ripple,
      orbitRy: hCss * 0.28 * ripple,
      project,
      r: NODE_R,
      tier: 'featured',
      wx: 0,
      wy: 0,
    });
  });

  outer.forEach((project, i) => {
    const count = outer.length;
    const t = (i / Math.max(count, 1)) * Math.PI * 2 - Math.PI / 2 + 0.55;
    const ripple = 0.9;
    stars.push({
      baseAngle: t,
      orbitRx: wCss * 0.36 * ripple * OUTER_ORBIT_MUL,
      orbitRy: hCss * 0.28 * ripple * OUTER_ORBIT_MUL,
      project,
      r: NODE_R * OUTER_NODE_SCALE,
      tier: 'outer',
      wx: 0,
      wy: 0,
    });
  });

  let archiveHub: ArchiveHubState | null = null;
  if (archive.length > 0) {
    archiveHub = {
      baseAngle: ARCHIVE_HUB_ANGLE,
      orbitRx: wCss * 0.36 * ARCHIVE_HUB_RIPPLE,
      orbitRy: hCss * 0.28 * ARCHIVE_HUB_RIPPLE,
      ringRadius: ARCHIVE_MOON_ORBIT_PX,
    };
    archive.forEach((project, i) => {
      const n = archive.length;
      const moonAngle = (i / n) * Math.PI * 2 - Math.PI / 2;
      stars.push({
        baseAngle: 0,
        orbitRx: 0,
        orbitRy: 0,
        project,
        r: NODE_R * ARCHIVE_NODE_SCALE,
        tier: 'archive',
        orbitsArchiveHub: true,
        moonAngle,
        archiveIndex: i,
        wx: 0,
        wy: 0,
      });
    });
  }

  return { stars, archiveHub };
}

function archiveHubPos(
  hub: ArchiveHubState,
  cx: number,
  cy: number,
  spin: number
): { x: number; y: number } {
  const a = hub.baseAngle + spin;
  return {
    x: cx + Math.cos(a) * hub.orbitRx,
    y: cy + Math.sin(a) * hub.orbitRy,
  };
}

function starWorldPos(
  s: Star,
  cx: number,
  cy: number,
  spin: number,
  animT: number,
  hub: ArchiveHubState | null
): { x: number; y: number } {
  if (s.orbitsArchiveHub && hub && s.moonAngle != null) {
    const hp = archiveHubPos(hub, cx, cy, spin);
    const angle = s.moonAngle + animT * ARCHIVE_MOON_OMEGA;
    return {
      x: hp.x + Math.cos(angle) * hub.ringRadius,
      y: hp.y + Math.sin(angle) * hub.ringRadius,
    };
  }
  return galaxyPos(s, cx, cy, spin);
}

interface BgDot {
  ang: number;
  rx: number;
  ry: number;
  r: number;
  /** Per-star twinkle phase & speed (subtle brightness pulse) */
  twinklePhase: number;
  twinkleSpeed: number;
}

/** Mid-size orbiting specks: larger than mini background stars, smaller than skill satellites */
interface MidOrbiter {
  ang: number;
  rx: number;
  ry: number;
  r: number;
  twinklePhase: number;
  twinkleSpeed: number;
  spinRate: number;
}

interface SkillSat {
  parentIndex: number;
  label: string;
  /** Base clock angle (rad) around parent in the radial/tangent frame */
  phi: number;
  /** Orbit radius (px) from parent — varies per satellite (moon-like distances) */
  orbitRadius: number;
  /** Phase offset for moon orbit (rad) */
  moonPhase: number;
  /** Angular speed around parent (rad per unit animT) — varies per satellite */
  moonOmega: number;
}

const MAX_SKILLS = 5;
/** Skill satellites orbit between a legible inner radius and this outer cap (px). */
const SKILL_ORBIT_MIN = 48;
const SKILL_ORBIT_MAX = 80;
/** Moon angular speed at outer orbit (rad per animT unit) — slower than legacy average. */
const MOON_OMEGA_OUTER = 0.026;
/** Moon angular speed at inner orbit — capped below legacy max (~0.6) so nothing spins faster than before. */
const MOON_OMEGA_INNER = 0.36;
/** Galaxy spin rate (rad per second) — time-based so throttled tabs stay smooth */
const SPIN_PER_SEC = 0.108;
/** animT rate (per second) — twinkle/breathe phases */
const ANIM_PER_SEC = 1.08;
/** Base radius for project nodes (CSS px); ~50% larger than original. */
const NODE_R = 14;
/** Skill satellite dot radii (CSS px) when highlighted / dim. */
const SAT_R_HI = 6;
const SAT_R_LO = 4;

/** Matrix theme: monospace glyphs (size still follows orbit / highlight logic) */
const MATRIX_NODE_CHARS = ['@', '#', '*', '%', '&', 'O', '+', 'X', '8', 'H', 'Q', 'D', '0'];
/** Chunky ASCII (avoid . , | ' etc. — read like nodes at small sizes) */
const MATRIX_SAT_CHARS = [
  '+',
  '*',
  'o',
  'O',
  '0',
  ':',
  '@',
  '#',
  '%',
  '^',
  '~',
  '=',
  'x',
  '8',
  '&',
];
const MATRIX_MID_CHARS = [
  'o',
  'O',
  '0',
  '*',
  '+',
  ':',
  '(',
  ')',
  'x',
  'X',
  '%',
  '#',
  '@',
  '~',
  '=',
];

/** Matrix: node & satellite glyphs ~2.5× prior size; mid orbiters ~2× (“+100%”) */
const MATRIX_NODE_SAT_GLYPH_SCALE = 2.5;
const MATRIX_MID_GLYPH_SCALE = 2;

/** Golden-angle hue step so neighboring projects read as distinct in any theme */
const GOLDEN_HUE = 137.508;
/** Background dots are drawn in this many twinkle-brightness groups (one fill call each). */
const TWINKLE_BUCKETS = 6;
/** Ember: project hues stay within a warm band around the accent (degrees below / above). */
const WARM_HUE_BELOW = 35;
const WARM_HUE_SPAN = 75;
/** Paper: real ink colors (ballpoint blue, red, green, graphite, violet), cycled per project. */
const PAPER_INKS = ['#1e40af', '#b91c1c', '#15803d', '#374151', '#6d28d9'];

/** spread = golden-angle rainbow; warm = Ember band; ink = Paper pen colors */
type PaletteMode = 'spread' | 'warm' | 'ink';

/** Small deterministic PRNG so the backdrop is identical after every rebuild (resize). */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const LAYOUT_SEED = 0x6a62; // "jb"

interface RGB {
  r: number;
  g: number;
  b: number;
}

interface NodePaletteEntry {
  fill: string;
  fillDim: string;
  glow: string;
  /** Soft shadow for dim project nodes */
  shadowDim: string;
  /** Low-opacity stroke for hub → node lines when not hovered */
  hubLineMuted: string;
}

function withAlpha(hexOrCss: string, alpha: number): string {
  const rgb = parseCssColor(hexOrCss);
  if (!rgb) return hexOrCss;
  return `rgba(${rgb.r},${rgb.g},${rgb.b},${alpha})`;
}

function parseCssColor(input: string): RGB | null {
  const s = input.trim();
  if (!s) return null;
  if (s.startsWith('#')) {
    const hex = s.slice(1);
    if (hex.length === 3) {
      return {
        r: parseInt(hex[0] + hex[0], 16),
        g: parseInt(hex[1] + hex[1], 16),
        b: parseInt(hex[2] + hex[2], 16),
      };
    }
    if (hex.length === 6) {
      return {
        r: parseInt(hex.slice(0, 2), 16),
        g: parseInt(hex.slice(2, 4), 16),
        b: parseInt(hex.slice(4, 6), 16),
      };
    }
  }
  const m = s.match(/^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/);
  if (m) {
    return { r: +m[1], g: +m[2], b: +m[3] };
  }
  return null;
}

function rgbToHsl(r: number, g: number, b: number): { h: number; s: number; l: number } {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  const l = (max + min) / 2;
  let s = 0;
  if (d !== 0) {
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
        break;
      case g:
        h = ((b - r) / d + 2) / 6;
        break;
      default:
        h = ((r - g) / d + 4) / 6;
    }
  }
  return { h: h * 360, s, l };
}

function hslToRgb(h: number, s: number, l: number): RGB {
  h /= 360;
  if (s === 0) {
    const v = Math.round(l * 255);
    return { r: v, g: v, b: v };
  }
  const hue2rgb = (p: number, q: number, t: number) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return {
    r: Math.round(hue2rgb(p, q, h + 1 / 3) * 255),
    g: Math.round(hue2rgb(p, q, h) * 255),
    b: Math.round(hue2rgb(p, q, h - 1 / 3) * 255),
  };
}

function rgbToHex(r: number, g: number, b: number): string {
  const h = (n: number) => n.toString(16).padStart(2, '0');
  return `#${h(r)}${h(g)}${h(b)}`;
}

/** WCAG relative luminance (sRGB), 0–1 */
function relativeLuminance(rgb: RGB): number {
  const lin = (c: number) => {
    const x = c / 255;
    return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  };
  const r = lin(rgb.r);
  const g = lin(rgb.g);
  const b = lin(rgb.b);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function shortestHueDelta(from: number, to: number): number {
  let d = to - from;
  if (d > 180) d -= 360;
  if (d < -180) d += 360;
  return d;
}

/**
 * One distinct color per project, anchored to --color-accent / --color-link and tuned for --color-bg.
 */
function paletteForProjectNodes(
  count: number,
  accentStr: string,
  linkStr: string,
  bgStr: string,
  mode: PaletteMode = 'spread'
): NodePaletteEntry[] {
  if (mode === 'ink') {
    return Array.from({ length: count }, (_, i) => {
      const ink = PAPER_INKS[i % PAPER_INKS.length];
      const rgb = parseCssColor(ink)!;
      return {
        fill: ink,
        fillDim: ink,
        glow: `rgba(${rgb.r},${rgb.g},${rgb.b},0.82)`,
        shadowDim: `rgba(${rgb.r},${rgb.g},${rgb.b},0.4)`,
        hubLineMuted: `rgba(${rgb.r},${rgb.g},${rgb.b},0.13)`,
      };
    });
  }
  const accent = parseCssColor(accentStr);
  const link = parseCssColor(linkStr);
  const bg = parseCssColor(bgStr);
  if (!accent || !bg) {
    const fb = accentStr || '#38bdf8';
    return Array.from({ length: count }, () => ({
      fill: fb,
      fillDim: fb,
      glow: `${fb}cc`,
      shadowDim: 'rgba(148,163,184,0.45)',
      hubLineMuted: 'rgba(148,163,184,0.12)',
    }));
  }
  const aH = rgbToHsl(accent.r, accent.g, accent.b);
  const lH = link ? rgbToHsl(link.r, link.g, link.b) : aH;
  const bgIsDark = relativeLuminance(bg) < 0.4;

  const out: NodePaletteEntry[] = [];
  for (let i = 0; i < count; i++) {
    const linkPull = shortestHueDelta(aH.h, lH.h) * (0.06 + (i % 4) * 0.035);
    let h =
      mode === 'warm'
        ? (aH.h - WARM_HUE_BELOW + ((i * 0.618034) % 1) * WARM_HUE_SPAN) % 360
        : (aH.h + i * GOLDEN_HUE + linkPull) % 360;
    if (h < 0) h += 360;

    let s = Math.min(0.92, Math.max(0.36, aH.s * (0.86 + 0.05 * (i % 5))));
    let L = aH.l;
    if (bgIsDark) {
      L = Math.min(0.82, Math.max(0.42, aH.l + 0.035 * Math.sin(i * 1.2) + (i % 3) * 0.018));
    } else {
      L = Math.max(0.26, Math.min(0.55, aH.l - 0.015 * (i % 4)));
    }

    const rgb = hslToRgb(h, s, L);
    const dimS = Math.min(0.75, s * 0.58);
    const dimL = bgIsDark ? L * 0.7 : Math.min(L * 1.05, 0.48);
    const dimRgb = hslToRgb(h, dimS, dimL);

    out.push({
      fill: rgbToHex(rgb.r, rgb.g, rgb.b),
      fillDim: rgbToHex(dimRgb.r, dimRgb.g, dimRgb.b),
      glow: `rgba(${rgb.r},${rgb.g},${rgb.b},0.82)`,
      shadowDim: `rgba(${dimRgb.r},${dimRgb.g},${dimRgb.b},0.5)`,
      hubLineMuted: `rgba(${rgb.r},${rgb.g},${rgb.b},0.13)`,
    });
  }
  return out;
}

/** Paper labels: handwriting face (Kalam is self-hosted and loaded by the paper theme CSS). */
const HAND_FONT = "Kalam, 'Segoe Print', 'Bradley Hand', 'Comic Sans MS', cursive";

/** Stable pseudo-random in [0, 1) for (seed, k), so pencil strokes keep their shape frame to frame. */
function hash01(seed: number, k: number): number {
  const x = Math.sin(seed * 127.1 + k * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/** Geometry of one colored-pencil pass around a circle (wobble, overshoot, lifted gaps). */
function pencilLoop(
  p: CanvasRenderingContext2D | Path2D,
  x: number,
  y: number,
  r: number,
  seed: number,
  pass: number,
  shapeR = r
): void {
  /* Segment count (and so where the pencil lifts) comes from the stable radius, so a breathing
     radius scales the stroke instead of re-cutting it every few frames. */
  const segs = Math.max(12, Math.round(shapeR * 1.4));
  const ps = seed * 7 + pass * 101;
  const start = hash01(ps, 0) * Math.PI * 2;
  const sweep = Math.PI * 2 * (pass === 0 ? 1.06 : 0.9);
  const ph1 = hash01(ps, 1) * 6.28;
  const ph2 = hash01(ps, 2) * 6.28;
  const rr0 = pass * 0.6;
  let drawing = false;
  for (let i = 0; i < segs; i++) {
    if (hash01(ps + 53, i) < 0.08) {
      drawing = false;
      continue;
    }
    for (let e = drawing ? 1 : 0; e <= 1; e++) {
      const a = start + ((i + e) / segs) * sweep;
      const rr = r * (1 + 0.035 * Math.sin(a * 2 + ph1) + 0.02 * Math.sin(a * 5 + ph2)) + rr0;
      const px = x + Math.cos(a) * rr;
      const py = y + Math.sin(a) * rr;
      if (e === 0) p.moveTo(px, py);
      else p.lineTo(px, py);
    }
    drawing = true;
  }
}

/**
 * Paper: colored-pencil outline. Two passes around the circle (one overshooting, one short),
 * a gentle low-frequency wobble, and a few gaps where the pencil lifted.
 */
function pencilCircle(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
  width: number,
  seed: number,
  passes = 2,
  /** Radius the stroke's shape is built for; `r` (e.g. breathing) only scales it */
  shapeR = r
): void {
  const base = c.globalAlpha;
  c.strokeStyle = color;
  c.lineCap = 'round';
  for (let pass = 0; pass < passes; pass++) {
    c.globalAlpha = base * (pass === 0 ? 1 : 0.5);
    c.lineWidth = width * (pass === 0 ? 1 : 0.65);
    c.beginPath();
    pencilLoop(c, x, y, r, seed, pass, shapeR);
    c.stroke();
  }
  c.globalAlpha = base;
  c.lineCap = 'butt';
}

/** Paper: crayon shading. Diagonal hatch strokes clipped to the circle, some skipped or short. */
function pencilFill(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
  seed: number,
  /** Radius the hatching is laid out for; `r` (e.g. breathing) only scales it */
  shapeR = r
): void {
  c.save();
  c.beginPath();
  c.arc(x, y, r * 0.96, 0, Math.PI * 2);
  c.clip();
  c.strokeStyle = color;
  c.lineWidth = Math.max(0.9, r * 0.1);
  c.lineCap = 'round';
  const ang = -0.85 + (hash01(seed, 0) - 0.5) * 0.3;
  const dx = Math.cos(ang);
  const dy = Math.sin(ang);
  const k0 = r / shapeR;
  const step = Math.max(2, shapeR / 4.5) * k0;
  const lines = Math.floor((2 * shapeR) / Math.max(2, shapeR / 4.5));
  c.beginPath();
  for (let k = 0; k <= lines; k++) {
    const d = -r + k * step;
    if (hash01(seed + 7, k) < 0.15) continue;
    const off = d + (hash01(seed + 13, k) - 0.5) * step * 0.5;
    const cx0 = x - dy * off;
    const cy0 = y + dx * off;
    const back = r * 1.1;
    const fwd = r * (0.8 + hash01(seed + 19, k) * 0.35);
    c.moveTo(cx0 - dx * back, cy0 - dy * back);
    c.lineTo(cx0 + dx * fwd, cy0 + dy * fwd);
  }
  c.stroke();
  c.restore();
}

/** Paper: freehand line. A slight bow, a fainter second pass, and occasional breaks. */
function pencilLine(
  c: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string,
  width: number,
  seed: number
): void {
  const len = Math.hypot(x2 - x1, y2 - y1);
  if (len < 1) return;
  const nx = -(y2 - y1) / len;
  const ny = (x2 - x1) / len;
  const segs = Math.max(3, Math.round(len / 12));
  const base = c.globalAlpha;
  c.strokeStyle = color;
  c.lineCap = 'round';
  for (let pass = 0; pass < 2; pass++) {
    const ps = seed * 11 + pass * 97;
    const bow = (hash01(ps, 0) - 0.5) * Math.min(6, len * 0.03);
    const off = pass * 0.8;
    const pt = (i: number) => {
      const t = i / segs;
      const w = bow * Math.sin(Math.PI * t) + (hash01(ps, i + 1) - 0.5) * 0.8 + off;
      return { x: x1 + (x2 - x1) * t + nx * w, y: y1 + (y2 - y1) * t + ny * w };
    };
    c.globalAlpha = base * (pass === 0 ? 1 : 0.45);
    c.lineWidth = width * (pass === 0 ? 1 : 0.6);
    c.beginPath();
    let drawing = false;
    for (let i = 0; i < segs; i++) {
      if (hash01(ps + 29, i) < 0.1) {
        drawing = false;
        continue;
      }
      if (!drawing) {
        const p0 = pt(i);
        c.moveTo(p0.x, p0.y);
        drawing = true;
      }
      const p1 = pt(i + 1);
      c.lineTo(p1.x, p1.y);
    }
    c.stroke();
  }
  c.globalAlpha = base;
  c.lineCap = 'butt';
}

/** Ember: fire-like flicker in [0, 1] (two incommensurate sines), stable per seed. */
function flicker(t: number, seed: number): number {
  return 0.5 + 0.3 * Math.sin(t * 5.3 + seed * 1.7) + 0.2 * Math.sin(t * 8.9 + seed * 3.1);
}

/** Ember hub sprites (painted once): wide heat halo, white-gold body, drifting hot spot. */
const emberHalo = () =>
  sprite('ember:halo', 256, (g, n) => {
    const h = n / 2;
    const grad = g.createRadialGradient(h, h, h * 0.125, h, h, h);
    grad.addColorStop(0, 'rgba(255, 140, 50, 1)');
    grad.addColorStop(0.4, 'rgba(255, 90, 10, 0.26)');
    grad.addColorStop(1, 'rgba(194, 65, 12, 0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, n, n);
  });
const emberBody = () =>
  sprite('ember:body', 128, (g, n) => {
    const h = n / 2;
    const grad = g.createRadialGradient(h, h, 0, h, h, h);
    grad.addColorStop(0, 'rgba(255, 244, 214, 1)');
    grad.addColorStop(0.3, 'rgba(255, 200, 110, 0.85)');
    grad.addColorStop(0.68, 'rgba(255, 120, 30, 0.6)');
    grad.addColorStop(1, 'rgba(194, 65, 12, 0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, n, n);
  });
const emberSpot = () =>
  sprite('ember:spot', 64, (g, n) => {
    const h = n / 2;
    const grad = g.createRadialGradient(h, h, 0, h, h, h);
    grad.addColorStop(0, 'rgba(255, 250, 230, 1)');
    grad.addColorStop(1, 'rgba(255, 200, 120, 0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, n, n);
  });

/**
 * Ember hub: a large version of the background sparks. Wide heat halo, white-gold core,
 * slowly drifting hot spots, and a few sparks lifting off and cooling as they rise.
 */
function drawEmberCore(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  t: number,
  still: boolean
): void {
  const heat = still ? 0.7 : flicker(t * 0.7, 99);
  c.save();
  c.globalCompositeOperation = 'lighter';
  stamp(c, emberHalo(), x, y, r * 6.4, 0.26 + 0.12 * heat);
  stamp(c, emberBody(), x, y, r * 2, 0.8 + 0.2 * heat);

  // Hot spots drifting inside the core
  for (let k = 0; k < 3; k++) {
    const a = t * (0.25 + k * 0.08) + k * 2.1;
    const hr = r * (0.3 + 0.08 * Math.sin(t * 1.7 + k));
    stamp(
      c,
      emberSpot(),
      x + Math.cos(a) * r * 0.32,
      y + Math.sin(a * 1.3) * r * 0.26,
      hr * 2,
      0.3 + 0.25 * (still ? 0.6 : flicker(t, k + 40))
    );
  }

  // Sparks lifting off, same look as the background ones
  if (!still) {
    const SPARKS = 6;
    for (let k = 0; k < SPARKS; k++) {
      const p = (t * 0.32 + k / SPARKS + hash01(k, 7) * 0.3) % 1;
      const sx = x + (hash01(k, 3) - 0.5) * r * 1.1 + Math.sin(t * 1.4 + k * 2.3) * r * 0.25 * p;
      const sy = y - r * 0.5 - p * r * 3.4;
      const sr = 0.7 + (1 - p) * 1.6;
      const [cr, cg, cb] = heatColor(p);
      const a = Math.sin(Math.PI * Math.min(1, p * 1.25)) * 0.9;
      stamp(c, glowSprite(`${cr | 0},${cg | 0},${cb | 0}`), sx, sy, sr * 6, a);
    }
  }
  c.restore();
}

/** Coal sprite radius inside its 96px canvas (room for the crust stroke). */
const COAL_SPRITE = 96;
const COAL_R = 45;

/** Ember: a glowing coal: hot core, palette-colored body, dark charred crust (sprites, per color). */
function drawCoal(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  fill: string,
  heat: number
): void {
  const body = sprite(`coal:${fill}`, COAL_SPRITE, (g, n) => {
    const h = n / 2;
    const grad = g.createRadialGradient(h - COAL_R * 0.2, h - COAL_R * 0.2, 0, h, h, COAL_R);
    grad.addColorStop(0, 'rgba(255, 243, 214, 0.55)');
    grad.addColorStop(0.35, fill);
    grad.addColorStop(0.8, withAlpha(fill, 0.55));
    grad.addColorStop(1, 'rgba(40, 16, 6, 0.95)');
    g.fillStyle = grad;
    g.beginPath();
    g.arc(h, h, COAL_R, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = 'rgba(28, 12, 5, 0.85)';
    g.lineWidth = COAL_R * 0.16;
    g.stroke();
  });
  const hot = sprite('coal:hot', COAL_SPRITE, (g, n) => {
    const h = n / 2;
    const grad = g.createRadialGradient(h - COAL_R * 0.2, h - COAL_R * 0.2, 0, h, h, COAL_R * 0.6);
    grad.addColorStop(0, 'rgba(255, 243, 214, 1)');
    grad.addColorStop(1, 'rgba(255, 243, 214, 0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, n, n);
  });
  const d = (r / COAL_R) * COAL_SPRITE;
  stamp(c, body, x, y, d);
  stamp(c, hot, x, y, d, 0.45 * heat);
}

/** Glow-only sprite for a text label (shadowBlur runs once here, not every frame). */
const textGlowCache = new Map<string, { cv: HTMLCanvasElement; w: number; h: number }>();
function textGlow(
  c: CanvasRenderingContext2D,
  text: string,
  font: string,
  px: number,
  color: string,
  blur: number,
  x: number,
  y: number,
  alpha: number,
  scale: number
): void {
  const key = `${text}|${font}|${color}|${blur}|${scale}`;
  let e = textGlowCache.get(key);
  if (!e) {
    const cv = document.createElement('canvas');
    const g = cv.getContext('2d');
    if (!g) return;
    g.font = font;
    const pad = blur * 2;
    const w = g.measureText(text).width + pad * 2;
    const h = px * 1.4 + pad * 2;
    cv.width = Math.ceil(w * scale);
    cv.height = Math.ceil(h * scale);
    g.scale(scale, scale);
    g.font = font;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    // Draw the text far off-canvas and offset only its shadow back in: the sprite holds just the glow.
    g.shadowColor = color;
    g.shadowBlur = blur * scale;
    g.shadowOffsetX = 10000 * scale;
    g.fillStyle = color;
    g.fillText(text, w / 2 - 10000, h / 2);
    e = { cv, w, h };
    textGlowCache.set(key, e);
  }
  const prev = c.globalAlpha;
  c.globalAlpha = prev * alpha;
  c.drawImage(e.cv, x - e.w / 2, y - e.h / 2, e.w, e.h);
  c.globalAlpha = prev;
}

/** Glow behind a node: replaces shadowBlur (`blur` ≈ the old shadowBlur value). */
function nodeGlow(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  blur: number,
  color: string
): void {
  if (blur <= 0) return;
  const rgb = parseCssColor(color);
  if (!rgb) return;
  stamp(c, glowSprite(`${rgb.r},${rgb.g},${rgb.b}`), x, y, (r + blur * 1.6) * 2, alphaOf(color));
}

function galaxyPos(
  s: Star,
  cx: number,
  cy: number,
  spin: number
): { x: number; y: number } {
  const a = s.baseAngle + spin;
  return {
    x: cx + Math.cos(a) * s.orbitRx,
    y: cy + Math.sin(a) * s.orbitRy,
  };
}

/** Satellite position around its parent's cached world position (parent.wx / parent.wy). */
function skillWorldPos(
  parent: Star,
  sat: SkillSat,
  cx: number,
  cy: number,
  animT: number
): { x: number; y: number } {
  const posP = { x: parent.wx, y: parent.wy };
  const dx = posP.x - cx;
  const dy = posP.y - cy;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const vx = -uy;
  const vy = ux;
  /** Moon-like orbit: angle advances at sat.moonOmega; radius is per-satellite */
  const angle = sat.phi + sat.moonPhase + animT * sat.moonOmega;
  const ox = Math.cos(angle) * ux + Math.sin(angle) * vx;
  const oy = Math.cos(angle) * uy + Math.sin(angle) * vy;
  return {
    x: posP.x + sat.orbitRadius * ox,
    y: posP.y + sat.orbitRadius * oy,
  };
}

function buildSkillSats(stars: Star[], rand: () => number): SkillSat[] {
  const out: SkillSat[] = [];
  stars.forEach((s, si) => {
    if (s.tier === 'archive') return;
    const tech = s.project.tech.slice(0, MAX_SKILLS);
    const n = tech.length;
    // Rotate the whole clock pattern per project so adjacent projects don't align
    const basePhase = si * 0.713 + 0.35;
    tech.forEach((label, k) => {
      const phi =
        n <= 1 ? basePhase : basePhase + (2 * Math.PI * k) / n;
      const orbitSpread = SKILL_ORBIT_MAX - SKILL_ORBIT_MIN;
      const orbitRadius = SKILL_ORBIT_MIN + rand() * orbitSpread;
      const moonPhase = rand() * Math.PI * 2;
      const radialT =
        orbitSpread > 0 ? (orbitRadius - SKILL_ORBIT_MIN) / orbitSpread : 0;
      // Closer to the project node → faster orbit; farther out → slower (inverse to radius).
      const moonOmega =
        (MOON_OMEGA_OUTER +
          (MOON_OMEGA_INNER - MOON_OMEGA_OUTER) * (1 - radialT)) *
        (0.94 + 0.12 * rand());
      out.push({
        parentIndex: si,
        label,
        phi,
        orbitRadius,
        moonPhase,
        moonOmega,
      });
    });
  });
  return out;
}

function makeBgDots(count: number, wCss: number, hCss: number, rand: () => number): BgDot[] {
  const out: BgDot[] = [];
  for (let i = 0; i < count; i++) {
    out.push({
      ang: rand() * Math.PI * 2,
      rx: wCss * (0.22 + rand() * 0.48),
      ry: hCss * (0.16 + rand() * 0.42),
      /** Smaller specks; extra dozens read as distant stars */
      r: 0.22 + rand() * 0.55,
      twinklePhase: rand() * Math.PI * 2,
      twinkleSpeed: 0.65 + rand() * 1.15,
    });
  }
  return out;
}

/** ~1–2.8px radius: between mini dust and ~4px skill satellites */
function makeMidOrbiters(
  count: number,
  wCss: number,
  hCss: number,
  rand: () => number
): MidOrbiter[] {
  const out: MidOrbiter[] = [];
  for (let i = 0; i < count; i++) {
    out.push({
      ang: rand() * Math.PI * 2,
      /* Inner–mid annulus so they read between distant dust and project ring */
      rx: wCss * (0.14 + rand() * 0.38),
      ry: hCss * (0.12 + rand() * 0.36),
      r: 1.0 + rand() * 1.8,
      twinklePhase: rand() * Math.PI * 2,
      twinkleSpeed: 0.5 + rand() * 0.95,
      spinRate: 0.72 + rand() * 0.55,
    });
  }
  return out;
}

type CanvasStyle = 'nebula' | 'matrix' | 'paper' | 'ember';

interface ThemeCache {
  style: CanvasStyle;
  accent: string;
  text: string;
  muted: string;
  link: string;
  bg: string;
  nodePalette: NodePaletteEntry[];
}

/**
 * Draws the animated project map into `canvas`. Returns a teardown function that stops the
 * loop and removes every listener/observer.
 */
export function initConstellation(
  canvas: HTMLCanvasElement,
  projects: ProjectForMap[],
  baseUrl: string,
  options: ConstellationOptions = {}
): () => void {
  const ctx = canvas.getContext('2d');
  if (!ctx || projects.length === 0) return () => {};
  const c = ctx;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const statusEl = document.getElementById('constellation-status');

  let stars: Star[] = [];
  let archiveHubState: ArchiveHubState | null = null;
  let archiveMoonCount = 0;
  /** Star indices in manifest (sortOrder) order, for keyboard navigation */
  let keyOrder: number[] = [];
  let skillSats: SkillSat[] = [];
  let bgDots: BgDot[] = [];
  let midOrbiters: MidOrbiter[] = [];
  /** Star under the mouse (-1 = none) */
  let pointerHoverIdx = -1;
  /** Star chosen by keyboard or a first touch tap (-1 = none) */
  let selectedIdx = -1;
  let hoveredArchiveHub = false;
  /** Mouse over the interactive center hub */
  let hoveredHub = false;
  let framesDrawn = 0;
  const hubHint = options.hubHint;
  const themeRoot = options.themeRoot ?? document.documentElement;
  /** Last mouse position (canvas CSS px) while the mouse is over the canvas; re-picked every frame */
  let pointer: { x: number; y: number } | null = null;
  let lastPointerType = 'mouse';
  let keyboardFocus = false;
  let skillFade = 0;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  let spin = 0;
  /** Wall-clock-ish phase for twinkle / breathe (skipped when reduced motion) */
  let animT = 0;
  /** Time-based animation: last rAF timestamp (ms) for stable spin under tab throttle */
  let lastFrameTime = performance.now();
  let wCss = 0;
  let hCss = 400;
  let galaxyCx = 0;
  let galaxyCy = 0;
  const hub = { x: 0, y: 0 };
  let theme: ThemeCache;

  /** Rebuild layout for the current width. Seeded, so the same width gives the same sky. */
  function syncSize(): void {
    const wrap = canvas.parentElement;
    const w = wrap?.clientWidth ?? 800;
    dpr = renderDpr();
    wCss = w;
    /* ~20% shorter than prior full-width map */
    hCss = Math.max(448, Math.round(w * 0.768));
    canvas.style.width = `${wCss}px`;
    canvas.style.height = `${hCss}px`;
    canvas.width = Math.floor(wCss * dpr);
    canvas.height = Math.floor(hCss * dpr);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);

    galaxyCx = wCss * 0.5;
    galaxyCy = hCss * 0.48;
    hub.x = galaxyCx;
    hub.y = galaxyCy;

    const rand = mulberry32(LAYOUT_SEED);
    const built = buildStars(projects, wCss, hCss);
    stars = built.stars;
    archiveHubState = built.archiveHub;
    archiveMoonCount = stars.filter((s) => s.tier === 'archive').length;
    keyOrder = stars
      .map((s, i) => ({ i, order: projects.indexOf(s.project) }))
      .sort((x, y) => x.order - y.order)
      .map((x) => x.i);
    if (hubHint) keyOrder.unshift(HUB_SEL);
    skillSats = buildSkillSats(stars, rand);
    /* 100+ more mini-stars than prior pass; still tiny specks */
    const bgCount = reducedMotion ? 180 : 280;
    bgDots = makeBgDots(bgCount, wCss, hCss, rand);
    const midCount = reducedMotion ? 85 : 115;
    midOrbiters = makeMidOrbiters(midCount, wCss, hCss, rand);
    updateStarPositions();
  }

  /** Read theme colors once per theme change instead of every frame. */
  function refreshTheme(): void {
    const cs = getComputedStyle(themeRoot);
    const accent = cs.getPropertyValue('--color-accent').trim() || '#38bdf8';
    const attr = themeRoot.getAttribute('data-theme');
    const style: CanvasStyle =
      attr === 'matrix' || attr === 'paper' || attr === 'ember' ? attr : 'nebula';
    const link = cs.getPropertyValue('--color-link').trim() || accent;
    const bg = cs.getPropertyValue('--color-bg').trim() || '#070b14';
    const mode: PaletteMode = style === 'paper' ? 'ink' : style === 'ember' ? 'warm' : 'spread';
    theme = {
      style,
      accent,
      text: cs.getPropertyValue('--color-text').trim() || '#e8f4fc',
      muted: cs.getPropertyValue('--color-text-muted').trim() || '#94a3b8',
      link,
      bg,
      nodePalette: paletteForProjectNodes(stars.length, accent, link, bg, mode),
    };
  }

  function updateStarPositions(): void {
    for (const s of stars) {
      const pos = starWorldPos(s, galaxyCx, galaxyCy, spin, animT, archiveHubState);
      s.wx = pos.x;
      s.wy = pos.y;
    }
  }

  /** Nearest star within its hit radius of (x, y) in canvas CSS px, using this frame's positions. */
  function pickStar(x: number, y: number): number {
    let best = -1;
    let bestD = Infinity;
    stars.forEach((s, i) => {
      const d = Math.hypot(x - s.wx, y - s.wy);
      if (d <= s.r + 22 && d < bestD) {
        bestD = d;
        best = i;
      }
    });
    return best;
  }

  function pickArchiveHub(x: number, y: number): boolean {
    if (!archiveHubState) return false;
    const ahPos = archiveHubPos(archiveHubState, galaxyCx, galaxyCy, spin);
    const dx = x - ahPos.x;
    const dy = y - ahPos.y;
    return dx * dx + dy * dy <= ARCHIVE_HUB_HIT_R * ARCHIVE_HUB_HIT_R;
  }

  function pickHub(x: number, y: number): boolean {
    return !!hubHint && Math.hypot(x - hub.x, y - hub.y) <= HUB_HIT_R;
  }

  /** Re-evaluate mouse hover against current positions (nodes drift under a still cursor). */
  function updatePointerHover(): void {
    const prevHub = hoveredArchiveHub;
    const prevIdx = pointerHoverIdx;
    const prevCenter = hoveredHub;
    if (pointer) {
      pointerHoverIdx = pickStar(pointer.x, pointer.y);
      hoveredHub = pointerHoverIdx < 0 && pickHub(pointer.x, pointer.y);
      hoveredArchiveHub = pointerHoverIdx < 0 && !hoveredHub && pickArchiveHub(pointer.x, pointer.y);
    } else {
      pointerHoverIdx = -1;
      hoveredHub = false;
      hoveredArchiveHub = false;
    }
    if (prevIdx !== pointerHoverIdx || prevHub !== hoveredArchiveHub || prevCenter !== hoveredHub) {
      canvas.style.cursor =
        pointerHoverIdx >= 0 || hoveredHub ? 'pointer' : hoveredArchiveHub ? 'help' : 'crosshair';
    }
  }

  function drawFrame(time?: number): void {
    framesDrawn++;
    const now = time ?? performance.now();
    const w = canvas.width / dpr;
    const h = canvas.height / dpr;
    const { accent, text, muted, nodePalette } = theme;
    const isPaper = theme.style === 'paper';
    const isMatrix = theme.style === 'matrix';
    const isEmber = theme.style === 'ember';
    const monoFont = "ui-monospace, 'Cascadia Code', 'Fira Code', monospace";
    const uiFont = isPaper ? HAND_FONT : 'system-ui, sans-serif';
    /* Assigning c.font re-parses the font string; skip it when unchanged (Matrix sets one per glyph). */
    let curFont = '';
    const setFont = (f: string) => {
      if (f !== curFont) {
        c.font = f;
        curFont = f;
      }
    };

    c.clearRect(0, 0, w, h);

    let dt = 0;
    if (!reducedMotion) {
      /** Cap dt so a long stall doesn’t apply many seconds of spin in one frame (streaks).
       *  Low-FPS / throttled rAF (mobile) can legitimately see dt ≈ 1s — allow up to 1s per frame. */
      dt = Math.min(Math.max((now - lastFrameTime) / 1000, 0), 1);
      spin += SPIN_PER_SEC * dt;
      animT += ANIM_PER_SEC * dt;
    }
    lastFrameTime = now;
    updateStarPositions();
    updatePointerHover();

    const hoveredIndex = pointerHoverIdx >= 0 ? pointerHoverIdx : selectedIdx;
    const hovered: Star | null = hoveredIndex >= 0 ? stars[hoveredIndex] : null;

    /* Exponential ease toward the target; k = 9/s matches the old 0.14-per-frame at 60 Hz. */
    const targetFade = hovered ? 1 : 0;
    skillFade = reducedMotion ? targetFade : skillFade + (targetFade - skillFade) * (1 - Math.exp(-9 * dt));
    if (Math.abs(targetFade - skillFade) < 0.004) {
      skillFade = targetFade;
    }

    const archiveHubHovered = hovered?.tier === 'archive';
    const archiveSpot = archiveLabelSpotlight(animT, archiveMoonCount);
    const archiveSpotIdx = archiveSpot.idx;
    const archiveSpotFade = archiveSpot.alpha;

    // Background mini-stars (non-interactive): brighter + subtle twinkle.
    // Batched: dots are grouped into TWINKLE_BUCKETS alpha levels, one fill per level.
    const bgBaseAlpha = reducedMotion ? 0.32 : 0.48;
    const dotPaths = Array.from({ length: TWINKLE_BUCKETS }, () => new Path2D());
    for (const d of bgDots) {
      const a = d.ang + spin * (0.85 + (d.r % 1) * 0.3);
      const bx = galaxyCx + Math.cos(a) * d.rx;
      const by = galaxyCy + Math.sin(a) * d.ry;
      const tw01 = reducedMotion ? 1 : 0.5 + 0.5 * Math.sin(animT * d.twinkleSpeed + d.twinklePhase);
      const rr = d.r * (reducedMotion ? 1 : 0.92 + 0.08 * (0.62 + 0.38 * tw01));
      const path = dotPaths[Math.min(TWINKLE_BUCKETS - 1, Math.floor(tw01 * TWINKLE_BUCKETS))];
      path.moveTo(bx + rr, by);
      path.arc(bx, by, rr, 0, Math.PI * 2);
    }
    c.fillStyle = isPaper ? muted : isEmber ? '#f0b48c' : muted;
    dotPaths.forEach((path, b) => {
      const tw01 = reducedMotion ? 1 : (b + 0.5) / TWINKLE_BUCKETS;
      const twinkle = 0.62 + 0.38 * tw01;
      /* Paper: graphite specks; others: faint stars */
      c.globalAlpha = isPaper
        ? (0.42 + 0.18 * twinkle) * (reducedMotion ? 0.9 : 1)
        : bgBaseAlpha * twinkle;
      c.fill(path);
    });
    c.globalAlpha = 1;

    // Mid-orbit stars (larger than mini dust, smaller than skill satellites)
    const midBaseAlpha = reducedMotion ? 0.44 : 0.58;
    const midPaperMul = isPaper ? 0.95 : 1;
    const midPaths = isMatrix ? [] : Array.from({ length: TWINKLE_BUCKETS }, () => new Path2D());
    if (isMatrix) {
      c.fillStyle = muted;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
    }
    midOrbiters.forEach((d, midIdx) => {
      const a = d.ang + spin * d.spinRate;
      const bx = galaxyCx + Math.cos(a) * d.rx;
      const by = galaxyCy + Math.sin(a) * d.ry;
      const tw01 = reducedMotion ? 1 : 0.5 + 0.5 * Math.sin(animT * d.twinkleSpeed + d.twinklePhase);
      const twinkle = reducedMotion ? 1 : 0.68 + 0.32 * tw01;
      const rr = d.r * (reducedMotion ? 1 : 0.94 + 0.06 * twinkle);
      if (!isMatrix) {
        const path = midPaths[Math.min(TWINKLE_BUCKETS - 1, Math.floor(tw01 * TWINKLE_BUCKETS))];
        if (isPaper) {
          /* Little hollow pencil loops */
          pencilLoop(path, bx, by, rr + 0.4, 500 + midIdx, 0);
        } else {
          path.moveTo(bx + rr, by);
          path.arc(bx, by, rr, 0, Math.PI * 2);
        }
        return;
      }
      c.globalAlpha = midBaseAlpha * twinkle * midPaperMul;
      if (isMatrix) {
        const ch = MATRIX_MID_CHARS[midIdx % MATRIX_MID_CHARS.length];
        const fs =
          Math.max(6, Math.min(13, rr * 2.4)) * MATRIX_MID_GLYPH_SCALE;
        setFont(`${Math.round(fs)}px ${monoFont}`);
        c.fillText(ch, bx, by);
      }
    });
    midPaths.forEach((path, b) => {
      const twinkle = reducedMotion ? 1 : 0.68 + 0.32 * ((b + 0.5) / TWINKLE_BUCKETS);
      if (isPaper) {
        c.globalAlpha = 1;
        c.strokeStyle = withAlpha(muted, 0.5 * twinkle);
        c.lineWidth = 1;
        c.lineCap = 'round';
        c.stroke(path);
        c.lineCap = 'butt';
      } else {
        /* Ember: drifting cinders; others: mid-size stars */
        c.globalAlpha = midBaseAlpha * twinkle * midPaperMul;
        c.fillStyle = isEmber ? '#e07a3f' : muted;
        c.fill(path);
      }
    });
    c.globalAlpha = 1;

    // Hub aura — radial glow + rings (drawn behind core disk); softer “pencil” on paper
    const accentRgb = parseCssColor(accent);
    const auraMul = isPaper ? 0.78 : isMatrix ? 0.4 : isEmber ? 1.25 : 1;
    if (accentRgb) {
      const pulse = reducedMotion ? 0 : 7 * Math.sin(animT * 0.72);
      const breathe = reducedMotion ? 1 : 1 + 0.035 * Math.sin(animT * 0.48);
      const rOuter = (54 + pulse) * breathe;
      const rInner = 22 + pulse * 0.25;
      const grad = c.createRadialGradient(
        hub.x,
        hub.y,
        rInner * 0.4,
        hub.x,
        hub.y,
        rOuter
      );
      const { r: ar, g: ag, b: ab } = accentRgb;
      const ga = (x: number) => x * auraMul;
      grad.addColorStop(0, `rgba(${ar},${ag},${ab},0)`);
      grad.addColorStop(0.22, `rgba(${ar},${ag},${ab},${ga(0.14)})`);
      grad.addColorStop(0.5, `rgba(${ar},${ag},${ab},${ga(0.07)})`);
      grad.addColorStop(1, `rgba(${ar},${ag},${ab},0)`);
      if (!isPaper) {
        c.fillStyle = grad;
        c.beginPath();
        c.arc(hub.x, hub.y, rOuter, 0, Math.PI * 2);
        c.fill();
      }

      const ringCount = isEmber ? 0 : reducedMotion ? 2 : isPaper ? 3 : 4;
      for (let ring = 0; ring < ringCount; ring++) {
        const baseR = 30 + ring * 9 + (reducedMotion ? 0 : Math.sin(animT * 0.65 + ring * 1.1) * 2.5);
        const alpha = reducedMotion
          ? (0.065 + ring * 0.015) * auraMul
          : (0.07 + 0.06 * Math.sin(animT * 0.88 + ring * 0.9)) * auraMul;
        if (isPaper) {
          pencilCircle(c, hub.x, hub.y, baseR, `rgba(${ar},${ag},${ab},${alpha * 2.2})`, 1.2, 900 + ring, 1, 30 + ring * 9);
          continue;
        }
        c.strokeStyle = `rgba(${ar},${ag},${ab},${alpha})`;
        c.lineWidth = reducedMotion ? 1 : 1.2 + (ring % 2) * 0.35;
        c.beginPath();
        c.arc(hub.x, hub.y, baseR, 0, Math.PI * 2);
        c.stroke();
      }

      if (!reducedMotion && !isPaper && !isMatrix && !isEmber) {
        const rot = animT * 0.38;
        for (let s = 0; s < 3; s++) {
          const arcR = 36 + s * 10;
          const sweep = Math.PI * 1.15;
          const a0 = rot + s * 1.05;
          const arcAlpha = 0.09 + 0.06 * Math.sin(animT * 1.1 + s * 0.7);
          c.strokeStyle = `rgba(${ar},${ag},${ab},${arcAlpha})`;
          c.lineWidth = 2;
          c.lineCap = 'round';
          c.beginPath();
          c.arc(hub.x, hub.y, arcR, a0, a0 + sweep);
          c.stroke();
        }
        c.lineCap = 'butt';
      }
    }

    // Hub — galaxy center; paper = ink; matrix = [JB.py] label (no circle)
    const hubPulse = reducedMotion ? 1 : 0.92 + 0.08 * Math.sin(animT * 0.7);
    const hubR = HUB_R * hubPulse;
    const hubHi = hoveredHub || selectedIdx === HUB_SEL;
    if (isMatrix) {
      const hubFs = Math.max(20, Math.min(34, 22 * hubPulse));
      c.fillStyle = accent;
      setFont(`${hubFs}px ${monoFont}`);
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.globalAlpha = 1;
      if (!reducedMotion) {
        textGlow(c, '[JB.py]', `22px ${monoFont}`, 22, accent, 12, hub.x, hub.y, 0.75 + 0.25 * Math.sin(animT * 0.65), dpr);
      }
      c.fillText('[JB.py]', hub.x, hub.y);
    } else if (isPaper) {
      c.globalAlpha = 1;
      pencilFill(c, hub.x, hub.y, hubR, withAlpha(accent, 0.4), 700, HUB_R);
      pencilCircle(c, hub.x, hub.y, hubR, withAlpha(muted, 0.85), 2.2, 701, 2, HUB_R);
      pencilCircle(c, hub.x, hub.y, hubR - 3, withAlpha(accent, 0.75), 1.6, 702, 2, HUB_R - 3);
    } else if (isEmber) {
      /* A big glowing ember, kin to the sparks drifting up the page */
      c.globalAlpha = 1;
      drawEmberCore(c, hub.x, hub.y, hubR * 1.25, animT, reducedMotion);
    } else {
      c.fillStyle = `${accent}38`;
      c.beginPath();
      c.arc(hub.x, hub.y, hubR, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = accent;
      c.lineWidth = 2;
      c.globalAlpha = reducedMotion ? 0.92 : 0.82 + 0.12 * Math.sin(animT * 0.55 + 0.3);
      c.stroke();
    }
    c.globalAlpha = 1;

    if (!isMatrix) {
      c.fillStyle = isPaper ? withAlpha(muted, 0.92) : muted;
      setFont(`14px ${uiFont}`);
      c.textAlign = 'center';
      c.textBaseline = 'alphabetic';
      if (!reducedMotion && !isPaper) {
        textGlow(c, 'Jeremy B.', `14px ${uiFont}`, 14, accent, 9, hub.x, hub.y + 27, 0.55 + 0.45 * Math.sin(animT * 0.65), dpr);
      }
      c.fillText('Jeremy B.', hub.x, hub.y + 32);
    }

    if (hubHi && hubHint) {
      c.globalAlpha = 1;
      c.fillStyle = withAlpha(muted, isPaper ? 0.88 : 0.82);
      setFont(isMatrix ? `11px ${monoFont}` : `11px ${uiFont}`);
      c.textAlign = 'center';
      c.textBaseline = 'alphabetic';
      c.fillText(hubHint, hub.x, hub.y + (isMatrix ? 30 : 48));
      if (keyboardFocus && selectedIdx === HUB_SEL) {
        c.strokeStyle = accent;
        c.lineWidth = 2;
        c.setLineDash([4, 3]);
        c.beginPath();
        c.arc(hub.x, hub.y, HUB_R + 9, 0, Math.PI * 2);
        c.stroke();
        c.setLineDash([]);
      }
    }

    // Archives sub-hub: orbit ring + label (moons orbit this point, not Jeremy B.)
    if (archiveHubState && archiveMoonCount > 0) {
      const ahPos = archiveHubPos(archiveHubState, galaxyCx, galaxyCy, spin);
      const ringR = archiveHubState.ringRadius;
      const hubNodeR = 8;
      const hubHi = hoveredArchiveHub;

      if (isMatrix) {
        c.strokeStyle = withAlpha(hubHi ? accent : muted, hubHi ? 0.55 : 0.32);
        c.lineWidth = hubHi ? 1.35 : 1;
        c.globalAlpha = 1;
        c.beginPath();
        c.arc(ahPos.x, ahPos.y, ringR, 0, Math.PI * 2);
        c.stroke();

        const hubFs = 13;
        c.fillStyle = hubHi ? accent : withAlpha(accent, 0.72);
        setFont(`${hubFs}px ${monoFont}`);
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        if (!reducedMotion && hubHi) {
          c.shadowColor = accent;
          c.shadowBlur = 8;
        }
        c.fillText('[ARC]', ahPos.x, ahPos.y);
        c.shadowBlur = 0;

        c.fillStyle = withAlpha(text, hubHi ? 0.92 : 0.68);
        setFont(`12px ${monoFont}`);
        c.textBaseline = 'alphabetic';
        c.fillText('Archives', ahPos.x, ahPos.y + hubFs * 0.45 + 12);
      } else if (isPaper) {
        c.globalAlpha = 1;
        pencilCircle(c, ahPos.x, ahPos.y, ringR, withAlpha(muted, hubHi ? 0.6 : 0.45), 1.4, 800);
        pencilFill(c, ahPos.x, ahPos.y, hubNodeR, withAlpha(muted, hubHi ? 0.55 : 0.4), 801);
        pencilCircle(c, ahPos.x, ahPos.y, hubNodeR, withAlpha(muted, hubHi ? 0.9 : 0.75), 1.8, 802);
        c.fillStyle = withAlpha(text, 0.9);
        setFont(`14px ${uiFont}`);
        c.textAlign = 'center';
        c.textBaseline = 'alphabetic';
        c.fillText('Archives', ahPos.x, ahPos.y + hubNodeR + 15);
      } else {
        c.strokeStyle = withAlpha(muted, hubHi ? 0.38 : 0.28);
        c.lineWidth = 1.15;
        c.globalAlpha = 1;
        c.beginPath();
        c.arc(ahPos.x, ahPos.y, ringR, 0, Math.PI * 2);
        c.stroke();

        c.fillStyle = withAlpha(accent, hubHi ? 0.32 : 0.22);
        c.beginPath();
        c.arc(ahPos.x, ahPos.y, hubNodeR, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = withAlpha(accent, hubHi ? 0.72 : 0.55);
        c.lineWidth = 1.25;
        c.stroke();

        c.fillStyle = withAlpha(text, hubHi ? 0.92 : 0.78);
        setFont(`12px ${uiFont}`);
        c.textAlign = 'center';
        c.textBaseline = 'alphabetic';
        c.fillText('Archives', ahPos.x, ahPos.y + hubNodeR + 14);
      }

      if (hubHi) {
        c.fillStyle = isPaper ? withAlpha(muted, 0.88) : withAlpha(muted, 0.82);
        setFont(isMatrix ? `11px ${monoFont}` : `11px ${uiFont}`);
        c.textAlign = 'center';
        c.textBaseline = 'alphabetic';
        c.globalAlpha = 1;
        c.fillText(ARCHIVE_HUB_HINT, ahPos.x, ahPos.y + hubNodeR + (isMatrix ? 30 : 28));
      }
    }

    // Hub → featured/outer lines; single line to Archives sub-hub
    c.lineWidth = isPaper ? 1.4 : 1;
    stars.forEach((s, si) => {
      if (s.orbitsArchiveHub) return;
      const pos = { x: s.wx, y: s.wy };
      const isHi = hovered === s;
      const np = nodePalette[si];
      if (isPaper) {
        c.globalAlpha = 1;
        pencilLine(c, hub.x, hub.y, pos.x, pos.y, isHi ? withAlpha(np.fill, 0.9) : withAlpha(muted, 0.4), isHi ? 1.8 : 1.3, 100 + si);
        return;
      }
      if (isEmber) {
        c.globalAlpha = 1;
        /* Fuse starts at the coal's rim so it doesn't cross the hub face */
        const len = Math.hypot(pos.x - hub.x, pos.y - hub.y) || 1;
        const ox = hub.x + ((pos.x - hub.x) / len) * (hubR + 2);
        const oy = hub.y + ((pos.y - hub.y) / len) * (hubR + 2);
        c.strokeStyle = isHi ? 'rgba(255, 170, 90, 0.9)' : 'rgba(150, 52, 14, 0.5)';
        c.lineWidth = isHi ? 1.6 : 1.1;
        c.beginPath();
        c.moveTo(ox, oy);
        c.lineTo(pos.x, pos.y);
        c.stroke();
        if (!reducedMotion) {
          /* An ember drifting out along the fuse: same look as the background sparks, cooling
             from gold to red and fading out as it reaches the node */
          const ft = (animT * 0.11 + si * 0.37) % 1;
          const sway = Math.sin(animT * 1.3 + si * 2.1) * 2.5;
          const nx = -(pos.y - oy) / len;
          const ny = (pos.x - ox) / len;
          const sx = ox + (pos.x - ox) * ft + nx * sway;
          const sy = oy + (pos.y - oy) * ft + ny * sway;
          const [er, eg, eb] = heatColor(ft);
          const fade = Math.sin(Math.PI * ft) * (0.72 + 0.28 * flicker(animT, si + 70));
          const size = 0.9 + (1 - ft) * 1.1;
          stamp(c, glowSprite(`${er | 0},${eg | 0},${eb | 0}`), sx, sy, size * 6.4, fade);
        }
        c.lineWidth = 1;
        return;
      }
      c.strokeStyle = isHi ? 'rgba(255, 255, 255, 0.88)' : np.hubLineMuted;
      c.globalAlpha = isHi ? 0.95 : 1;
      c.beginPath();
      c.moveTo(hub.x, hub.y);
      c.lineTo(pos.x, pos.y);
      c.stroke();
    });

    if (archiveHubState && archiveMoonCount > 0) {
      const ahPos = archiveHubPos(archiveHubState, galaxyCx, galaxyCy, spin);
      const isArchiveSystemHi = archiveHubHovered;
      c.strokeStyle = isPaper
        ? withAlpha(muted, isArchiveSystemHi ? 0.88 : 0.62)
        : isEmber
          ? isArchiveSystemHi
            ? 'rgba(255, 170, 90, 0.85)'
            : 'rgba(150, 52, 14, 0.5)'
          : isArchiveSystemHi
            ? 'rgba(255, 255, 255, 0.72)'
            : withAlpha(muted, 0.35);
      c.globalAlpha = 1;
      if (isPaper) {
        pencilLine(c, hub.x, hub.y, ahPos.x, ahPos.y, c.strokeStyle as string, 1.3, 199);
      } else {
        c.beginPath();
        c.moveTo(hub.x, hub.y);
        c.lineTo(ahPos.x, ahPos.y);
        c.stroke();
      }

      stars.forEach((s, si) => {
        if (s.tier !== 'archive') return;
        const pos = { x: s.wx, y: s.wy };
        const isHi = hovered === s;
        const np = nodePalette[si];
        c.strokeStyle = isPaper
          ? withAlpha(isHi ? np.fill : muted, isHi ? 0.9 : 0.5)
          : isHi
            ? np.fill
            : np.hubLineMuted;
        c.globalAlpha = isHi ? 0.85 : 0.55;
        if (isPaper) {
          pencilLine(c, ahPos.x, ahPos.y, pos.x, pos.y, c.strokeStyle as string, isHi ? 1.6 : 1.1, 200 + si);
          return;
        }
        c.lineWidth = isHi ? 1.1 : 0.85;
        c.beginPath();
        c.moveTo(ahPos.x, ahPos.y);
        c.lineTo(pos.x, pos.y);
        c.stroke();
      });
    }
    c.globalAlpha = 1;

    // Branch lines + skill nodes (inherit parent color)
    skillSats.forEach((sat, satIdx) => {
      const parent = stars[sat.parentIndex];
      if (!parent || parent.tier === 'archive') return;
      const posP = { x: parent.wx, y: parent.wy };
      const posS = skillWorldPos(parent, sat, galaxyCx, galaxyCy, animT);
      const isParentHi = hoveredIndex === sat.parentIndex;
      const pCol = nodePalette[sat.parentIndex];
      if (isPaper) {
        c.globalAlpha = 1;
        pencilLine(c, posP.x, posP.y, posS.x, posS.y, withAlpha(isParentHi ? pCol.fill : muted, isParentHi ? 0.75 : 0.35), isParentHi ? 1.5 : 1.1, 300 + satIdx);
      } else {
        c.strokeStyle = isParentHi ? pCol.fill : pCol.hubLineMuted;
        c.globalAlpha = isParentHi ? 0.62 : 1;
        c.lineWidth = isParentHi ? 1.35 : 1;
        c.beginPath();
        c.moveTo(posP.x, posP.y);
        c.lineTo(posS.x, posS.y);
        c.stroke();
      }
      c.globalAlpha = 1;

      const satTw =
        !isParentHi && !reducedMotion
          ? 0.88 +
            0.12 * Math.sin(animT * 1.1 + sat.parentIndex * 0.9 + sat.phi + sat.moonPhase)
          : 1;
      const sr =
        (isParentHi ? SAT_R_HI : SAT_R_LO) *
        (isParentHi && !reducedMotion ? 1 + 0.04 * Math.sin(animT * 0.9) : satTw);

      const matrixSatGlyphFs = isMatrix
        ? Math.max(7, Math.min(16, sr * 2)) * MATRIX_NODE_SAT_GLYPH_SCALE
        : 0;

      if (isMatrix) {
        const ch = MATRIX_SAT_CHARS[satIdx % MATRIX_SAT_CHARS.length];
        const fs = matrixSatGlyphFs;
        c.fillStyle = isParentHi ? pCol.fill : pCol.fillDim;
        c.globalAlpha = isParentHi ? 0.95 : 0.55 * satTw;
        setFont(`${Math.round(fs)}px ${monoFont}`);
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(ch, posS.x, posS.y);
      } else if (isPaper) {
        /* Moons: crayon-shaded, pencil-outlined */
        const col = isParentHi ? pCol.fill : pCol.fillDim;
        c.globalAlpha = 1;
        const satShapeR = (isParentHi ? SAT_R_HI : SAT_R_LO) + 0.5;
        pencilFill(c, posS.x, posS.y, sr + 0.5, withAlpha(col, isParentHi ? 0.7 : 0.5), 400 + satIdx, satShapeR);
        pencilCircle(c, posS.x, posS.y, sr + 0.5, withAlpha(col, isParentHi ? 0.95 : 0.8), 1.5, 400 + satIdx, 2, satShapeR);
      } else if (isEmber) {
        /* Sparks: hot core inside a soft palette-colored glow */
        const heat = reducedMotion ? 0.7 : flicker(animT, satIdx);
        c.globalAlpha = isParentHi ? 0.95 : 0.45 + 0.25 * heat;
        c.fillStyle = withAlpha(pCol.fill, 0.35);
        c.beginPath();
        c.arc(posS.x, posS.y, sr * 1.7, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = isParentHi ? '#fff1d6' : pCol.fill;
        c.beginPath();
        c.arc(posS.x, posS.y, sr * 0.7, 0, Math.PI * 2);
        c.fill();
      } else {
        c.fillStyle = isParentHi ? pCol.fill : pCol.fillDim;
        c.globalAlpha = isParentHi ? 0.92 : 0.38 * satTw;
        c.beginPath();
        c.arc(posS.x, posS.y, sr, 0, Math.PI * 2);
        c.fill();
      }
      c.globalAlpha = 1;

      if (isParentHi && skillFade > 0.05) {
        const short =
          sat.label.length > 18 ? `${sat.label.slice(0, 16)}…` : sat.label;
        c.globalAlpha = skillFade;
        c.fillStyle = text;
        const labelLift = isMatrix ? matrixSatGlyphFs * 0.52 + 10 : 8;
        setFont(isMatrix ? `13px ${monoFont}` : `14px ${uiFont}`);
        c.textAlign = 'center';
        c.textBaseline = 'alphabetic';
        c.fillText(short, posS.x, posS.y - sr - labelLift);
        c.globalAlpha = 1;
      }
    });

    // Project nodes + titles (per-theme palette + soft breathe)
    stars.forEach((s, si) => {
      const pos = { x: s.wx, y: s.wy };
      const isHi = hovered === s;
      const np = nodePalette[si];
      const breathe = reducedMotion
        ? 1
        : 1 + 0.045 * Math.sin(animT * 0.65 + (s.baseAngle || 0) * 1.4 + si * 0.2);
      const baseR = isHi ? s.r + 3 : s.r * 0.75;
      const radius = baseR * (isHi ? 1 + (reducedMotion ? 0 : 0.03 * Math.sin(animT * 0.85)) : breathe);

      const matrixNodeGlyphFs = isMatrix
        ? Math.max(13, Math.min(26, radius * 1.2)) * MATRIX_NODE_SAT_GLYPH_SCALE
        : 0;

      if (isMatrix) {
        const ch = MATRIX_NODE_CHARS[si % MATRIX_NODE_CHARS.length];
        const fs = matrixNodeGlyphFs;
        c.fillStyle = isHi ? np.fill : np.fillDim;
        c.globalAlpha = isHi ? 1 : 0.62;
        setFont(`${Math.round(fs)}px ${monoFont}`);
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(ch, pos.x, pos.y);
        c.globalAlpha = 1;
      } else if (isPaper) {
        /* Planets: crayon shading inside a double-pass colored-pencil outline */
        c.globalAlpha = 1;
        pencilFill(c, pos.x, pos.y, radius, withAlpha(np.fill, isHi ? 0.6 : 0.42), 600 + si, baseR);
        pencilCircle(c, pos.x, pos.y, radius, withAlpha(np.fill, isHi ? 0.95 : 0.85), isHi ? 2.6 : 2.2, 600 + si, 2, baseR);
      } else if (isEmber) {
        const heat = isHi ? 1 : reducedMotion ? 0.6 : flicker(animT * 0.8, si + 10);
        const tierDim = s.tier === 'archive' ? 0.55 : s.tier === 'outer' ? 0.7 : 0.82;
        c.globalAlpha = isHi ? 1 : tierDim;
        nodeGlow(c, pos.x, pos.y, radius, isHi ? 26 : reducedMotion ? 0 : 6 + 8 * heat, isHi ? 'rgba(255, 140, 40, 0.9)' : np.shadowDim);
        drawCoal(c, pos.x, pos.y, radius, isHi ? np.fill : np.fillDim, heat);
      } else {
        const tierDim =
          s.tier === 'archive' ? 0.32 : s.tier === 'outer' ? 0.38 : 0.46;
        c.globalAlpha = isHi ? 1 : tierDim;
        nodeGlow(c, pos.x, pos.y, radius, isHi ? 22 : reducedMotion ? 0 : s.tier === 'archive' ? 4 : 10, isHi ? np.glow : np.shadowDim);
        c.fillStyle = isHi ? np.fill : np.fillDim;
        c.beginPath();
        c.arc(pos.x, pos.y, radius, 0, Math.PI * 2);
        c.fill();
      }

      if (keyboardFocus && si === selectedIdx) {
        c.globalAlpha = 1;
        c.strokeStyle = accent;
        c.lineWidth = 2;
        c.setLineDash([4, 3]);
        c.beginPath();
        c.arc(pos.x, pos.y, (isMatrix ? matrixNodeGlyphFs * 0.6 : radius) + 7, 0, Math.PI * 2);
        c.stroke();
        c.setLineDash([]);
      }

      const label = mapLabel(s.project);
      const shortLabel = label.length > 26 ? `${label.slice(0, 24)}…` : label;
      const isArchiveMoon = s.tier === 'archive';
      const archiveMoonIdx = isArchiveMoon ? (s.archiveIndex ?? -1) : -1;
      const showArchiveSpotlight =
        isArchiveMoon &&
        !archiveHubHovered &&
        archiveMoonIdx === archiveSpotIdx &&
        archiveSpotFade > 0.04;
      // The case study embeds the map in a narrower reading column.
      const compact = !!options.themeRoot && w < 480;
      const showLabel = compact ? isHi || s.tier === 'featured' : !isArchiveMoon || isHi || showArchiveSpotlight;

      if (showLabel) {
        const idleLabelAlpha =
          options.themeRoot ? 0.66 : s.tier === 'outer' || s.tier === 'archive' ? 0.18 : 0.22;
        const labelAlpha = isHi
          ? 1
          : isArchiveMoon
            ? archiveSpotFade * idleLabelAlpha
            : idleLabelAlpha;
        /* Archive titles fade in/out with the carousel in every theme */
        const spotFade = isArchiveMoon && !isHi ? archiveSpotFade : 1;
        c.globalAlpha = isPaper
          ? 0.88 * spotFade
          : isMatrix
            ? isHi
              ? 1
              : 0.52 * spotFade
            : labelAlpha;
        c.fillStyle = isPaper ? withAlpha(text, 0.94) : text;
        setFont(compact ? '13px ' + (isMatrix ? monoFont : uiFont) : isMatrix ? '15px ' + monoFont : '16px ' + uiFont);
        c.textAlign = 'center';
        c.textBaseline = 'alphabetic';
        const labelY = isMatrix
          ? pos.y - matrixNodeGlyphFs * 0.52 - 12
          : pos.y - radius - 10;
        const pad = compact ? c.measureText(shortLabel).width / 2 + 5 : 0;
        c.fillText(shortLabel, compact ? Math.max(pad, Math.min(w - pad, pos.x)) : pos.x, labelY);
        c.globalAlpha = 1;
      }
    });

  }

  // ---- Loop control: run only while visible on screen and the tab is shown ----
  let rafId = 0;
  let inView = true;
  /**
   * `data-mirror` on <html> while the infinity mirror (src/mirror.ts) is open: "page" covers the
   * whole site, so the map idles; "orbit" reflects this canvas (at 1x, see renderDpr). The orbit
   * mirror draws in step with this canvas's frames, so it keeps drawing every frame: halving it
   * halved what the mirror could show.
   */
  const mirrorMode = () => document.documentElement.getAttribute('data-mirror');
  /** The orbit mirror covers the map and reflects it at <= 1x: render 1x while it is open */
  function renderDpr(): number {
    return mirrorMode() === 'orbit' ? 1 : Math.min(window.devicePixelRatio || 1, 2);
  }
  const frozen = () => mirrorMode() === 'page';
  const shouldRun = () => !reducedMotion && inView && !document.hidden && !frozen();

  function tick(t: number): void {
    rafId = 0;
    drawFrame(t);
    if (shouldRun()) rafId = requestAnimationFrame(tick);
  }

  function start(): void {
    if (rafId || !shouldRun()) return;
    lastFrameTime = performance.now();
    rafId = requestAnimationFrame(tick);
  }

  function stop(): void {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0;
  }

  /** Reduced motion has no loop: redraw a still frame when something changes. */
  function redrawStatic(): void {
    if (reducedMotion) drawFrame();
  }

  // ---- Input: mouse hover/click, touch tap-to-select then tap-to-open, keyboard ----
  function openProject(idx: number): void {
    if (idx === HUB_SEL) {
      const detail: ConstellationHubDetail = {
        center: () => ({ x: hub.x, y: hub.y }),
        radius: HUB_R,
        frame: () => framesDrawn,
      };
      canvas.dispatchEvent(new CustomEvent<ConstellationHubDetail>('constellation:hub', { detail }));
      return;
    }
    const s = stars[idx];
    if (!s) return;
    if (options.onProject) return options.onProject(s.project.slug);
    window.location.assign(`${baseUrl}projects/${encodeURIComponent(s.project.slug)}/`);
  }

  function announce(idx: number): void {
    if (!statusEl) return;
    statusEl.textContent =
      idx === HUB_SEL
        ? `Jeremy B. ${hubHint ?? ''} Press Enter to look closer.`
        : idx >= 0
          ? `${stars[idx].project.title}. Press Enter to open.`
          : '';
  }

  function onPointerMove(e: PointerEvent): void {
    lastPointerType = e.pointerType;
    if (e.pointerType !== 'mouse') return;
    pointer = { x: e.offsetX, y: e.offsetY };
    if (reducedMotion) drawFrame();
  }

  function onPointerLeave(): void {
    pointer = null;
    redrawStatic();
  }

  function onPointerDown(e: PointerEvent): void {
    lastPointerType = e.pointerType;
    keyboardFocus = false;
  }

  function onClick(e: MouseEvent): void {
    let idx = pickStar(e.offsetX, e.offsetY);
    if (idx < 0 && pickHub(e.offsetX, e.offsetY)) idx = HUB_SEL;
    if (lastPointerType === 'mouse') {
      if (idx !== -1) openProject(idx);
      return;
    }
    // Touch / pen: first tap shows the project's skills, second tap on the same star opens it.
    if (idx !== -1 && idx === selectedIdx) {
      openProject(idx);
      return;
    }
    selectedIdx = idx;
    announce(idx);
    redrawStatic();
  }

  function onKeyDown(e: KeyboardEvent): void {
    if (keyOrder.length === 0) return;
    const pos = keyOrder.indexOf(selectedIdx);
    let next = selectedIdx;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      next = keyOrder[(pos + 1) % keyOrder.length];
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      next = keyOrder[(pos <= 0 ? keyOrder.length : pos) - 1];
    } else if (e.key === 'Enter' && selectedIdx !== -1) {
      e.preventDefault();
      openProject(selectedIdx);
      return;
    } else if (e.key === 'Escape') {
      next = -1;
    } else {
      return;
    }
    e.preventDefault();
    keyboardFocus = true;
    selectedIdx = next;
    announce(next);
    redrawStatic();
  }

  function onBlur(): void {
    keyboardFocus = false;
    selectedIdx = -1;
    announce(-1);
    redrawStatic();
  }

  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerleave', onPointerLeave);
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('click', onClick);
  canvas.addEventListener('keydown', onKeyDown);
  canvas.addEventListener('blur', onBlur);

  function onVisibility(): void {
    if (document.hidden) stop();
    else start();
  }
  document.addEventListener('visibilitychange', onVisibility);

  /* Paper labels use a web font; repaint the still frame once it arrives. */
  document.fonts?.addEventListener('loadingdone', redrawStatic);

  const themeObs = new MutationObserver(() => {
    refreshTheme();
    redrawStatic();
  });
  themeObs.observe(themeRoot, { attributes: true, attributeFilter: ['data-theme'] });

  function publishDevStats(): void {
    if (!import.meta.env.DEV) return;
    const rate = frozen() ? 'paused' : 'every frame';
    devStats.set('map', `${dpr}x · ${rate}`);
  }

  const freezeObs = new MutationObserver(() => {
    if (renderDpr() !== dpr) {
      syncSize();
      drawFrame();
    }
    if (frozen()) stop();
    else start();
    publishDevStats();
  });
  freezeObs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-mirror'] });

  const viewObs = new IntersectionObserver(
    ([entry]) => {
      inView = entry.isIntersecting;
      if (inView) start();
      else stop();
    },
    { rootMargin: '100px' }
  );
  viewObs.observe(canvas);

  /* Rebuild only when width or DPR changes (mobile URL-bar height changes are ignored). */
  let resizeRaf = 0;
  const resizeObs = new ResizeObserver(() => {
    if (resizeRaf) return;
    resizeRaf = requestAnimationFrame(() => {
      resizeRaf = 0;
      const w = canvas.parentElement?.clientWidth ?? 800;
      if (w === wCss && renderDpr() === dpr) return;
      syncSize();
      redrawStatic();
    });
  });
  if (canvas.parentElement) resizeObs.observe(canvas.parentElement);

  syncSize();
  refreshTheme();
  drawFrame();
  start();
  publishDevStats();

  return () => {
    stop();
    cancelAnimationFrame(resizeRaf);
    themeObs.disconnect();
    freezeObs.disconnect();
    viewObs.disconnect();
    resizeObs.disconnect();
    document.removeEventListener('visibilitychange', onVisibility);
    document.fonts?.removeEventListener('loadingdone', redrawStatic);
    canvas.removeEventListener('pointermove', onPointerMove);
    canvas.removeEventListener('pointerleave', onPointerLeave);
    canvas.removeEventListener('pointerdown', onPointerDown);
    canvas.removeEventListener('click', onClick);
    canvas.removeEventListener('keydown', onKeyDown);
    canvas.removeEventListener('blur', onBlur);
  };
}
