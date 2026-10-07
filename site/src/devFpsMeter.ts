/**
 * Dev-only frame-rate meter (`npm run dev`; never in production builds). Shift+F toggles it and
 * the choice is remembered.
 *
 * Reads requestAnimationFrame timestamps: the browser fires one callback per frame it actually
 * presents, so the gaps between callbacks are the real frame times, including canvas raster and
 * compositing work that a JS profiler doesn't see.
 * - fps:      frames per second over the last second (or since load / returning to the tab)
 * - avg / p95 / max: frame times over the last 2 s (p95 and max show hitches an average hides)
 * - hitches:  frames over 50 ms in the last 10 s
 * - refresh:  the display's refresh rate, from the fastest steady frame times seen this session
 * Plus any lines other modules publish in devStats (e.g. the mirror's render scale).
 */
import { devStats } from './devStats';

const STORAGE_KEY = 'dev-fps-meter';
const HITCH_MS = 50;
/** A gap longer than this is a pause (hidden tab, debugger), not a slow frame */
const PAUSE_MS = 250;

export function startFpsMeter(): void {
  const el = document.createElement('div');
  el.setAttribute('aria-hidden', 'true');
  Object.assign(el.style, {
    position: 'fixed',
    left: '8px',
    bottom: '8px',
    zIndex: '2147483647',
    padding: '6px 8px',
    borderRadius: '6px',
    background: 'rgba(0, 0, 0, 0.78)',
    font: '11px/1.35 ui-monospace, monospace',
    color: '#e5e7eb',
    whiteSpace: 'pre',
    pointerEvents: 'none',
  } satisfies Partial<CSSStyleDeclaration>);

  let visible = true;
  try {
    visible = localStorage.getItem(STORAGE_KEY) !== 'hidden';
  } catch {
    /* default: shown */
  }
  const apply = () => {
    el.style.display = visible ? 'block' : 'none';
  };
  apply();
  document.body.append(el);

  window.addEventListener('keydown', (e) => {
    if (!e.shiftKey || e.key !== 'F' || e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target as HTMLElement | null;
    if (t?.closest('input, textarea, [contenteditable="true"]')) return;
    visible = !visible;
    apply();
    try {
      localStorage.setItem(STORAGE_KEY, visible ? 'shown' : 'hidden');
    } catch {
      /* not remembered */
    }
  });

  /** [timestamp, frame time] for the last 10 s */
  const frames: Array<[number, number]> = [];
  let last = 0;
  let lastPaint = 0;
  /** Fastest 10th-percentile frame time seen: one vsync, even if the current load is heavy */
  let bestInterval = Infinity;
  /** Start of the current measurement (load, or returning to the tab) */
  let since = performance.now();

  // Hidden tabs get no frames: start over on return instead of reading the gap as one frame.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    frames.length = 0;
    last = 0;
    since = performance.now();
  });

  function render(now: number): void {
    const inWindow = (ms: number) => frames.filter(([t]) => now - t <= ms).map(([, dt]) => dt);
    const span = Math.min(1000, now - since);
    const fps = span > 0 ? Math.round((inWindow(span).length * 1000) / span) : 0;
    const recent = inWindow(2000).sort((a, b) => a - b);
    const pick = (q: number) => recent[Math.min(recent.length - 1, Math.floor(q * recent.length))] ?? 0;
    const avg = recent.reduce((a, b) => a + b, 0) / (recent.length || 1);
    const hitches = inWindow(10_000).filter((dt) => dt > HITCH_MS).length;
    if (recent.length > 30) bestInterval = Math.min(bestInterval, pick(0.1));
    const refresh = Number.isFinite(bestInterval) ? Math.round(1000 / bestInterval) : 0;
    const lines = [
      `${String(fps).padStart(3)} fps   refresh ~${refresh} Hz`,
      `avg ${avg.toFixed(1)}  p95 ${pick(0.95).toFixed(1)}  max ${pick(1).toFixed(1)} ms`,
      `hitches >${HITCH_MS}ms (10s): ${hitches}`,
      ...[...devStats].map(([k, v]) => `${k}: ${v}`),
    ];
    el.textContent = lines.join('\n');
    const target = refresh || 60;
    el.style.color = fps >= target * 0.9 ? '#86efac' : fps >= target * 0.6 ? '#fde68a' : '#fca5a5';
  }

  function tick(now: number): void {
    const dt = now - last;
    if (last && dt < PAUSE_MS) frames.push([now, dt]);
    else if (last) since = now;
    last = now;
    while (frames.length && now - frames[0][0] > 10_000) frames.shift();
    // Update the text 4x a second: cheap, and readable.
    if (visible && now - lastPaint > 250) {
      lastPaint = now;
      render(now);
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}
