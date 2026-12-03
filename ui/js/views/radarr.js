// Search Radarr (a movie's card): Radarr's own interactive search for that movie, shown the way Radarr shows it, and the
// release you pick is sent back to Radarr, which downloads and imports it. Only your own Radarr server is contacted, and
// only when you open this. Settings > Connectors has the address and key.
import * as S from '../store.js';
import * as bridge from '../bridge.js';
import { h } from '../util.js';
import { fmtSize } from '../common.js';
import { overlay } from './settings.js';

const age = (r) => (r.ageHours < 24 ? `${Math.max(1, Math.round(r.ageHours))} h` : r.age < 60 ? `${r.age} d` : r.age < 730 ? `${Math.round(r.age / 30.4)} mo` : `${(r.age / 365).toFixed(1)} y`);
const peers = (r) => (r.protocol === 'torrent' && r.seeders != null ? `${r.seeders} / ${r.leechers ?? 0}` : '');
const COLS = [
  ['protocol', 'Source', (r) => r.protocol, (a, b) => a.protocol.localeCompare(b.protocol)],
  ['age', 'Age', age, (a, b) => a.ageHours - b.ageHours],
  ['title', 'Title', (r) => r.title, (a, b) => a.title.localeCompare(b.title)],
  ['indexer', 'Indexer', (r) => r.indexer, (a, b) => a.indexer.localeCompare(b.indexer)],
  ['size', 'Size', (r) => (r.size > 0 ? fmtSize(r.size / 1073741824) : ''), (a, b) => b.size - a.size],
  ['peers', 'Peers', peers, (a, b) => (b.seeders ?? -1) - (a.seeders ?? -1)],
  ['languages', 'Language', (r) => (r.languages || []).join(', '), (a, b) => String(a.languages).localeCompare(String(b.languages))],
  ['quality', 'Quality', (r) => r.quality, (a, b) => b.resolution - a.resolution || a.quality.localeCompare(b.quality)],
  ['score', 'Score', (r) => (r.customFormatScore ? (r.customFormatScore > 0 ? '+' : '') + r.customFormatScore : '0'), (a, b) => b.customFormatScore - a.customFormatScore],
];
// Radarr's own ranking first: approved releases, then custom format score, quality and seeders
const radarrOrder = (a, b) => (a.rejected - b.rejected) || (b.customFormatScore - a.customFormatScore) || (b.resolution - a.resolution) || ((b.seeders ?? 0) - (a.seeders ?? 0));

export function openRadarr(r, toast = S.toast) {
  if (!S.radarrReady()) { toast('Add your Radarr server in Settings > Connectors first.'); return; }
  const st = { movie: undefined, rel: [], sort: '', rev: false, hideRej: false, filter: '', sent: new Set(), busy: false, err: '', t0: Date.now(), confirm: '', cached: -1 };
  const name = `${r.Title}${r.Year > 0 ? ` (${r.Year})` : ''}`;
  let offEv = null, timer = 0, sizeObs = null, offResize = null;
  overlay((close) => {
    const head = h('div', { class: 'rd-head' }), tools = h('div', { class: 'rd-tools' }), body = h('div', { class: 'rd-body' });
    const status = () => {
      const m = st.movie;
      // the status line: what MMLM and Radarr are doing right now, so a wait never looks like nothing is happening
      const secs = Math.round((Date.now() - st.t0) / 1000);
      const line = st.err ? '' : m === undefined ? `Radarr is searching its indexers for this movie... ${secs} s (the same search as Radarr's Interactive Search; slow indexers make it slow)`
        : st.busy ? `Sending ${st.pending ? st.pending.title : 'the release'} to Radarr...`
        : st.cached >= 0 ? `These are the results from ${st.cached < 60 ? 'under a minute' : Math.round(st.cached / 60) + ' min'} ago (kept 25 minutes).` : '';
      head.replaceChildren(h('div', null, h('h2', null, `Search Radarr: ${name}`),
        h('small', null, m === undefined || m === null ? '' : [m.hasFile ? `Radarr has ${m.file || 'a file'}` : 'Radarr has no file yet', m.profile ? `profile: ${m.profile}` : '', m.monitored ? 'monitored' : 'not monitored'].filter(Boolean).join(' · ')),
        line ? h('div', { class: `rd-status${m === undefined || st.busy ? ' on' : ''}`, role: 'status' }, line) : null),
        h('div', { class: 'rd-btns' }, m !== undefined && !st.busy ? h('button', { class: 'btn', type: 'button', title: "Ask Radarr's indexers again", onclick: () => start(true) }, 'Search again') : null,
          h('button', { class: 'btn', type: 'button', onclick: close }, 'Close')));
    };
    const rows = () => {
      let list = st.rel.filter((x) => !(st.hideRej && x.rejected));
      const f = st.filter.trim().toLowerCase();
      if (f) list = list.filter((x) => `${x.title} ${x.indexer} ${x.quality} ${(x.customFormats || []).join(' ')} ${(x.languages || []).join(' ')}`.toLowerCase().includes(f));
      const c = COLS.find((x) => x[0] === st.sort);
      list = list.slice().sort(c ? c[3] : radarrOrder);
      if (c && st.rev) list.reverse();
      return list;
    };
    const send = (x) => {
      if (st.busy) return;
      st.busy = true; st.confirm = ''; paint();
      bridge.request('radarr.grab', { rid: r.Rid, guid: x.guid, indexerId: x.indexerId, title: name }).catch((e) => { st.busy = false; toast(e.message); paint(); });
      st.pending = x;
    };
    const paint = () => {
      status();
      if (st.err) { tools.replaceChildren(); body.replaceChildren(h('div', { class: 'state' }, h('p', null, st.err), h('button', { class: 'btn', type: 'button', onclick: start }, 'Try again'))); return; }
      if (st.movie === undefined) { tools.replaceChildren(); body.replaceChildren(h('div', { class: 'rd-wait' }, h('div', { class: 'rd-bar' }, h('i')))); return; }
      if (st.movie === null) { tools.replaceChildren(); body.replaceChildren(h('div', { class: 'state' }, h('p', null, 'Radarr does not have this movie.'), h('small', null, 'Add it in Radarr first, then search again here.'))); return; }
      const list = rows(), nRej = st.rel.filter((x) => x.rejected).length;
      tools.replaceChildren(
        h('input', { type: 'search', placeholder: 'Filter: 2160p, remux, atmos, indexer...', value: st.filter, 'aria-label': 'Filter releases', oninput: (e) => { st.filter = e.target.value; paintTable(); } }),
        h('label', null, h('input', { type: 'checkbox', checked: st.hideRej ? true : null, onchange: (e) => { st.hideRej = e.target.checked; paintTable(); } }), ` Hide the ${nRej} Radarr rejected`),
        h('small', { class: 'rd-count' }, ''));
      paintTable();
    };
    const paintTable = () => {
      const list = rows();
      const cnt = tools.querySelector('.rd-count'); if (cnt) cnt.textContent = `${list.length} of ${st.rel.length} releases`;
      if (!st.rel.length) { body.replaceChildren(h('div', { class: 'state' }, h('p', null, 'Radarr\'s indexers found nothing for this movie.'))); return; }
      const th = (c) => h('th', { class: st.sort === c[0] ? 'on' : '', onclick: () => { if (st.sort === c[0]) { if (st.rev) { st.sort = ''; st.rev = false; } else st.rev = true; } else { st.sort = c[0]; st.rev = false; } paintTable(); } }, c[1], st.sort === c[0] ? (st.rev ? ' ↑' : ' ↓') : '');
      const tr = (x) => {
        const sent = st.sent.has(x.guid), conf = st.confirm === x.guid;
        const verdict = x.rejected ? h('span', { class: 'rd-rej', title: (x.rejections || []).join('\n') }, '⚠') : h('span', { class: 'rd-ok', title: 'Radarr would take this one' }, '✓');
        const btn = sent ? h('span', { class: 'rd-sent' }, 'Sent ✓')
          : h('button', { class: `btn${conf ? ' primary' : ''}`, type: 'button', disabled: st.busy || x.downloadAllowed === false ? true : null, title: x.rejected ? 'Radarr rejected this:\n' + (x.rejections || []).join('\n') : 'Send this release to Radarr to download',
            onclick: () => { if (conf) send(x); else { st.confirm = x.guid; paintTable(); } } }, conf ? (x.rejected ? 'Send anyway?' : 'Send to Radarr?') : 'Download');
        return h('tr', { class: x.rejected ? 'rej' : '' }, h('td', null, verdict),
          ...COLS.map((c) => h('td', { class: `c-${c[0]}`, title: c[0] === 'title' ? x.title : c[0] === 'score' ? (x.customFormats || []).join(', ') : null }, c[2](x))),
          h('td', null, btn));
      };
      body.replaceChildren(h('div', { class: 'rd-wrap' }, h('table', { class: 'tbl rd-tbl' }, h('thead', null, h('tr', null, h('th', null, ''), ...COLS.map(th), h('th', null, ''))), h('tbody', null, ...list.map(tr)))));
    };
    const start = (refresh) => {
      st.movie = undefined; st.rel = []; st.err = ''; st.cached = -1; st.t0 = Date.now(); paint();
      clearInterval(timer); timer = setInterval(() => { if (st.movie === undefined && !st.err) status(); else clearInterval(timer); }, 1000);
      bridge.request('radarr.search', { rid: r.Rid, tmdb: r.TMDBID || '', imdb: r.IMDBID || '', title: name, refresh: !!refresh }).catch((e) => { st.err = e.message; paint(); });
    };
    offEv = bridge.on('radarr', (d) => {
      if (d.rid !== r.Rid) return;
      if (d.op === 'search') {
        st.cached = d.cachedSecs ?? -1;
        if (!d.ok) st.err = d.error; else { st.movie = d.movie || null; st.rel = (d.releases || []).map((x) => ({ ...x, languages: x.languages || [], customFormats: x.customFormats || [], rejections: x.rejections || [] })); }
        paint();
      }
      if (d.op === 'grab') {
        st.busy = false;
        const x = st.pending; st.pending = null;
        if (d.ok && x) { st.sent.add(x.guid); toast(`Sent to Radarr: ${x.title}. Radarr will download and import it.`); }
        else toast(`Radarr did not take it: ${d.error}`);
        paint();
      }
    });
    start();
    const box = h('div', { class: 'rd' }, head, tools, body);
    // the window's width follows the poster view's (full, a preset or your custom width): 75% of a narrow view, easing
    // to 55% of a very wide one, never narrower than 900 px nor wider than the window
    const frame = document.getElementById('frame');
    const fit = () => {
      const host = box.closest('.rd-host'); if (!host) return;
      const pv = (frame && frame.getBoundingClientRect().width) || window.innerWidth, max = window.innerWidth - 32;
      const pct = 0.75 - 0.20 * Math.min(1, Math.max(0, (pv - 1400) / 1400));
      host.style.width = Math.round(Math.min(max, Math.max(Math.min(900, max), pv * pct))) + 'px';
    };
    sizeObs = new ResizeObserver(fit); if (frame) sizeObs.observe(frame);
    window.addEventListener('resize', fit); offResize = () => window.removeEventListener('resize', fit);
    requestAnimationFrame(fit);
    return box;
  }, 'rd-host', () => {
    offEv?.(); clearInterval(timer); sizeObs?.disconnect(); offResize?.();
    // closing while Radarr is still searching: stop waiting for it, so the next search is not held up
    if (st.movie === undefined && !st.err) bridge.request('radarr.cancel', { rid: r.Rid }).catch(() => {});
  });
}
