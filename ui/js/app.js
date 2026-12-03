// Modern Media Library Manager page shell. From the Sample's app.js (NBADash's): routing, the scan progress strip,
// the live status pause switch, the kill-switch bar, the version button, the hidden traffic counter and the
// navigation bar. Routes: #/movies, #/tv, #/stats (Home is the Movies library).
import * as S from './store.js';
import * as bridge from './bridge.js';
import { h, ago } from './util.js';
import * as library from './views/library.js';
import * as tv from './views/tv.js';
import { openSettings } from './views/settings.js';
import { initDoctor } from './views/doctor.js';
import { openTraffic } from './views/traffic.js';
import { openUpdate } from './views/update.js';
import { openAdvanced } from './views/advanced.js';
import { needsSetup, openSetup } from './views/setup.js';
import { parse } from './search.js';

const $ = (s) => document.querySelector(s);
const view = $('#view');
let qTimer = 0;               // the search box's typing pause
let current = null; // { mod, ctx, cleanup }

// opts: { ms: how long it stays, onClick: clicking the message itself (it closes after) }
export function toast(msg, action, opts = {}) {
  const t = h('div', { class: 'toast' + (opts.onClick ? ' toast-click' : ''), title: opts.title || null, role: opts.onClick ? 'button' : null, tabindex: opts.onClick ? '0' : null }, msg, action ? h('button', { class: 'btn', type: 'button', style: { marginLeft: '10px' }, onclick: (e) => { e.stopPropagation(); action.fn(); t.remove(); } }, action.label) : null);
  if (opts.onClick) { const go = () => { opts.onClick(); t.remove(); }; t.addEventListener('click', go); t.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); }); }
  $('#toasts').append(t);
  setTimeout(() => t.remove(), opts.ms || (action ? 12000 : 4000));
}
S.setToast(toast);

// Radarr's jobs (Search Radarr, sending a release), shown bottom-left while any is running, with what it is doing
{
  let jobs = [], at = 0, tick = 0;
  const pill = h('div', { class: 'radarr-status', role: 'status', hidden: true });
  document.body.append(pill);
  const draw = () => {
    if (!jobs.length) { pill.hidden = true; clearInterval(tick); tick = 0; return; }
    const k = Math.round((Date.now() - at) / 1000);
    pill.textContent = 'Radarr: ' + jobs.map((j) => (j.op === 'search' ? `searching for ${j.title || 'a movie'}` : j.op === 'grab' ? `sending a release${j.title ? ' for ' + j.title : ''}` : 'testing the connection') + ` \u00b7 ${j.secs + k} s`).join('; ');
    pill.hidden = false;
    if (!tick) tick = setInterval(draw, 1000);
  };
  bridge.on('radarrjobs', (d) => { jobs = (d && d.jobs) || []; at = Date.now(); draw(); });
}

export function currentTab() {
  const name = location.hash.replace(/^#\/?/, '').split('/')[0];
  if (name === 'tv') return 'tv';
  return 'movies';
}

function route() {
  // a search still waiting for its typing pause: take what is in the box now, so a quick tab switch keeps it
  if (qTimer) { clearTimeout(qTimer); qTimer = 0; S.state.query = $('#psearch').value.trim(); }
  const hash = location.hash.replace(/^#\/?/, '');
  const [name, arg] = hash.split('/');
  if (name === 'stats') { location.replace(`#/${arg === 'tv' ? 'tv' : 'movies'}`); S.saveSettings({ [`${arg === 'tv' ? 'tv' : 'movies'}View`]: 'dashboard' }); return; }   // old link
  const map = { '': library, movies: library, tv };
  const mod = map[name] || library;
  const routeName = map[name] ? (name || 'movies') : 'movies';
  document.querySelectorAll('#nav a').forEach((a) => a.classList.toggle('active', a.dataset.route === routeName));
  $('#btn-home').classList.toggle('active', routeName === 'movies');
  current?.cleanup?.();
  view.replaceChildren();
  const ctx = { el: view, arg: arg ? decodeURIComponent(arg) : '', toast };
  current = { mod, ctx, cleanup: mod.mount(ctx) };
  $('#psearch').value = S.state.query;
  liveStatus(); sizeButton();
  window.scrollTo(0, 0);
}

function themeIcon() {
  const t = S.state.settings.theme;
  $('#btn-theme').textContent = t === 'dark' ? '☾' : t === 'light' ? '☀' : '◐';
  $('#btn-theme').title = `Theme: ${t} (click to change)`;
}

// ---- updates: one quiet nudge when the startup check finds something; the version chip carries the rest
let nudged = '';
function updateToast() {
  const u = S.state.update;
  if (u.phase === 'available' && u.quiet && nudged !== u.info?.latest) { nudged = u.info.latest; toast(`Version ${u.info.latest} is available. Click the version number to update.`); }
}

// ---- scan progress strip --------------------------------------------------------------------------------------
let lastRunning = false;
const tabName = (t) => (t === 'tv' ? 'TV Shows' : 'Movies');
// A tool (Fetch info, FEL check, export) uses the same strip when no scan is running.
const TOOL_NAMES = { fetch: 'Fetch info', fel: 'FEL / MEL check', csv: 'CSV export', html: 'HTML export', artwork: 'Artwork', doctor: 'PlexDoctor' };
let toolShown = false;
function toolBar() {
  const t = S.state.tool, bar = $('#syncbar');
  if (!t || S.state.scan.running) return;
  const fill = bar.querySelector('.syncbar-fill'), txt = bar.querySelector('.syncbar-text');
  if (t.running) {
    toolShown = true; bar.hidden = false; bar.classList.remove('fail'); bar.classList.toggle('indeterminate', !t.pct);
    fill.style.width = `${t.pct || 0}%`;
    txt.textContent = `${TOOL_NAMES[t.kind] || 'Working'} \u00b7 ${t.pct ? t.pct + '% \u00b7 ' : ''}${t.text || ''}`;
  } else if (toolShown) {
    toolShown = false;
    bar.classList.remove('indeterminate'); bar.classList.toggle('fail', !!t.error); fill.style.width = '100%';
    txt.textContent = t.error ? `${TOOL_NAMES[t.kind]} failed \u00b7 ${t.error}` : t.cancelled ? `${TOOL_NAMES[t.kind]} stopped` : `${TOOL_NAMES[t.kind]} \u00b7 ${t.summary || 'done'}`;
    if (t.path) toast(`Saved: ${t.path}`, S.state.host ? { label: 'Show in folder', fn: () => bridge.request('folder.show', { path: t.path }).catch((e) => toast(e.message)) } : null);
    else toast(txt.textContent);
    setTimeout(() => { if (!S.state.scan.running && !(S.state.tool && S.state.tool.running)) bar.hidden = true; }, 6000);
  }
}
// MediaInfo reading files (Compare brightness) uses the same strip when no scan or tool is running, naming the title
let miShown = false;
function miBar() {
  const m = S.state.miRun, bar = $('#syncbar');
  if (!m || S.state.scan.running || (S.state.tool && S.state.tool.running)) return;
  const fill = bar.querySelector('.syncbar-fill'), txt = bar.querySelector('.syncbar-text');
  if (m.running) {
    miShown = true; bar.hidden = false; bar.classList.remove('fail'); bar.classList.toggle('indeterminate', !m.pct);
    fill.style.width = `${m.pct || 0}%`;
    const count = m.total ? `${(m.n || 0).toLocaleString('en-US')} of ${m.total.toLocaleString('en-US')}` : '';
    txt.textContent = ['MediaInfo', m.pct ? m.pct + '%' : '', count, m.title ? `Reading ${m.title}` : ''].filter(Boolean).join(' \u00b7 ');
  } else if (miShown) {
    miShown = false;
    bar.classList.remove('indeterminate'); bar.classList.toggle('fail', !!m.error); fill.style.width = '100%';
    const extra = [m.unreachable ? `${m.unreachable} not reachable` : '', m.failed ? `${m.failed} could not be read` : ''].filter(Boolean).join(', ');
    txt.textContent = m.error ? `MediaInfo failed \u00b7 ${m.error}` : m.cancelled ? 'MediaInfo stopped' : `MediaInfo \u00b7 ${m.read || 0} read${m.skipped ? `, ${m.skipped} unchanged` : ''}${extra ? `, ${extra}` : ''}`;
    setTimeout(() => { if (!S.state.scan.running && !(S.state.tool && S.state.tool.running) && !S.state.miRun?.running) bar.hidden = true; }, 6000);
  }
}
function syncBar() {
  const bar = $('#syncbar'), sc = S.state.scan;
  const fill = bar.querySelector('.syncbar-fill'), txt = bar.querySelector('.syncbar-text');
  if (sc.running) {
    bar.hidden = false; bar.classList.remove('fail');
    bar.classList.toggle('indeterminate', !sc.pct);
    fill.style.width = `${sc.pct || 0}%`;
    txt.textContent = `Scanning ${tabName(sc.tab)} from Plex · ${sc.pct ? sc.pct + '% · ' : ''}${sc.text || ''}`;
  } else if (lastRunning) {
    const r = sc.result || {};
    bar.classList.remove('indeterminate'); bar.classList.toggle('fail', !!r.error);
    fill.style.width = '100%';
    txt.textContent = r.cancelled ? 'Scan stopped' : r.error ? `Scan failed · ${r.error}` : `Scan finished · ${r.count} ${r.tab === 'tv' ? 'episodes' : 'titles'}${r.new ? ` · ${r.new} new` : ''}`;
    toast(txt.textContent);
    setTimeout(() => { if (!S.state.scan.running) bar.hidden = true; }, 6000);
  }
  lastRunning = !!sc.running;
}

// Live status: a library has nothing live, so it says what the open library is doing; it is still the pause switch.
function liveStatus() {
  const el = $('#live-status');
  const tab = currentTab(), sc = S.state.scan, c = S.state.counts[tab];
  const halted = !!S.state.halted;
  const err = S.state.libs[tab].status === 'error' ? S.state.libs[tab].error : '';
  el.className = `live-status np-live ${err && !halted ? 'err' : ''} ${halted ? 'halted' : ''}`;
  el.setAttribute('aria-pressed', halted ? 'true' : 'false');
  const when = c && c.when ? Date.parse(c.when.replace(' ', 'T')) : 0;
  el.textContent = halted ? 'Paused' : sc.running ? `Scanning${sc.pct ? ' ' + sc.pct + '%' : '...'}` : err ? 'Problem' : when ? `Scanned ${ago(when)}` : 'Not scanned yet';
  el.title = halted ? 'All data traffic is paused. Click to resume.' : `${err ? `${err}\n` : ''}Click to pause all data traffic`;
}
function navCounts() {
  for (const t of S.TABS) {
    const L = S.state.libs[t], n = L.status === 'ready' ? (t === 'tv' ? new Set(L.rows.map((r) => r.Show || r.Title)).size : L.rows.length) : 0;
    $(`#count-${t}`).textContent = n ? n.toLocaleString() : '';
  }
}

// secret: five clicks on the brand within 3 seconds opens the traffic panel; otherwise it goes home
let clicks = [];
$('#brand').addEventListener('click', () => {
  const now = Date.now();
  clicks = clicks.filter((t) => now - t < 3000).concat(now);
  if (clicks.length >= 5) { clicks = []; openTraffic(); } else if (clicks.length === 1) location.hash = '#/';
});

$('#btn-theme').addEventListener('click', () => {
  const order = ['system', 'light', 'dark'];
  const next = order[(order.indexOf(S.state.settings.theme) + 1) % 3];
  S.saveSettings({ theme: next });
});
// Back: the page's own history (every view is a #/ route). Also Alt+Left and the mouse's back button.
let navDepth = 0;
window.addEventListener('hashchange', () => { navDepth++; });
const goBack = () => { if (navDepth > 0) { navDepth -= 2; history.back(); } else location.hash = '#/'; };
$('#btn-fwd').addEventListener('click', () => history.forward());
document.addEventListener('keydown', (e) => { if (e.altKey && e.key === 'ArrowRight') { e.preventDefault(); history.forward(); } });
window.addEventListener('mouseup', (e) => { if (e.button === 4) { e.preventDefault(); history.forward(); } });
$('#btn-back').addEventListener('click', goBack);
document.addEventListener('keydown', (e) => { if (e.altKey && e.key === 'ArrowLeft') { e.preventDefault(); goBack(); } });
window.addEventListener('mouseup', (e) => { if (e.button === 3) { e.preventDefault(); goBack(); } });
$('#btn-settings').addEventListener('click', () => openSettings());
// Live status doubles as a pause switch: one click stops every data request until clicked again.
$('#live-status').addEventListener('click', () => (S.state.halted ? S.resumeTraffic() : S.stopTraffic()).catch((e) => toast(e.message)));
$('#btn-version').addEventListener('click', openUpdate);

// Kill switch (DashLauncher): a bar until the person resumes.
function haltBar() {
  const b = $('#haltbar');
  b.hidden = !S.state.halted;
  if (!S.state.halted) { b.replaceChildren(); return; }
  b.replaceChildren(h('span', null, 'Data traffic stopped. Nothing is fetched from Plex or the internet until you resume.'),
    h('button', { class: 'btn primary', type: 'button', onclick: () => S.resumeTraffic().catch((e) => toast(e.message)) }, 'Resume'));
}
// Drop-in update (standalone): a zip saved into the updates folder.
function dropBar() {
  const b = $('#dropbar'), d = S.state.dropped;
  b.hidden = !d;
  if (!d) { b.replaceChildren(); return; }
  b.replaceChildren(h('span', null, `${d.file} (v${d.version}) is in the updates folder.`),
    h('button', { class: 'btn primary', type: 'button', onclick: () => { S.stageDropped(); openUpdate(); } }, 'Install'),
    h('button', { class: 'btn', type: 'button', onclick: () => S.dismissDropped() }, 'Not now'));
}

function versionChip() {
  const b = $('#btn-version'), u = S.state.update;
  b.textContent = S.state.version ? `v${S.state.version}` : '';
  b.hidden = !S.state.version;
  b.classList.toggle('has-update', S.updateReady());
  b.title = u.phase === 'available' ? `Version ${u.info?.latest} is available` : u.phase === 'staged' ? 'Update downloaded: click to install' : 'Check for updates';
}
// Refresh = scan the open library from its server (what "refresh" means for a library). Only when asked.
async function scanNow() {
  const b = $('#btn-refresh');
  if (S.state.scan.running) { toast('A scan is already running.'); return; }
  const srv = S.serverFor(currentTab());
  if (!srv.ready) { toast(`Add your ${srv.name} server in Settings > Servers first.`); openSettings('plex'); return; }
  b.classList.add('spin');
  try { await S.startScan(currentTab()); } catch (e) { toast(e.message); b.classList.remove('spin'); }
}
$('#btn-refresh').addEventListener('click', scanNow);
document.addEventListener('keydown', (e) => { if (e.key === 'F5') { e.preventDefault(); scanNow(); } });

// Search: filters the open library (title, show, genre, cast, studio, director, year, collection).
$('#psearch').addEventListener('input', (e) => {
  clearTimeout(qTimer);
  qTimer = setTimeout(() => { qTimer = 0; setQuery(e.target.value, { typing: true }); }, 160);
});
// A search that names the other kind ("90s sitcoms", "tv shows", "films") opens that tab.
export function setQuery(q, { typing = false } = {}) {
  S.state.query = String(q || '').trim();
  if (!typing) $('#psearch').value = S.state.query;     // never rewrite the box while you type (it would eat spaces)
  focusQueryTab();
}
function focusQueryTab(tell = true) {
  const tab = currentTab(), hint = S.state.query ? parse(S.state.query, S.state.libs[tab], S.state.collections).tab : '';
  if (hint && hint !== tab && S.state.libs[hint].status === 'ready') { location.hash = `#/${hint}`; return; }
  if (tell) S.notify('query');
}
document.addEventListener('keydown', (e) => {
  if (e.key === '/' && !e.target.closest('input,textarea,select')) { e.preventDefault(); $('#psearch').focus(); }
});
$('#btn-filter').addEventListener('click', () => openAdvanced(currentTab(), setQuery));

// ---- content width: full, a preset (the width a 16:9 / 21:9 / 32:9 screen of this height would have) or custom ----
const frame = $('#frame');
function contentWidth() {
  const st = S.state.settings, W = window.innerWidth;
  if (st.customWidth && st.contentWidth > 0) return Math.min(st.contentWidth, W);
  const r = { '16:9': 16 / 9, '21:9': 21 / 9, '32:9': 32 / 9 }[st.widthPreset];
  return r ? Math.min(Math.round(window.innerHeight * r), W) : 0;
}
function applyWidth() {
  const w = contentWidth();
  document.documentElement.style.setProperty('--content-w', w ? `${w}px` : '100%');
  frame.querySelectorAll('.wgrip').forEach((g) => { g.hidden = !S.state.settings.customWidth; });
}
window.addEventListener('resize', applyWidth);
// Invisible grips at both edges of the content: drag either one and both sides move (the content stays centred).
frame.addEventListener('mousedown', (e) => {
  const g = e.target.closest('.wgrip'); if (!g || e.button !== 0) return;
  e.preventDefault();
  const x0 = e.clientX, w0 = frame.getBoundingClientRect().width, sign = g.dataset.side === 'right' ? 1 : -1;
  g.classList.add('drag'); document.body.classList.add('dragging');
  let w = w0;
  const move = (m) => {
    w = Math.max(480, Math.min(window.innerWidth, Math.round(w0 + 2 * sign * (m.clientX - x0))));
    document.documentElement.style.setProperty('--content-w', `${w}px`);
  };
  const up = () => {
    document.removeEventListener('mousemove', move); document.removeEventListener('mouseup', up);
    g.classList.remove('drag'); document.body.classList.remove('dragging');
    S.saveSettings({ contentWidth: w >= window.innerWidth - 2 ? 0 : w });
  };
  document.addEventListener('mousemove', move); document.addEventListener('mouseup', up);
});
frame.addEventListener('dblclick', (e) => { if (e.target.closest('.wgrip')) S.saveSettings({ contentWidth: 0 }); });

// ---- poster size (50% to 200%), each view its own: Movies posters; TV posters, Clear logos, Banners ----
// (Settings > Artwork > Reset to Defaults puts them all back to 100%.)
const pop = $('#sizepop'), range = $('#size-range');
export const SCALE_KEYS = ['posterScale', 'tvScale', 'clearScale', 'bannerScale'];
const scaleKey = () => {
  if (currentTab() !== 'tv') return 'posterScale';
  const v = S.state.settings.tvView;
  return v === 'clear' ? 'clearScale' : v === 'banners' ? 'bannerScale' : 'tvScale';
};
const SIZED = { movies: ['posters'], tv: ['posters', 'clear', 'banners'] };
function applyPosterScale(v) {
  document.documentElement.style.setProperty('--poster-scale', String((v || 100) / 100));
  $('#size-val').textContent = `${v || 100}%`; range.value = String(v || 100);
}
function sizeButton() {
  const tab = currentTab(), sized = SIZED[tab].includes(S.state.settings[`${tab}View`] || 'posters') && !location.hash.match(/^#\/tv\/./);
  $('#btn-size').hidden = !sized;
  $('#btn-size').title = ({ clearScale: 'Clear logo size', bannerScale: 'Banner size' })[scaleKey()] || 'Poster size';
  if (!sized) pop.hidden = true;
  applyPosterScale(S.state.settings[scaleKey()]);
}
let sizeTimer = 0;
range.addEventListener('input', () => {
  applyPosterScale(+range.value);
  const k = scaleKey(); clearTimeout(sizeTimer); sizeTimer = setTimeout(() => S.saveSettings({ [k]: +range.value }), 300);
});
$('#size-reset').addEventListener('click', () => { applyPosterScale(100); S.saveSettings({ [scaleKey()]: 100 }); });
$('#btn-size').addEventListener('click', (e) => {
  if (!pop.hidden) { pop.hidden = true; return; }
  const r = e.currentTarget.getBoundingClientRect();
  pop.hidden = false;
  pop.style.top = `${r.bottom + 8}px`;
  pop.style.left = `${Math.max(8, Math.min(window.innerWidth - pop.offsetWidth - 8, r.left + r.width / 2 - pop.offsetWidth / 2))}px`;
  range.focus();
});
document.addEventListener('mousedown', (e) => { if (!pop.hidden && !pop.contains(e.target) && !e.target.closest('#btn-size')) pop.hidden = true; });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !pop.hidden) pop.hidden = true; });

S.subscribe((topics) => {
  if (topics.has('queryset')) { $('#psearch').value = S.state.query; focusQueryTab(false); }
  if (topics.has('settings')) { applyWidth(); sizeButton(); }
  if (topics.has('theme') || topics.has('settings')) themeIcon();
  if (topics.has('traffic')) { haltBar(); liveStatus(); }
  if (topics.has('dropped')) dropBar();
  if (topics.has('tool')) toolBar();
  if (topics.has('mediainfo')) miBar();
  if (topics.has('scan')) { syncBar(); liveStatus(); if (!S.state.scan.running) $('#btn-refresh').classList.remove('spin'); else $('#btn-refresh').classList.add('spin'); }
  if (topics.has('counts') || topics.has('library')) { liveStatus(); navCounts(); }
  if (topics.has('update')) { versionChip(); updateToast(); }
  current?.mod.update?.(topics, current.ctx);
});
setInterval(liveStatus, 30000);

window.addEventListener('hashchange', route);
S.init().then(() => {
  if (S.inLauncher()) $('#btn-theme').hidden = true;      // the launcher owns the theme
  haltBar(); dropBar();
  themeIcon(); applyWidth(); route(); versionChip(); syncBar();
  for (const t of S.TABS) S.loadLibrary(t);               // both libraries load once, from the saved scan (no network)
  S.loadMediaInfo();                                       // brightness MediaInfo read earlier (Compare)
  initDoctor();                                            // PlexDoctor's alert (a check-up that found issues)
  if (needsSetup()) openSetup();                           // first launch: pick Jellyfin or Plex and connect
  const n = S.state.update.note;
  if (n) toast(n.ok ? `Updated to v${n.to}.` : `The update to v${n.to} did not work (${n.reason || 'unknown reason'}). v${n.from} was restored.`);
}).catch((e) => {
  view.replaceChildren(h('div', { class: 'state' }, h('h2', null, 'Could not start'), h('p', null, e.message)));
});
void bridge;

// the pinned Movies / TV Shows row sits right under the top bar, whatever height the top bar has
{
  const chrome = document.getElementById('chrome');
  const setH = () => document.documentElement.style.setProperty('--chrome-h', chrome.getBoundingClientRect().height + 'px');
  try { new ResizeObserver(setH).observe(chrome); } catch (e) { addEventListener('resize', setH); }
  setH();
}
