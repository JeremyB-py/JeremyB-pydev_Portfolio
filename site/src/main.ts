import './styles/base.css';
import './styles/themes.css';
import './styles/sections.css';
import './styles/mirror.css';

import { getCurrentTheme, initTheme } from './themes';
import { initScrollReveal } from './scrollReveal';
import { initSkyBake } from './skyBake';
import { stopThemeFx, syncThemeFx } from './themeFx';
import {
  initConstellation,
  type ConstellationHubDetail,
  type OrbitTier,
  type ProjectForMap,
} from './constellation';

interface ProjectJson {
  id: string;
  slug: string;
  title: string;
  summary: string;
  tech: string[];
  writeUpUrl: string;
  /** Optional product / marketing site (shown instead of or alongside GitHub). */
  liveUrl?: string;
  liveUrlLabel?: string;
  /** Optional site-relative path to something playable on this site (e.g. games/ossg/modernized/). */
  playPath?: string;
  playLabel?: string;
  private: boolean;
  orbitTier?: OrbitTier;
  orbitGroup?: string | null;
  sortOrder?: number;
  /**
   * This site: the card opens the infinity mirror (src/mirror.ts) instead of navigating, and the
   * project stays off the constellation, whose center hub opens the mirror instead.
   */
  mirror?: boolean;
}

function sortProjects(projects: ProjectJson[]): ProjectJson[] {
  return [...projects].sort(
    (a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999)
  );
}

function projectPageHref(slug: string): string {
  const s = slug.replace(/[^a-zA-Z0-9_-]/g, '') || 'project';
  return `${import.meta.env.BASE_URL}projects/${s}/`;
}

/** Site-relative path under BASE_URL; only plain path segments (no scheme, `..` or query). */
function sitePathHref(raw: string): string | null {
  const t = raw.trim().replace(/^\/+/, '');
  if (!t || !/^[a-zA-Z0-9_-]+(\/[a-zA-Z0-9_-]+)*\/?$/.test(t)) return null;
  return `${import.meta.env.BASE_URL}${t}`;
}

async function loadProjects(): Promise<ProjectJson[]> {
  const url = `${import.meta.env.BASE_URL}projects.json`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('Failed to load projects');
  return res.json() as Promise<ProjectJson[]>;
}

/**
 * Allow only http(s) URLs for navigational links. Blocks javascript:, data:, vbscript:, etc.
 */
function sanitizeHttpUrl(raw: string): string | null {
  const t = raw.trim();
  if (!t) return null;
  try {
    const u = new URL(t);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    return u.href;
  } catch {
    return null;
  }
}

/**
 * Restrict DOM id / hash fragment segments to safe characters (prevents attribute-breakout in templates).
 */
function safeProjectDomId(id: string, fallbackIndex: number): string {
  const cleaned = id.replace(/[^a-zA-Z0-9_-]/g, '');
  return cleaned || `project-${fallbackIndex}`;
}

function renderProjects(projects: ProjectJson[]): void {
  const root = document.getElementById('projects-root');
  if (!root) return;

  root.innerHTML = projects
    .map((p, index) => {
      const domId = safeProjectDomId(p.id, index);
      const slug = (p.slug ?? p.id).replace(/[^a-zA-Z0-9_-]/g, '') || `project-${index}`;
      const pageHref = projectPageHref(slug);
      const writeUp = sanitizeHttpUrl(p.writeUpUrl ?? '');
      const live = sanitizeHttpUrl(p.liveUrl ?? '');
      const liveLabel = (p.liveUrlLabel ?? 'Visit site').trim() || 'Visit site';
      const play = sitePathHref(p.playPath ?? '');
      const playLabel = (p.playLabel ?? 'Play').trim() || 'Play';
      const viewProject = p.mirror
        ? `<a class="project-card__primary" href="${escapeHtml(pageHref)}" data-mirror>Look closer</a>`
        : `<a class="project-card__primary" href="${escapeHtml(pageHref)}">View project</a>`;
      const playLink = play ? `<a href="${escapeHtml(play)}">${escapeHtml(playLabel)}</a>` : '';
      const liveLink = live
        ? `<a href="${escapeHtml(live)}" target="_blank" rel="noopener noreferrer">${escapeHtml(liveLabel)}</a>`
        : '';
      const githubUrl =
        !p.private && writeUp && new URL(writeUp).hostname === 'github.com' ? writeUp : null;
      const writeUpLink = githubUrl
        ? `<a href="${escapeHtml(githubUrl)}" target="_blank" rel="noopener noreferrer">View on GitHub</a>`
        : '';
      return `
    <article class="project-card${p.mirror ? ' project-card--mirror' : ''}" id="project-${escapeHtml(domId)}">
      <h3 class="project-card__title">${escapeHtml(p.title)}</h3>
      <p class="project-card__summary">${escapeHtml(p.summary)}</p>
      <div class="project-card__tags" aria-label="Technologies">
        ${p.tech.map((t) => `<span class="tag">${escapeHtml(t)}</span>`).join('')}
      </div>
      <div class="project-card__links">
        ${viewProject}
        ${playLink}
        ${liveLink}
        ${writeUpLink}
        ${p.private ? '<span class="badge-private">Private repo</span>' : ''}
      </div>
    </article>
  `;
    })
    .join('');
}

/**
 * The mirror card's "Look closer" link and the constellation's center hub open the infinity
 * mirror. Modified clicks (new tab, etc.) and no-JS visitors still reach the project page.
 */
function initMirrorEntryPoints(canvas: HTMLCanvasElement | null): void {
  document.getElementById('projects-root')?.addEventListener('click', (e) => {
    const link = (e.target as Element).closest<HTMLAnchorElement>('a[data-mirror]');
    const card = link?.closest<HTMLElement>('.project-card');
    if (!link || !card) return;
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    void import('./mirror').then((m) => m.openPageMirror(card, link));
  });

  canvas?.addEventListener('constellation:hub', (e) => {
    const detail = (e as CustomEvent<ConstellationHubDetail>).detail;
    void import('./mirror').then((m) => m.openOrbitMirror(canvas, detail));
  });
}

function escapeHtml(s: string): string {
  const div = document.createElement('div');
  div.textContent = s;
  return div.innerHTML;
}

function initNav(): void {
  const toggle = document.getElementById('nav-toggle');
  const nav = document.getElementById('site-nav');
  if (!toggle || !nav) return;
  toggle.addEventListener('click', () => {
    const open = nav.classList.toggle('is-open');
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
  });
  nav.querySelectorAll('a').forEach((a) => {
    a.addEventListener('click', () => {
      nav.classList.remove('is-open');
      toggle.setAttribute('aria-expanded', 'false');
    });
  });
}

/**
 * Recolor the contribution chart per theme. ghchart.rshah.org builds its level scale from an
 * optional base color in the URL; themes set it with --github-chart-color (default: GitHub green).
 */
function syncGithubChart(): void {
  const img = document.querySelector<HTMLImageElement>('img[data-gh-user]');
  const user = img?.dataset.ghUser;
  if (!img || !user) return;
  const color = getComputedStyle(document.documentElement)
    .getPropertyValue('--github-chart-color')
    .trim()
    .replace(/^#/, '');
  const prefix = /^[0-9a-f]{6}$/i.test(color) ? `${color}/` : '';
  const src = `https://ghchart.rshah.org/${prefix}${encodeURIComponent(user)}`;
  if (img.src !== src) img.src = src;
}

function observeThemeEffects(): void {
  const sync = () => {
    syncThemeFx(getCurrentTheme());
    syncGithubChart();
  };
  sync();
  const obs = new MutationObserver(sync);
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  // The page mirror (src/mirror.ts) covers the site: no background effect while it is open.
  let paused = false;
  const mirrorObs = new MutationObserver(() => {
    const cover = document.documentElement.getAttribute('data-mirror') === 'page';
    if (cover === paused) return;
    paused = cover;
    if (cover) stopThemeFx();
    else syncThemeFx(getCurrentTheme());
  });
  mirrorObs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-mirror'] });
}

async function main(): Promise<void> {
  document.getElementById('year')!.textContent = String(new Date().getFullYear());

  initTheme();
  initSkyBake();
  observeThemeEffects();
  initScrollReveal();
  initNav();

  try {
    const projects = sortProjects(await loadProjects());
    renderProjects(projects);

    const hasMirror = projects.some((p) => p.mirror);
    const mapData: ProjectForMap[] = projects.filter((p) => !p.mirror).map((p, index) => ({
      id: safeProjectDomId(p.id, index),
      slug: (p.slug ?? p.id).replace(/[^a-zA-Z0-9_-]/g, '') || `project-${index}`,
      title: p.title,
      writeUpUrl: sanitizeHttpUrl(p.writeUpUrl) ?? '',
      tech: Array.isArray(p.tech) ? p.tech : [],
      orbitTier: p.orbitTier ?? 'featured',
      orbitGroup: p.orbitGroup ?? null,
    }));
    const canvas = document.getElementById('constellation-canvas') as HTMLCanvasElement | null;
    if (hasMirror) initMirrorEntryPoints(canvas);
    if (canvas) {
      initConstellation(canvas, mapData, import.meta.env.BASE_URL, {
        hubHint: hasMirror ? 'Mind the recursion.' : undefined,
      });
    }
  } catch (e) {
    console.error(e);
    const root = document.getElementById('projects-root');
    if (root) {
      root.innerHTML = `<p class="section__lead">Could not load projects. Open the console for details.</p>`;
    }
  }
}

void main();

if (import.meta.env.DEV) void import('./devFpsMeter').then((m) => m.startFpsMeter());
