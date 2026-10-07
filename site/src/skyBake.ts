/**
 * Bakes the theme's static full-screen background layers (body::before / body::after: Nebula's
 * blended sky and star field, Ember's horizon glow) into one canvas and hides the originals.
 *
 * Why: compositing one still image costs nothing per frame, but the live CSS (a screen-blended
 * cloud layer plus a dozen star layers) gets re-blended every frame something animates above it
 * when the browser composites in software (common on Linux, in VMs, with blocklisted GPUs).
 * Measured in software Firefox: the map alone 24 -> 60 fps.
 *
 * The CSS stays the source of truth (cssPaint.ts reads the computed styles) and stays visible
 * until the bake is ready, or for good if it fails. The twinkle layer (html::after) stays live.
 * Re-baked on theme change, width / pixel-ratio change, or a large height change; small height
 * changes (a phone's URL bar) just stretch the canvas.
 */
import { devStats } from './devStats';
import { paintElementBackground } from './cssPaint';

const ATTR = 'data-sky-baked';
/** Height changes smaller than this fraction stretch the bake instead of re-baking */
const REBAKE_HEIGHT_CHANGE = 0.2;

let current: HTMLCanvasElement | null = null;
let generation = 0;
let baked = { w: 0, h: 0, dpr: 0, theme: '' };

/** The baked sky (viewport-sized), or null while the live CSS layers are showing. */
export function bakedSky(): HTMLCanvasElement | null {
  return document.documentElement.hasAttribute(ATTR) ? current : null;
}

async function bake(): Promise<void> {
  const gen = ++generation;
  const html = document.documentElement;
  const theme = html.getAttribute('data-theme') ?? '';
  const w = html.clientWidth;
  const h = window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const t0 = performance.now();

  const canvas = document.createElement('canvas');
  canvas.id = 'sky-bake';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.width = Math.max(1, Math.round(w * dpr));
  canvas.height = Math.max(1, Math.round(h * dpr));
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  let painted = false;
  try {
    for (const pseudo of ['::before', '::after'] as const) {
      painted = (await paintElementBackground(ctx, document.body, pseudo, w, h, dpr)) || painted;
    }
  } catch (err) {
    if (import.meta.env.DEV) console.warn('skyBake: keeping the live CSS sky', err);
    painted = false;
  }
  if (gen !== generation) return; // a newer bake (theme switch, resize) took over

  current?.remove();
  current = null;
  baked = { w, h, dpr, theme };
  if (!painted) {
    html.removeAttribute(ATTR);
    if (import.meta.env.DEV) devStats.set('sky', 'live CSS (nothing to bake)');
    return;
  }
  // First in <body>, where body::before paints: under the effects canvas and the page.
  document.body.prepend(canvas);
  current = canvas;
  html.setAttribute(ATTR, '');
  if (import.meta.env.DEV) {
    devStats.set('sky', `baked ${w}x${h} @${dpr}x in ${Math.round(performance.now() - t0)} ms`);
  }
}

export function initSkyBake(): void {
  const html = document.documentElement;
  void bake();

  new MutationObserver(() => {
    if ((html.getAttribute('data-theme') ?? '') === baked.theme) return;
    // Show the new theme's live layers right away; its bake replaces them when ready.
    html.removeAttribute(ATTR);
    current?.remove();
    current = null;
    void bake();
  }).observe(html, { attributes: true, attributeFilter: ['data-theme'] });

  let timer = 0;
  window.addEventListener('resize', () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const tall = Math.abs(window.innerHeight - baked.h) > baked.h * REBAKE_HEIGHT_CHANGE;
      if (html.clientWidth !== baked.w || dpr !== baked.dpr || tall) void bake();
    }, 200);
  });

  // Reduced-motion changes the layers' opacity.
  window.matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', () => void bake());
}
