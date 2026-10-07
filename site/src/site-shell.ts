/**
 * Shared bootstrap for generated project case-study pages: theme persistence,
 * theme background effects, mobile nav (same behavior as main site), click-to-load game players.
 */
import { getCurrentTheme, initTheme } from './themes';
import { syncThemeFx } from './themeFx';
import { initGamePlayers } from './game-player';
import { initSkyBake } from './skyBake';

function syncThemeEffects(): void {
  syncThemeFx(getCurrentTheme());
}

initTheme();
initSkyBake();
syncThemeEffects();

const themeObs = new MutationObserver(() => syncThemeEffects());
themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

initGamePlayers();

if (import.meta.env.DEV) void import('./devFpsMeter').then((m) => m.startFpsMeter());

const toggle = document.getElementById('nav-toggle');
const nav = document.getElementById('site-nav');
if (toggle && nav) {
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
