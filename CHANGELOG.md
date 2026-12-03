# Changelog

## Unreleased

## 0.27.3

**Redesign**
- Search Radarr is bigger: 88% of the window's height (the release list scrolls under fixed column headings) and 55-75% of the poster view's width, following the width presets and your custom width.
- The Movies / TV Shows row (Collections, Tools, sort and views) stays pinned under the top bar while you scroll; with Glass it is frosted so it stays readable.

## 0.27.2

**Bug/Fix**
- Radarr no longer says it is busy: searches, sending a release and testing run side by side, and closing Search Radarr stops waiting for its search.
- Search Radarr keeps a movie's results for 25 minutes, so opening it again is instant (Search again asks the indexers fresh).
- A status line in Search Radarr and a bottom-left pill say what Radarr is doing and for how long.

## 0.27.1

**Bug/Fix**
- Search Radarr shows one row per release again: on Windows PowerShell 5.1 every release was squeezed into a single row with empty columns, and the header did not name Radarr's file quality.

## 0.27.0

**Feature**
- Radarr connector: a new Settings > Connectors tab for your Radarr server (address and API key, stored encrypted; Test checks it). Sonarr comes later.
- Search Radarr on a movie's card (next to Fetch info): runs Radarr's interactive search for that movie and lists the releases like Radarr does (source, age, title, indexer, size, peers, language, quality, score), with Radarr's rejections marked and a filter. Pick one and it is sent to Radarr, which downloads and imports it. Only contacted when you ask.

**Bug/Fix**
- Save as picture now keeps the card's background artwork.
- The "Saved" message stays 5 seconds; click it to open the pictures folder with the new PNG selected (cards and infographics).

## 0.26.0

**Feature**
- Glass: when DashLauncher's Glass setting is on (Windows 11 Acrylic), MMLM turns see-through over the blurred desktop. Cards and dialogs are frosted; the top bar, navigation bar, grids, scan progress and update window get the strongest frost; text, posters and badges stay solid. Only inside DashLauncher, never on its own.

**Bug/Fix**
- TV search by picture quality: a show's tile, grid row, episode count and sorting now use only the episodes that match the search (so "4k" no longer shows "mixed").
- TV tiles show the resolution and HDR most of a show's episodes have.
- TV Sort By adds Resolution, HDR, Size, Episodes, Video bitrate and Rating. Resolution and HDR put shows that are entirely that quality first.
- New search words: hdr10 and hlg.

## 0.25.0

**Feature**
- Infographics: pictures made from your library, saved as PNGs in Pictures\Modern Media Library Manager.
  - From a movie card (Infographic): Stat sheet, Box office run (from a pasted run), Tech spec, Story card (9:16, in the poster's colours or plain dark), Reception, and Actor career and Actor profile for anyone in its cast.
  - From Compare (Infographic): Head to head for the two movies, or the left collection's pictures in Collection mode.
  - From Manage collections (Infographic): Timeline, Ranked (by Rotten Tomatoes, Metacritic, IMDb, audience or an average), Box office (optionally adjusted for inflation), Your collection, Watch order (story order set by hand and kept per collection) and Critics vs audiences.
  - From Stats (Infographics): top-grossing actors of a year, how they ranked over six years, and critics vs audiences across the library.
  - Actor and top-grossing pictures use the cast lists of the movies in your library; where Rotten Tomatoes has no audience score, the IMDb rating stands in.

## 0.24.0

**Feature**
- Nature becomes the Overgrown log frame: a mossy log border with vines; on the skull bar the bar is a mossy log.
- Blood becomes Fresh and glossy: thick, shiny drips and a glossy river of blood on the skull bar. On Auto, a horror movie gets Blood.
- The Blood theme's skull is Drenched: stained red, capped in blood and dripping gobs of it.
- The Nature theme's skull is the Tribal mask, with a glowing eye whose colour, size and intensity are in Settings > Versus.
- Every other theme now has a skull of its own on the skull bar:
  - Fire: Inferno (engulfed in flame that grows as the bar fills, with jets of fire, glowing teeth, dripping lava, embers and a jet from the eye near the end) or Molten (pick in Settings).
  - Water: Coral reef - coral, an anemone and shells; every 10 to 15 seconds a fish swims out of the eye and the jaw snaps it up.
  - Lightning: Storm-charged - veins full of racing pulses; the charge builds for 20 seconds while the skull shakes, then discharges and sits charred and smoking for 7 seconds.
  - Souls of the Damned: Fel-possessed - over 20 seconds it is engulfed in fel fire, grows demon horns and a floating crown of fel fire, its eyes leave flame trails; it holds the form for 10 seconds, then resets.
  - Poster colours: Neon glass or Painted, in the poster's colours.
- Fire and Souls of the Damned skull bars are now flamethrower jets, and the Lightning bar crackles with arcs of different sizes.
- New skull settings in Settings > Versus > Skull bar: Aura, Eye glow and Effects (each with a colour wheel, a hex box or the theme's own colour, plus intensity and size) and Embers (amount and intensity).

## 0.23.0

**Feature**
- Box office runs: paste a weekend-by-weekend, week-by-week or country-by-country table into a movie card (Box office runs > Paste box office). MMLM works out the columns, shows a preview, and keeps the figures on this PC; the first weekend can fill the opening weekend used by Compare. Nothing is fetched from any site.
- Water theme: rain on glass over the poster - beads build up and heavier drops run down, sweeping up beads and leaving streaks.

**Bug/Fix**
- Fetch info only asks OMDb about movies missing a Rotten Tomatoes critics score, Metacritic score or domestic box office, and not again within 30 days for one OMDb has already answered, so a full run no longer burns through the 1,000-a-day limit.

## 0.22.0

**Feature**
- Souls of the Damned is redone: a swarm of tiny screaming skulls snakes round the poster's border, hands claw out from behind its edges and green ooze drips down the sides, all in the fel fire. The old ghosts are gone.
- New Settings > Versus > Souls of the Damned section: Skulls (12 to 128), Hands (0 to 48), Clawing speed, Size variety (up to 60%) and Drips (up to 30% more).
- On this theme the poster Intensity slider now widens the border up to 2.5 times.

## 0.21.0

**Feature**
- New Blood poster theme: thick red drips run off the frame and now and then a red wave snakes round the border; on the skull bar, blood drips off the bar.
- Spectral is redone as Souls of the Damned: bright green fel fire licks up the frame, wailing ghosts rise off it and a ghoul's face flares in the flames now and then; the skull bar burns green.

## 0.20.0

**Feature**
- Versus skull bar: each side's bar runs from the middle out to its score, drawn in that side's theme (flames, water waves and bubbles, spectral wisps, lightning bolts, vines and falling leaves), with one flaming skull at its tip facing outward.
- Eight skull looks (Bone, Charred, Engulfed, Bone ablaze, Cracked glass dark and light, Day of the Dead light and dark) and ten glowing tattoos, chosen in Settings > Versus, plus an Effect radius slider.
- The effects draw faster: glows are drawn once and reused, the number of sparks is capped, and drawing stops when the bar is off screen or the window is hidden.

## 0.18.1

**Bug/Fix**
- The Metrics window is wide enough that it no longer needs a sideways scroll bar.
- Settings > Compare > MediaInfo no longer shows "null"; when MediaInfo is missing it shows numbered setup steps with a copyable install command, and the path map has a Check again button that shows whether an example file is found.

## 0.18.0

**Feature**
- Settings > Data > Traffic details lists TMDB, OMDb and the IMDb ratings file with their last result and, when one failed, the reason the service gave.

**Bug/Fix**
- OMDb's daily limit was reported as a rejected key; it is now reported as the limit.
- When OMDb fails, the title keeps what TMDB found instead of failing, and the run summary says why OMDb was skipped.

## 0.17.0

**Feature**
- Settings > Data > Traffic details shows how many OMDb requests Fetch info has made today, against the free key's limit of about 1,000 a day.
- A movie's card has a Fetch info link next to Save as picture, to fetch info for just that movie.

## 0.16.0

**Feature**
- Plex scans are much faster: requests go several at a time with bigger batches, posters download in parallel, no cache file is written per title, and each title's details are worked out by compiled code. A first scan that is cut off carries on where it stopped.
- Settings > Servers > Copy timings shows how long each stage of the last scan took.
- Settings > Compare: choose up to 8 scored metrics (box office, reviews, video and audio bitrate, max and average brightness), with runtime and file size as free information rows; also reachable from the new Metrics button.
- MediaInfo reads brightness (MaxCLL / MaxFALL) from movie files with the MediaInfo already on the PC, for the two compared movies or the whole movie library, with a server-to-local path map.
- Fun mode turns Compare into Versus: a burning VS in your own colours with embers, a skull bar that fills as each side wins metrics, and an effects table to set the size and intensity of every glow, with a reset.
- Versus poster themes: Fire (real animated flames), Water, Spectral, Lightning and Nature; Auto picks one from the poster's colours.

**Redesign**
- Compare's default look is plain for sharing: no effects, and a 'Comparison' title in place of the VS.

**Bug/Fix**
- The settings tabs wrap onto a second row instead of running off the window.

**Housekeeping**
- Test screenshots that were shipping in the app folder were removed.
- Added the scan speed plan document and new tests for scan results, timings and MediaInfo.

## 0.15.2

**Bug/Fix**
- TV series view: the season strip, Cast & Crew and Related Shows scroll with the mouse wheel and by click-and-drag; the season being shown starts in view.

## 0.15.1

**Bug/Fix**
- Settings > PlexDoctor: the Compact / Verbose buttons no longer stretch across the whole row.
- The PlexDoctor alert follows the light / dark theme, so its Later button is readable in dark mode.

## 0.15.0

**Feature**
- Jellyfin support: Movies and TV Shows can each be read from Plex or Jellyfin (Settings > Servers), with artwork and a Test button.
- First launch: a popup asks whether you use Jellyfin or Plex, then connects to it and scans your library.
- The series view works for Jellyfin shows: season posters, episode stills, cast and similar shows.

**Housekeeping**
- MMLM now talks to the media server through one layer (step 1 of Jellyfin support); no visible change.

## 0.14.0

**Feature**
- Poster size is remembered per view: Movies posters, TV posters, Clear logos and Banners each keep their own size.
- Settings > Artwork: Reset to Defaults puts every poster size back to 100%.

## 0.13.2

**Bug/Fix**
- The launcher's About page now lists every outside source Fetch info uses (TMDB, OMDb, IMDb ratings file).
- PlexDoctor's schedule is off by default; turning one on asks you to confirm first.

## 0.13.1

**Bug/Fix**
- DashLauncher refused to load the module after v0.13.0: a data source name in dash.json was over 80 characters. Shortened, and the tests now check dash.json the way the launcher does.

## 0.13.0

**Feature**
- PlexDoctor (Settings > PlexDoctor): a read-only check-up of your Plex library, weekly, every 2 weeks or monthly (or Run check-up now). Finds unreadable files, unmatched or likely wrong matches, gaps in a season, missing posters, duplicates, AV1 files the Shield can't play and (optional) missing English subtitles. Compact or Verbose reports; a toast when it finds issues, a green check when it doesn't.
- Poster size works per tab, and in TV Shows also sizes the Clear and Banners views.

## 0.12.0

**Feature**
- TV Shows: a new Clear view with each show's clear logo; views now run Posters, Clear, Banners, Grid, Dashboard (Dashboard always last).
- TV Shows: Fetch info looks up whether each show is Ongoing or Ended (TMDB, your key); the series view shows Status above Seasons and an Ended block after the seasons.

**Bug/Fix**
- Closing a show now returns to the view it was opened from instead of Posters.
- Clicking the empty parts of the top bar now also closes the series view.

## 0.11.0

**Feature**
- Settings > Artwork: a Refresh artwork button fetches every ticked picture again from Plex (after changing banners, logos or backgrounds there).

**Bug/Fix**
- Cropped TV banners and clear logos saved by v0.10.0 are now replaced by themselves.

## 0.10.1

**Bug/Fix**
- TV banners and clear logos were cropped; they now keep their full shape (banners at 1000x185) and are fetched again once.

## 0.10.0

**Feature**
- Settings > Artwork: clear logos instead of title text, and background art behind cards, the series view and Compare (from your own Plex server, opt-in).
- TV Shows: a new Banners view (Plex banners when ticked in Settings > Artwork; background art and logo stand in otherwise).
- Box office adjusted for inflation (2024 dollars): shown on cards, as sorts, Grid columns and search fields (boxadj), and as an Adjust for inflation checkbox in Compare.

**Bug/Fix**
- Compare: titles with no box office or Metacritic now say so, with Fetch info for just those titles; the Opening weekend row only shows when there is a value.

## 0.9.0

**Feature**
- Compare (Movies): two movies head to head on box office and critics, with a video-game VS and themed poster borders.
- Compare collections: totals and averages for each side, then a #1 vs #1 tournament by worldwide gross (up to 10 rounds).
- Settings > Fun: border effect for each side (Auto, Fire, Lightning, Specter, Poster colours, Off), animation level, VS style and the rules.

## 0.8.0

**Feature**
- Collections: separate lists for Movies and TV Shows.
- Collection mode: tick titles with a + on the posters (or the grid's first column), name the collection and press Done.
- Search: several filters separated by semicolons (4k; genre:action; 90s), all must match.

**Bug/Fix**
- Clearing the search and switching tabs straight away could bring the old search back.

## 0.7.1

**Redesign**
- TV series view: one rounded card with a gap below it; arrows instead of scroll bars on the season strip, cast and related shows; a click beside the card goes back to the posters.

## 0.7.0

**Feature**
- Movie posters show the Rotten Tomatoes critics score (tomato or splat) and the Metacritic score on its coloured square instead of the IMDb star; movie cards always list Metacritic, or say it has not been fetched yet.

**Bug/Fix**
- The search box deleted a space as soon as it was typed.

**Redesign**
- TV series view: rounded corners on the posters, episode stills, related shows and the season strip.

## 0.6.0

**Feature**
- New page: each tab has Posters, Grid and Dashboard; pick a sort again to reverse it; a poster size slider (up to 200%); width presets 16:9 / 21:9 / 32:9 or a custom width dragged at the edges.
- Search: field searches (res:4k genre:action year:1990-1999 rating>8), everyday phrases (90s sitcoms, 4k atmos, highly rated thrillers, unwatched), a line showing how it was read, and an Advanced search panel.
- Collections in the new page (shared with the window app): pick one, add titles or shows from their cards, rule collections from a search, searchable by name.
- TV series view: a Plex-style page per show with a gradient from the season poster, episode stills with watched marks, cast and related shows (from your Plex server, saved after the first open).
- Tools in the new page: Fetch info (with a warning; keys in Settings), FEL/MEL check (also optional during Plex scans), CSV export and the standalone HTML dashboard; All details on every card.
- Your own dashboards: charts over any field (bars, columns, donut, big number, top titles), with suggestions and per-chart filters; the Dashboard follows the search box.

**Bug/Fix**
- Metacritic, Rotten Tomatoes, box office and hand-typed values were missing in the new page after its scans.

## 0.5.0

**Feature**
- The new page (Start-MMLM.bat): Movies and TV Shows as poster walls or grids, the TV grid as Show > Season > Episode, title and show cards (save a card as a picture), Stats with click-to-filter charts, search, Sort By, pause switch and settings. It reads the libraries your scans saved and shares the window app's settings and token.
- Ready for DashLauncher: dash.json and a dash backend (scan, badge for new titles, traffic counters, kill switch, updates). The same page runs as the launcher's Media tab once it is listed there.

**Redesign**
- The page uses the shared dash look and navigation bar, in light and dark.

**Housekeeping**
- Data logic moved into modules (MMLM.Library, MMLM.Plex, MMLM.Fetch) and the C# helper into src/Mmlm.Native.cs; the window app works as before.
- Errors in the new page's backend go to a log file; headless tests for the backend and the page.

## 0.4.0

**Feature**
- Updater uses the same design as the dash modules: it backs up, installs, restarts, and puts the old version back if the new one does not start.
- Drop-in updates: save the release zip (and its .sha256) into the updates folder next to the app and it offers to install it, for when the repository is private.

**Housekeeping**
- VERSION file; release zips get a .sha256 beside them (SHA256SUMS.txt is still published so older copies can update).

## 0.3.1

**Bug/Fix**
- Sort by dropdown showed an empty highlight instead of the chosen sort; its label no longer overlaps it.

## 0.3.0

**Feature**
- Sort By for Movies (title, date added, release date, RT critics, Metacritic, box office, runtime) and for the TV Shows page (title, first aired, date added, genre, seasons).
- Metacritic Metascore (from OMDb via Fetch info), shown as a green / yellow / red square with the score in the grid, detail view and dashboard card.

**Bug/Fix**
- Start-up freeze: the compiled helper is kept between launches and the last scan loads after the window has appeared.

**Housekeeping**
- File and folder paths are no longer shown in any view, the dashboard card, saved HTML or CSV export.

## 0.2.0

**Feature**
- Movies / TV Shows tabs above the header. Scan scans the tab you are on and keeps the other tab's titles; the other tab stays usable during a scan.
- TV Shows (Plex): poster wall with one tile per show, and a Show > Season > Episode grid (collapsed by default, Expand all / Collapse all, its own filter).
- Opens on the last scan of each tab without contacting Plex; Scan only re-reads items that changed in Plex.
- Clicking a movie in Poster view opens its card (with Export Card to PNG).

**Bug/Fix**
- Large Plex libraries: scan progress no longer stalls, and posters are fetched once per show instead of once per episode.
- Faster grid and detail list on large libraries.

**Redesign**
- The TV Shows posters and grid are an HTML page inside the app (new file: tv-template.html).
- Update window: Check for updates and Close sit side by side in the centre.
