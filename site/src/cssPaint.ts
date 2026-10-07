/**
 * Paints CSS backgrounds onto a canvas, read from computed styles so the CSS stays the source of
 * truth. Covers what the themes use: linear / radial / repeating-linear gradients (stops in %,
 * any length or calc()), url() images with background-size / -position / -repeat, per-layer
 * background-blend-mode and element opacity.
 *
 * Used to bake the static sky into one canvas (skyBake.ts) and to picture the page inside the
 * infinity mirror (mirror.ts).
 */

export interface RGB {
  r: number;
  g: number;
  b: number;
}

const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

export function parseHex(hex: string): RGB | null {
  const m = hex.trim().match(/^#([0-9a-f]{6})$/i);
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

export const rgba = (c: RGB, a: number) => `rgba(${c.r | 0},${c.g | 0},${c.b | 0},${a.toFixed(3)})`;

export function isTransparent(color: string): boolean {
  return color === 'transparent' || /^rgba\(.*,\s*0\)$/.test(color);
}

/** Split on commas that are not inside parentheses. */
export function splitTopLevel(s: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '(') depth++;
    else if (s[i] === ')') depth--;
    else if (s[i] === ',' && depth === 0) {
      out.push(s.slice(start, i));
      start = i + 1;
    }
  }
  out.push(s.slice(start));
  return out.map((x) => x.trim()).filter(Boolean);
}

/** Split on whitespace that is not inside parentheses. */
function splitSpaces(s: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let cur = '';
  for (const ch of s.trim()) {
    if (ch === '(') depth++;
    else if (ch === ')') depth--;
    if (/\s/.test(ch) && depth === 0) {
      if (cur) out.push(cur);
      cur = '';
    } else cur += ch;
  }
  if (cur) out.push(cur);
  return out;
}

/** CSS fades `transparent` stops in premultiplied color; canvas would fade through black. */
function zeroAlpha(color: string): string {
  const m = color.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/);
  if (m) return `rgba(${m[1]},${m[2]},${m[3]},0)`;
  const rgb = parseHex(color);
  return rgb ? rgba(rgb, 0) : 'rgba(0,0,0,0)';
}

let lengthProbe: HTMLElement | null = null;

/** A CSS length (px, rem, calc(...), ...) in px; null if it isn't one. */
function cssLengthPx(token: string): number | null {
  if (/^-?[\d.]+px$/.test(token)) return parseFloat(token);
  if (!lengthProbe) {
    lengthProbe = document.createElement('div');
    lengthProbe.style.cssText = 'position:absolute;visibility:hidden;pointer-events:none';
    document.body.append(lengthProbe);
  }
  lengthProbe.style.left = '';
  lengthProbe.style.left = token;
  if (!lengthProbe.style.left) return null;
  return parseFloat(getComputedStyle(lengthProbe).left);
}

/** A length-percentage resolved against `of` px (keywords: left / top = 0, center = 50%, ...) */
function lengthOf(token: string, of: number): number | null {
  const kw: Record<string, number> = { left: 0, top: 0, center: 0.5, right: 1, bottom: 1 };
  if (token in kw) return kw[token] * of;
  if (/^-?[\d.]+%$/.test(token)) return (parseFloat(token) / 100) * of;
  return cssLengthPx(token);
}

const isPosition = (t: string) => /^-?[\d.]/.test(t) || /^calc\(/.test(t);

type Stop = { color: string; at: number };

/**
 * Color stops resolved to px along a gradient line of length `len`: `color`, `color pos` or
 * `color pos pos`, positions in %, any CSS length or calc(). Missing positions are filled in as
 * CSS does (ends at 0 / len, gaps spread evenly, never decreasing). Color hints are ignored.
 */
function resolveStops(parts: string[], len: number): Stop[] {
  const stops: Array<{ color: string; at: number | null }> = [];
  for (const part of parts) {
    const [color, ...positions] = splitSpaces(part);
    if (!color || isPosition(color)) continue;
    const px = positions.map((t) => (/^-?[\d.]+%$/.test(t) ? (parseFloat(t) / 100) * len : cssLengthPx(t)));
    if (px.length === 0) stops.push({ color, at: null });
    for (const at of px) stops.push({ color, at });
  }
  if (stops.length === 0) return [];
  if (stops[0].at === null) stops[0].at = 0;
  const last = stops[stops.length - 1];
  if (last.at === null) last.at = len;
  let max = -Infinity;
  for (let i = 0; i < stops.length; i++) {
    if (stops[i].at === null) {
      let j = i;
      while (stops[j].at === null) j++;
      const from = stops[i - 1].at!;
      const to = stops[j].at!;
      for (let n = i; n < j; n++) stops[n].at = from + ((to - from) * (n - i + 1)) / (j - i + 1);
    }
    max = Math.max(max, stops[i].at!);
    stops[i].at = max;
  }
  // Fully transparent stops (computed styles report `transparent` as rgba(0, 0, 0, 0)) take
  // their neighbours' color at zero alpha, as CSS's premultiplied blending would; between two
  // different colors they split into one stop per side.
  return stops.flatMap((st, i): Stop[] => {
    const at = st.at!;
    if (!isTransparent(st.color)) return [{ color: st.color, at }];
    const prev = stops.slice(0, i).reverse().find((x) => !isTransparent(x.color))?.color;
    const next = stops.slice(i + 1).find((x) => !isTransparent(x.color))?.color;
    if (prev && next && prev !== next) return [{ color: zeroAlpha(prev), at }, { color: zeroAlpha(next), at }];
    return [{ color: zeroAlpha(prev ?? next ?? '#000'), at }];
  });
}

function addStops(g: CanvasGradient, stops: Stop[], from: number, len: number): void {
  for (const st of stops) g.addColorStop(clamp01((st.at - from) / len), st.color);
}

const RADIAL_WORDS = /^(circle|ellipse|at|closest-side|closest-corner|farthest-side|farthest-corner)$/;

/**
 * A radial gradient's ending shape: `[circle|ellipse] [rx [ry]] [at x y]`, sizes in px or %
 * (of the box), keywords sized like farthest-corner. Null if `part` is a color stop instead.
 */
function radialShape(part: string, w: number, h: number): { cx: number; cy: number; rx: number; ry: number } | null {
  const tokens = splitSpaces(part);
  if (!tokens.length || !(RADIAL_WORDS.test(tokens[0]) || isPosition(tokens[0]))) return null;
  const at = tokens.indexOf('at');
  const size = (at < 0 ? tokens : tokens.slice(0, at)).filter((t) => !RADIAL_WORDS.test(t));
  const pos = at < 0 ? [] : tokens.slice(at + 1);
  const cx = lengthOf(pos[0] ?? 'center', w) ?? w / 2;
  const cy = lengthOf(pos[1] ?? (pos[0] === 'top' || pos[0] === 'bottom' ? pos[0] : 'center'), h) ?? h / 2;
  const circle = tokens.includes('circle') || size.length === 1;
  let rx = size[0] ? lengthOf(size[0], w) : null;
  let ry = size[1] ? lengthOf(size[1], h) : circle ? rx : null;
  if (rx === null || ry === null) {
    // farthest-corner: through the corner, with the box's aspect ratio
    const fx = Math.max(cx, w - cx);
    const fy = Math.max(cy, h - cy);
    rx = circle ? Math.hypot(fx, fy) : fx * Math.SQRT2;
    ry = circle ? rx : fy * Math.SQRT2;
  }
  return { cx, cy, rx: Math.max(0.01, rx), ry: Math.max(0.01, ry) };
}

/**
 * One gradient layer over a w x h box: linear, radial or vertical / horizontal repeating-linear
 * (a tiled pattern, shifted by `scrollY` for backgrounds that scroll with the page). Anything
 * else is skipped. `scale` is the target's px per CSS px (for the pattern tile).
 */
export function paintGradient(ctx: CanvasRenderingContext2D, layer: string, w: number, h: number, scale: number, scrollY = 0): void {
  const m = layer.match(/^(repeating-linear|linear|radial)-gradient\((.*)\)$/s);
  if (!m) return;
  const parts = splitTopLevel(m[2]);
  if (m[1] !== 'radial') {
    const deg = /^-?[\d.]+deg$/.test(parts[0]) ? parseFloat(parts.shift()!) : 180;
    const a = (deg * Math.PI) / 180;
    const dx = Math.sin(a);
    const dy = -Math.cos(a);
    const len = Math.abs(w * dx) + Math.abs(h * dy);
    const stops = resolveStops(parts, len);
    if (stops.length === 0) return;
    if (m[1] === 'repeating-linear') {
      const vertical = Math.abs(dx) < 1e-6;
      const horizontal = Math.abs(dy) < 1e-6;
      const first = stops[0].at;
      const period = stops[stops.length - 1].at - first;
      if ((!vertical && !horizontal) || period <= 0) return;
      const tile = document.createElement('canvas');
      const tp = Math.max(1, Math.round(period * scale));
      tile.width = vertical ? 1 : tp;
      tile.height = vertical ? tp : 1;
      const tctx = tile.getContext('2d');
      if (!tctx) return;
      const tg = vertical ? tctx.createLinearGradient(0, 0, 0, tp) : tctx.createLinearGradient(0, 0, tp, 0);
      addStops(tg, stops, first, period);
      tctx.fillStyle = tg;
      tctx.fillRect(0, 0, tile.width, tile.height);
      const pattern = ctx.createPattern(tile, 'repeat');
      if (!pattern) return;
      pattern.setTransform(new DOMMatrix().translate(0, vertical ? first - scrollY : 0).scale(1 / scale));
      ctx.fillStyle = pattern;
      ctx.fillRect(0, 0, w, h);
      return;
    }
    const g = ctx.createLinearGradient(w / 2 - (dx * len) / 2, h / 2 - (dy * len) / 2, w / 2 + (dx * len) / 2, h / 2 + (dy * len) / 2);
    addStops(g, stops, 0, len);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    return;
  }
  const shape = radialShape(parts[0] ?? '', w, h);
  if (shape) parts.shift();
  const { cx, cy, rx, ry } = shape ?? radialShape('ellipse', w, h)!;
  // Unit circle scaled to the ellipse: positions are fractions of the radius.
  const stops = resolveStops(parts, 1);
  if (stops.length === 0) return;
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  addStops(g, stops, 0, 1);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(rx, ry);
  ctx.fillStyle = g;
  // Fading to nothing: beyond the ellipse there is no paint, so star dots fill a few px, not the box.
  if (isTransparent(stops[stops.length - 1].color)) ctx.fillRect(-1, -1, 2, 2);
  else ctx.fillRect(-cx / rx, -cy / ry, w / rx, h / ry);
  ctx.restore();
}

const images = new Map<string, Promise<HTMLImageElement | null>>();

/** Load and decode an image once per URL; null if it fails. */
function loadImage(url: string): Promise<HTMLImageElement | null> {
  let p = images.get(url);
  if (!p) {
    const img = new Image();
    img.src = url;
    p = img.decode().then(
      () => img,
      () => null
    );
    images.set(url, p);
  }
  return p;
}

/** background-size of one layer for an image of iw x ih, in px */
function layerSize(size: string, iw: number, ih: number, w: number, h: number): [number, number] {
  if (size === 'cover' || size === 'contain') {
    const k = size === 'cover' ? Math.max(w / iw, h / ih) : Math.min(w / iw, h / ih);
    return [iw * k, ih * k];
  }
  const [sx = 'auto', sy = 'auto'] = splitSpaces(size);
  let dw = sx === 'auto' ? null : lengthOf(sx, w);
  let dh = sy === 'auto' ? null : lengthOf(sy, h);
  if (dw === null && dh === null) return [iw, ih];
  dw ??= (dh! * iw) / ih;
  dh ??= (dw * ih) / iw;
  return [dw, dh];
}

/** One url() layer: sized, positioned and (if asked) tiled like CSS backgrounds. */
async function paintImageLayer(
  ctx: CanvasRenderingContext2D,
  url: string,
  size: string,
  position: string,
  repeat: string,
  w: number,
  h: number,
  scale: number
): Promise<void> {
  const img = await loadImage(url);
  if (!img || !img.naturalWidth) return;
  const [dw, dh] = layerSize(size, img.naturalWidth, img.naturalHeight, w, h);
  const [px = '0%', py = '0%'] = splitSpaces(position);
  // CSS % positions line up that % of the image with that % of the box.
  const x = /%$/.test(px) ? ((w - dw) * parseFloat(px)) / 100 : (lengthOf(px, w) ?? 0);
  const y = /%$/.test(py) ? ((h - dh) * parseFloat(py)) / 100 : (lengthOf(py, h) ?? 0);
  const [rx = 'repeat', ry = rx] = splitSpaces(repeat === 'repeat-x' ? 'repeat no-repeat' : repeat === 'repeat-y' ? 'no-repeat repeat' : repeat);
  const tileX = rx !== 'no-repeat';
  const tileY = ry !== 'no-repeat';
  if (!tileX && !tileY) {
    ctx.drawImage(img, x, y, dw, dh);
    return;
  }
  // Tiles are rasterized at the target's resolution, so vector (SVG) tiles stay crisp.
  const tile = document.createElement('canvas');
  tile.width = Math.max(1, Math.round(dw * scale));
  tile.height = Math.max(1, Math.round(dh * scale));
  tile.getContext('2d')?.drawImage(img, 0, 0, tile.width, tile.height);
  const pattern = ctx.createPattern(tile, tileX && tileY ? 'repeat' : tileX ? 'repeat-x' : 'repeat-y');
  if (!pattern) return;
  pattern.setTransform(new DOMMatrix().translate(x, y).scale(dw / tile.width, dh / tile.height));
  ctx.fillStyle = pattern;
  ctx.fillRect(tileX ? 0 : x, tileY ? 0 : y, tileX ? w : dw, tileY ? h : dh);
}

const BLEND_OPS: Record<string, GlobalCompositeOperation> = {
  normal: 'source-over',
  multiply: 'multiply',
  screen: 'screen',
  overlay: 'overlay',
  darken: 'darken',
  lighten: 'lighten',
  'color-dodge': 'color-dodge',
  'color-burn': 'color-burn',
  'hard-light': 'hard-light',
  'soft-light': 'soft-light',
  difference: 'difference',
  exclusion: 'exclusion',
  hue: 'hue',
  saturation: 'saturation',
  color: 'color',
  luminosity: 'luminosity',
};

/**
 * An element's (or pseudo-element's) background over a w x h box at its top-left, with its
 * opacity: background-color, then the image layers bottom to top with their blend modes. The
 * layers blend with each other on a scratch canvas first, as CSS isolates them in the element.
 * Returns false when there is nothing to paint.
 */
export async function paintElementBackground(
  target: CanvasRenderingContext2D,
  el: Element,
  pseudo: '' | '::before' | '::after',
  w: number,
  h: number,
  scale: number,
  scrollY = 0
): Promise<boolean> {
  const cs = getComputedStyle(el, pseudo || null);
  if (pseudo && cs.content === 'none') return false;
  const layers = cs.backgroundImage === 'none' ? [] : splitTopLevel(cs.backgroundImage);
  const color = cs.backgroundColor;
  if (layers.length === 0 && isTransparent(color)) return false;
  const opacity = parseFloat(cs.opacity);
  if (!(opacity > 0)) return false;

  const scratch = document.createElement('canvas');
  scratch.width = Math.max(1, Math.round(w * scale));
  scratch.height = Math.max(1, Math.round(h * scale));
  const ctx = scratch.getContext('2d');
  if (!ctx) return false;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  if (!isTransparent(color)) {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, w, h);
  }
  // Shorter property lists repeat to cover every layer, as in CSS.
  const list = (v: string) => splitTopLevel(v);
  const sizes = list(cs.backgroundSize);
  const positions = list(cs.backgroundPosition);
  const repeats = list(cs.backgroundRepeat);
  const blends = list(cs.backgroundBlendMode);
  const pick = (l: string[], i: number, d: string) => (l.length ? l[i % l.length] : d);
  for (let i = layers.length - 1; i >= 0; i--) {
    const layer = layers[i];
    ctx.globalCompositeOperation = BLEND_OPS[pick(blends, i, 'normal')] ?? 'source-over';
    try {
      const url = layer.match(/^url\(\s*["']?([^"')]+)["']?\s*\)$/)?.[1];
      if (url) {
        await paintImageLayer(ctx, url, pick(sizes, i, 'auto'), pick(positions, i, '0% 0%'), pick(repeats, i, 'repeat'), w, h, scale);
      } else {
        paintGradient(ctx, layer, w, h, scale, scrollY);
      }
    } catch (err) {
      if (import.meta.env.DEV) console.warn('cssPaint: skipped background layer', layer, err);
    }
  }
  ctx.globalCompositeOperation = 'source-over';
  target.save();
  target.globalAlpha *= opacity;
  target.drawImage(scratch, 0, 0, w, h);
  target.restore();
  return true;
}
