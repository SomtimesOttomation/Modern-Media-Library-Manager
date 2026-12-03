// End-to-end test of the page against the real backend (no WebView2): tests/host-pipe.ps1 runs modules\MMLM.Host.psm1,
// Playwright's Chromium shows ui\ with a stand-in for window.chrome.webview, and tests/plex-mock.py plays Plex.
// Run: python3 tests/plex-mock.py &  then  LOCALAPPDATA=<scratch> MMLM_HOST_TEST_TOKEN=tok node tests/page-e2e.js <pwsh> <out-dir>
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const path = require('path'), fs = require('fs');
const root = path.resolve(__dirname, '..'), [pwsh = 'pwsh', outDir = '.'] = process.argv.slice(2);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png' };
let fails = 0; const check = (ok, text) => { console.log(`  ${ok ? 'ok  ' : 'FAIL'}  ${text}`); if (!ok) fails++; };

(async () => { let page = null; try { await run(); } catch (e) { console.log('FAIL  ' + e.message.split('\n')[0]); if (globalThis.__page) await globalThis.__page.screenshot({ path: path.join(outDir, 'e2e-fail.png') }); process.exit(1); } })();
async function run() {
  const data = path.join(process.env.LOCALAPPDATA, 'Modern-Media-Library-Manager');
  fs.mkdirSync(data, { recursive: true });
  fs.rmSync(path.join(data, 'Library'), { recursive: true, force: true }); fs.rmSync(path.join(data, 'Dashboard'), { recursive: true, force: true });
  fs.writeFileSync(path.join(data, 'settings.json'), JSON.stringify({ PlexUrl: 'http://127.0.0.1:32499', PlexTokenProtected: 'x' }));
  const host = spawn(pwsh, ['-NoProfile', '-File', path.join(__dirname, 'host-pipe.ps1')], { env: process.env });
  let page = null, cache = '', buf = '';
  void page;
  const early = [];
  host.stdout.on('data', (d) => {
    buf += d; let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
      if (line.startsWith('CACHE ')) cache = line.slice(6);
      else if (line.startsWith('POST ')) { const j = line.slice(5); if (process.env.E2E_TRACE && !j.includes('"rows"')) console.log('  <- ' + j.slice(0, 160)); if (page) page.evaluate((m) => window.__deliver(m), j).catch(() => {}); else early.push(j); }
      else if (line) console.log('host:', line);
    }
  });
  host.stderr.on('data', (d) => console.log('host err:', String(d).trim()));
  while (!cache) await new Promise((r) => setTimeout(r, 100));

  const b = await chromium.launch();
  page = await b.newPage({ viewport: { width: 1400, height: 900 } }); globalThis.__page = page;
  const errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await page.exposeFunction('__hostSend', (m) => { if (process.env.E2E_TRACE) console.log('  -> ' + m.slice(0, 160)); host.stdin.write(m + '\n'); });
  await page.addInitScript(() => {
    const ls = [];
    window.__deliver = (j) => ls.forEach((fn) => fn({ data: JSON.parse(j) }));
    window.chrome = { webview: { postMessage: (m) => window.__hostSend(JSON.stringify(m)), addEventListener: (t, fn) => ls.push(fn) } };
  });
  await page.route(/^https:\/\/mmlm\.(ui|cache)\//, (route) => {
    const u = new URL(route.request().url()), base = u.host === 'mmlm.ui' ? path.join(root, 'ui') : cache;
    const f = path.join(base, decodeURIComponent(u.pathname));
    if (!f.startsWith(base) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: '' });
    route.fulfill({ status: 200, body: fs.readFileSync(f), contentType: types[path.extname(f)] || 'application/octet-stream' });
  });
  await page.goto('https://mmlm.ui/index.html');
  await page.waitForTimeout(1500);
  check(await page.isVisible('text=No Movies yet'), 'an empty library offers a scan');
  await page.click('text=Scan Movies from Plex');
  await page.waitForSelector('.wall .pc', { timeout: 30000 });
  check((await page.$$('.wall .pc')).length === 7, 'the scan fills the poster wall (7 movies)');
  await page.waitForTimeout(400);
  const img = await page.$eval('.wall .pc img', (i) => i.complete && i.naturalWidth > 0).catch(() => false);
  check(img, 'posters load from the cache folder');
  check(await page.isVisible('text=Scan finished'), 'the scan strip reports the end of the scan');
  await page.screenshot({ path: path.join(outDir, 'e2e-movies.png') });
  await page.click('.wall .pc');
  check(await page.isVisible('.sheet h2'), 'a poster opens its card');
  const html = await page.content();
  check(!/[A-Z]:\\|\/library\/parts|FullPath/.test(html), 'no file paths on the page');
  await page.keyboard.press('Escape');
  // infographics: every layout opened from a movie card draws, and one saves as a picture
  await page.click('.wall .pc'); await page.click('.sheet [data-ig]'); await page.waitForTimeout(400);
  for (const t of ['Stat sheet', 'Box office run', 'Tech spec', 'Story card', 'Reception', 'Actor career', 'Actor profile']) {
    await page.click(`.ig-lays button:has-text("${t}")`); await page.waitForTimeout(150);
    check(await page.isVisible('.ig-stage .ig'), `Infographic: ${t} draws`);
  }
  await page.click('.ig-lays button:has-text("Stat sheet")'); await page.waitForTimeout(150);
  await page.click('.ig-top button:has-text("Save as picture")'); await page.waitForTimeout(2500);
  check(await page.isVisible('text=Saved:'), 'Infographic: Save as picture saves a PNG');
  check(await page.isVisible('.toast.toast-click:has-text("click to show in folder")'), 'Saved message can be clicked to show the picture in its folder');
  check(await page.evaluate(async () => {
    // a same-origin picture standing in for the card's artwork (the cache server's pictures are another origin here)
    const C = await import('/js/views/card.js'), cv = document.createElement('canvas'); cv.width = 2400; cv.height = 1350; cv.getContext('2d').fillRect(0, 0, 50, 50);
    const url = URL.createObjectURL(await new Promise((ok) => cv.toBlob(ok, 'image/png')));
    const d = document.createElement('div'); d.style.backgroundImage = `linear-gradient(red, blue), url("${url}")`;
    await C.inlineBackgrounds(d); return /url\("data:image/.test(d.style.backgroundImage) && /linear-gradient/.test(d.style.backgroundImage);
  }), 'Save as picture: background artwork is put into the picture');
  await page.screenshot({ path: path.join(outDir, 'e2e-infographic.png') });
  await page.click('.ig-top button:has-text("Close")'); await page.waitForTimeout(200);
  await page.click('#nav a[data-route="tv"]');
  await page.waitForTimeout(500);
  await page.click('#btn-refresh');
  await page.waitForSelector('.wall .pc', { timeout: 30000 });
  check((await page.$$('.wall .pc')).length === 2, 'F5 / refresh scans TV: one tile per show (2 shows)');
  check((await page.$$eval('.wall .pc .badges .b', (x) => x.map((e) => e.textContent))).includes('1080p'), 'TV tiles show the resolution most episodes have');
  await page.fill('#psearch', '4k'); await page.waitForTimeout(700);
  check(await page.isVisible('text=Nothing matches'), 'TV search "4k" finds no shows when every episode is 1080p');
  await page.fill('#psearch', '1080p'); await page.waitForTimeout(700);
  check((await page.$$('.wall .pc')).length === 2, 'TV search "1080p" finds both shows');
  await page.click('.sortbtn button[aria-haspopup="menu"] >> nth=-1'); await page.waitForTimeout(200);
  check(await page.isVisible('.sortmenu button:has-text("Resolution")') && await page.isVisible('.sortmenu button:has-text("HDR")'), 'TV Sort By has Resolution and HDR');
  await page.click('.sortmenu button:has-text("Resolution")'); await page.waitForTimeout(300);
  await page.fill('#psearch', ''); await page.waitForTimeout(500);
  // Radarr (Settings > Connectors; Search Radarr), against tests\radarr-mock.py on port 7879
  await page.click('#btn-settings'); await page.click('.settings-tabs button:has-text("Connectors")'); await page.waitForTimeout(200);
  await page.fill('input[aria-label="Radarr address"]', 'http://127.0.0.1:7879'); await page.fill('input[aria-label="Radarr API key"]', 'abcdef0123456789abcdef0123456789');
  await page.click('.settings-body button:has-text("Save")'); await page.waitForTimeout(500);
  await page.click('.settings-body button:has-text("Test")'); await page.waitForSelector('text=Connected to Radarr', { timeout: 15000 }).catch(() => {});
  check(await page.isVisible('text=Connected to Radarr 5.14'), 'Connectors: Radarr saves and tests');
  await page.click('.settings-host button:has-text("Done")'); await page.waitForTimeout(200);
  const openRd = () => page.evaluate(async () => { const m = await import('/js/views/radarr.js'); m.openRadarr({ Rid: 'p:radarr-test', Title: 'Movie', Year: 2015, TMDBID: '101' }); });
  // close while Radarr is still searching, then search again at once: no "busy" refusal
  await openRd(); await page.waitForTimeout(600);
  check(await page.isVisible('.rd-status:has-text("searching its indexers")') && await page.isVisible('.radarr-status:has-text("searching for Movie (2015)")'), 'Search Radarr: the wait says what Radarr is doing, in the window and bottom-left');
  await page.click('.rd-head button:has-text("Close")'); await page.waitForTimeout(400);
  await openRd(); await page.waitForTimeout(300);
  check(!(await page.isVisible('text=still searching')), 'Search Radarr: closing a search early frees it for the next one');
  await page.waitForSelector('.rd-tbl tbody tr', { timeout: 20000 }).catch(() => {});
  check((await page.$$('.rd-tbl tbody tr')).length === 4 && await page.isVisible('.rd-head >> text=Radarr has Bluray-1080p'), 'Search Radarr: the interactive search lists the releases and Radarr\'s copy');
  await page.screenshot({ path: path.join(outDir, 'e2e-radarr.png') });
  const rdSize = await page.evaluate(() => { const h = document.querySelector('.rd-host').getBoundingClientRect(), f = document.getElementById('frame').getBoundingClientRect(); return { k: h.width / f.width, w: h.width, tall: h.height / window.innerHeight }; });
  check(((rdSize.k >= 0.549 && rdSize.k <= 0.751) || rdSize.w === 900) && rdSize.tall >= 0.8, `Search Radarr: 55-75% of the poster view wide and tall (${Math.round(rdSize.k * 100)}%, ${Math.round(rdSize.tall * 100)}% high)`);
  await page.evaluate(() => document.documentElement.style.setProperty('--content-w', '1300px')); await page.waitForTimeout(300);
  const rdCustom = await page.evaluate(() => [document.querySelector('.rd-host').getBoundingClientRect().width, document.getElementById('frame').getBoundingClientRect().width]);
  check(Math.abs(rdCustom[0] - rdCustom[1] * 0.75) < 2, `Search Radarr: follows a custom poster-view width (${Math.round(rdCustom[0])} of ${Math.round(rdCustom[1])} px)`);
  await page.evaluate(() => document.documentElement.style.removeProperty('--content-w'));
  check((await page.$$('.rd-tbl .rd-rej')).length === 2, 'Search Radarr: rejected releases are marked, with Radarr\'s reasons');
  await page.click('label:has-text("Radarr rejected") input'); await page.waitForTimeout(150);
  check((await page.$$('.rd-tbl tbody tr')).length === 2, 'Search Radarr: hide the rejected releases');
  await page.click('.rd-tbl tbody tr >> nth=0 >> button:has-text("Download")'); await page.click('.rd-tbl tbody tr >> nth=0 >> button:has-text("Send to Radarr?")');
  await page.waitForSelector('.rd-sent', { timeout: 15000 }).catch(() => {});
  const grabs = await (await fetch('http://127.0.0.1:7879/test/grabs')).json();
  check(await page.isVisible('.rd-sent') && grabs.some((g) => g.guid === 'g-2160-remux' && g.indexerId === 1), 'Search Radarr: the picked release is sent to Radarr (guid and indexer)');
  await page.click('.rd-head button:has-text("Close")'); await page.waitForTimeout(200);
  await openRd(); await page.waitForSelector('.rd-tbl tbody tr', { timeout: 3000 }).catch(() => {});
  check(await page.isVisible('.rd-status:has-text("results from")') || (await page.$$('.rd-tbl tbody tr')).length === 4, 'Search Radarr: opening it again shows the last search at once');
  await page.click('.rd-head button:has-text("Close")'); await page.waitForTimeout(200);
  // Glass: only inside DashLauncher with glass on; the page goes transparent, posters stay solid
  const glass = await page.evaluate(async () => {
    const S = await import('/js/store.js'), de = document.documentElement, out = {};
    S.state.hostGlass = true; S.applyTheme(); out.standalone = 'glass' in de.dataset;
    const mode = S.state.hostMode; S.state.hostMode = 'launcher'; S.applyTheme();
    out.on = de.dataset.glass === '1'; out.bg = getComputedStyle(document.body).backgroundColor; out.poster = getComputedStyle(document.querySelector('.pimg')).backgroundColor;
    de.style.background = 'repeating-linear-gradient(45deg,#e8553a 0 40px,#2b6fd6 40px 80px,#f2c14e 80px 120px)';
    return { ...out, mode };
  });
  check(!glass.standalone && glass.on && /rgba\(0, 0, 0, 0\)|transparent/.test(glass.bg) && !/rgba\(.*, 0\)$/.test(glass.poster), 'Glass: set only in the launcher; page transparent, posters solid');
  await page.screenshot({ path: path.join(outDir, 'e2e-glass.png') });
  await page.evaluate(() => { document.documentElement.dataset.theme = 'dark'; }); await page.click('.seg button:has-text("Grid")'); await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(outDir, 'e2e-glass-dark.png') });
  await page.click('.seg button:has-text("Posters")'); await page.waitForTimeout(300);
  await page.evaluate(async (mode) => { const S = await import('/js/store.js'); S.state.hostGlass = false; S.state.hostMode = mode; S.applyTheme(); document.documentElement.style.background = ''; }, glass.mode);
  check(await page.evaluate(() => !('glass' in document.documentElement.dataset)), 'Glass: turned off again when the launcher sends glass false');
  await page.click('.seg button:has-text("Grid")');
  await page.click('.xall');
  check((await page.$$('tr.ep')).length === 10, 'Expand all shows every episode in the grid');
  await page.screenshot({ path: path.join(outDir, 'e2e-tvgrid.png') });
  await page.click('#live-status');
  await page.waitForTimeout(500);
  check(await page.isVisible('#haltbar button:has-text("Resume")'), 'the live status button pauses traffic');
  await page.click('#btn-refresh'); await page.waitForTimeout(400);
  check(await page.isVisible('text=paused'), 'no scan while paused');
  await page.click('#haltbar button:has-text("Resume")'); await page.waitForTimeout(400);
  check(await page.isHidden('#haltbar'), 'Resume clears the pause');
  await page.click('#nav a[data-route="movies"]'); await page.waitForTimeout(800);
  await page.click('.lib-tools .seg button:has-text("Compare")'); await page.waitForTimeout(1500);
  check((await page.$$('.cmp-poster')).length === 2 && (await page.$$('.cmp-poster[data-fx]')).length === 0 && await page.isVisible('.cmp-exec') && await page.isVisible('.cmp-banner'), 'Compare: two movies side by side in the plain look (no effects, no VS)');
  check(await page.isVisible('.cmp-metrics') && (await page.textContent('.cmp-metrics')).includes('of 8'), 'Compare: the Metrics button shows how many are chosen');
  await page.click('.cmp-metrics'); await page.waitForSelector('.met');
  check((await page.textContent('.met-count')).includes('7 of 8'), 'Metrics: the default is the box office and review rows');
  await page.locator('.met-item', { hasText: 'Video bitrate' }).first().click();
  check((await page.textContent('.met-count')).includes('8 of 8') && (await page.$$('.met-item.off')).length > 0, 'Metrics: the 8th pick greys out the rest');
  check(!(await page.locator('.met-item', { hasText: 'Runtime' }).first().evaluate((e) => e.classList.contains('off'))), 'Metrics: runtime and file size stay free');
  await page.click('.met-foot .btn.primary'); await page.waitForTimeout(600);
  check((await page.$$eval('.cmp-panel h2', (x) => x.map((e) => e.textContent))).some((t) => /file/i.test(t)), 'Compare: a File panel appears for video bitrate');
  await page.click('.cmp-metrics'); await page.click('.met-foot .btn:has-text("Reset")'); await page.click('.met-foot .btn.primary'); await page.waitForTimeout(400);
  await page.click('#btn-settings'); await page.click('.settings-tabs button:has-text("Compare")'); await page.waitForTimeout(400);
  check(!(await page.isVisible('.settings-tabs button:has-text("Fun")')), 'Settings: no Fun tab until Fun mode is on');
  await page.click('.fun-chk input'); await page.waitForTimeout(400);
  check(await page.isVisible('.settings-tabs button.tab-hot:has-text("Versus")'), 'Settings: Fun mode adds the Versus tab, glowing while it is new');
  await page.click('.settings-tabs button:has-text("Versus")'); await page.waitForTimeout(300);
  check(!(await page.$('.settings-tabs button.tab-hot')) && await page.isVisible('.fx-tune'), 'Versus: opening it stops the glow; the effects table is there');
  await page.$eval('input[aria-label="Skulls size"]', (e) => { e.value = '100'; e.dispatchEvent(new Event('change', { bubbles: true })); }); await page.waitForTimeout(300);
  check((await page.$eval('input[aria-label="Skulls size"]', (e) => e.value)) === '100', 'Versus: an effect size saves');
  await page.click('button:has-text("Reset effects to defaults")'); await page.waitForTimeout(300);
  check((await page.$eval('input[aria-label="Skulls size"]', (e) => e.value)) === '50', 'Versus: Reset effects puts it back');
  await page.keyboard.press('Escape'); await page.waitForTimeout(1200);
  check((await page.$$('.cmp-poster[data-fx]')).length === 2 && await page.isVisible('.cmp-vs'), 'Compare in Fun mode: themed borders and the VS');
  check(await page.isVisible('.cmp-vs.vs-fire') && await page.isVisible('.sk-bar'), 'Compare in Fun mode: the burning VS and the skull bar');
  await page.waitForTimeout(600);
  check((await page.$$('.sk-skull')).length === 2 && (await page.$$('.sk-bar canvas')).length === 2, 'Skull bar: one skull per side, drawn over the elemental bars');
  check(await page.$eval('.sk-bar canvas:last-of-type', (c) => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; for (let i = 3; i < d.length; i += 4) if (d[i]) return true; return false; }), 'Skull bar: the themed skulls are drawn on the canvas');
  await page.click('#btn-settings'); await page.click('.settings-tabs button:has-text("Versus")'); await page.waitForTimeout(300);
  await page.selectOption('select[aria-label="Fire skull"]', 'molten'); await page.waitForTimeout(300);
  check((await page.$eval('select[aria-label="Fire skull"]', (e) => e.value)) === 'molten' && await page.isVisible('input[aria-label="Effects colour as hex"]'), 'Versus: the themed skull picks and their aura, eye glow and effects settings are there');
  await page.$eval('input[aria-label="Aura colour as hex"]', (e) => { e.value = '22aaff'; e.dispatchEvent(new Event('change', { bubbles: true })); }); await page.waitForTimeout(300);
  check((await page.$eval('input[aria-label="Aura colour as hex"]', (e) => e.value)) === '#22aaff' && !(await page.$eval('input[aria-label="Aura: use each theme\'s own colour"]', (e) => e.checked)), 'Versus: a typed aura hex saves and turns off the theme colour');
  for (const i of [0, 1]) { await page.locator('.fx-opt[title="Off"]').nth(i).click(); await page.waitForTimeout(300); }
  await page.waitForTimeout(300);
  await page.selectOption('select[aria-label="Skull look"]', 'sugardark'); await page.waitForTimeout(300);
  await page.$eval('input[aria-label="Tattoo"]', (e) => { e.value = '3'; e.dispatchEvent(new Event('change', { bubbles: true })); }); await page.waitForTimeout(300);
  check((await page.textContent('.sk-set')).includes('Pentagram'), 'Versus: the tattoo slider names the tattoo');
  await page.keyboard.press('Escape'); await page.waitForTimeout(1200);
  check(await page.$eval('.sk-skull svg', (e) => e.style.transform.includes('scaleX(-1)')), 'Skull bar: with the theme off, the left skull faces left (outward)');
  check((await page.$eval('.sk-skull', (e) => e.innerHTML)).includes('#ff4fa3') && (await page.$eval('.sk-skull', (e) => e.innerHTML)).includes('L22.1,24.7'), 'Skull bar: the chosen skull look and tattoo are drawn');
  await page.screenshot({ path: path.join(outDir, 'e2e-skullbar.png') });
  await page.click('.cmp-tools button:has-text("Collection vs")'); await page.waitForTimeout(500);
  check(await page.isVisible('.cmp-tour') || await page.isVisible('.cmp .state'), 'Collection vs collection opens (tournament, or a note when there are not two collections)');
  await page.click('.lib-tools .seg button:has-text("Posters")'); await page.waitForTimeout(500);
  await page.goto('https://mmlm.ui/index.html#/stats');
  await page.waitForTimeout(1500);
  check(await page.isVisible('.kpi'), 'Stats opens after a reload (library read back from the cache)');
  await page.click('.dashstrip button:has-text("Infographics")'); await page.waitForTimeout(400);
  for (const t of ['Top-grossing actors', 'Actors over the years', 'Critics vs audiences']) { await page.click(`.ig-lays button:has-text("${t}")`); await page.waitForTimeout(150); check(await page.isVisible('.ig-stage .ig'), `Infographic (library): ${t} draws`); }
  await page.click('.ig-top button:has-text("Close")');
  check(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await b.close();
  host.stdin.end();
  console.log(`Done: ${fails} problem(s).`);
  process.exit(fails ? 1 : 0);
}
