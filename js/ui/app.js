// App start, screen routing, shared context.
import { loadState, saveState } from '../db.js';
import { defaultState } from '../core/state.js';
import { todayKey } from '../core/date.js';
import { ensureDay, pullDue } from '../core/queue.js';
import * as home from './home.js';
import * as study from './study.js';
import * as stats from './stats.js';
import * as settings from './settings.js';
import * as onboarding from './onboarding.js';
import { setupUpdates } from './update.js';

const SCREENS = { home, study, stats, settings, onboarding };
const TABBED = new Set(['home', 'stats', 'settings']);
const root = document.getElementById('app');
const tabs = document.getElementById('tabs');
const params = new URLSearchParams(location.search);
const FIXTURE = params.get('fixture'); // layout-check only: in-memory state, fixture words

const getJSON = async (url) => (await fetch(url)).json();

export const ctx = {
  state: null,
  words: new Map(),   // id -> word
  pool: [],           // all loaded words, id order
  levels: [],
  manifest: null,
  today: () => todayKey(),
  available() {
    const from = ctx.state.settings.startLevel ?? 1;
    return ctx.pool.filter((w) => w.level >= from).map((w) => w.id);
  },
  async commit(next) {
    ctx.state = next;
    applyTheme();
    if (!FIXTURE) await saveState(next);
  },
  go(name, p = {}) {
    const screen = SCREENS[name];
    ctx.screen = name;
    tabs.hidden = !TABBED.has(name);
    root.classList.toggle('no-tabs', !TABBED.has(name));
    for (const b of tabs.querySelectorAll('button')) {
      if (b.dataset.go === name) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    }
    window.scrollTo(0, 0);
    screen.render(root, ctx, p);
  },
  // Rebuild the day's queue when the local date changed, and pull in same-day reviews that are due
  // (also called when returning to the app). Returns true if anything changed.
  async refreshDay() {
    const next = pullDue(ensureDay(ctx.state, ctx.available(), ctx.today()), Date.now());
    if (next === ctx.state) return false;
    await ctx.commit(next);
    return true;
  },
};

function applyTheme() {
  const t = ctx.state.settings.theme;
  if (t === 'auto') document.documentElement.removeAttribute('data-theme');
  else document.documentElement.dataset.theme = t;
}

async function loadWords(files) {
  const lists = await Promise.all(files.map(getJSON));
  ctx.pool = lists.flat().sort((a, b) => a.id - b.id);
  ctx.words = new Map(ctx.pool.map((w) => [w.id, w]));
}

async function start() {
  [ctx.manifest, ctx.levels] = await Promise.all([getJSON('data/manifest.json'), getJSON('data/levels.json')]);
  if (FIXTURE) {
    if (params.get('fs')) document.documentElement.style.fontSize = `${params.get('fs')}%`; // simulate large phone text
    await loadWords([FIXTURE]);
    ctx.state = { ...defaultState(), onboarded: true, settings: { ...defaultState().settings, startLevel: 1, theme: params.get('theme') || 'auto' } };
  } else {
    await loadWords(ctx.manifest.wordLevels.map((n) => `data/words-L${n}.json`));
    ctx.state = await loadState();
  }
  applyTheme();
  if (!FIXTURE) setupUpdates(ctx);
  tabs.addEventListener('click', (e) => { const b = e.target.closest('[data-go]'); if (b) ctx.go(b.dataset.go); });
  document.addEventListener('visibilitychange', async () => {
    if (document.visibilityState !== 'visible' || !ctx.state.onboarded) return;
    const newDay = ctx.state.day.date !== ctx.today();
    if (await ctx.refreshDay() && (newDay ? !tabs.hidden : ctx.screen === 'home')) ctx.go('home');
  });
  if (!ctx.state.onboarded) return ctx.go('onboarding');
  await ctx.refreshDay();
  const screen = FIXTURE && params.get('screen');
  ctx.go(screen || 'home', screen ? Object.fromEntries(params) : {});
}

start();
