# TinyLogic Weight Map (v1)

A static version of the interactive TinyLogic weight map that runs from any folder on any static
host. Here it is served by GitHub Pages at `ryanthecubfan.github.io/Ry-on-AI/playground/2026/11/tinylogic/weightmapdemo`
(the file is `weightmapdemo.html`; Pages serves it without the extension or a trailing slash).
`index.html` in this folder and `playground/2026/11/index.html` forward here and keep the query string.
Everything it loads uses relative paths, and nothing comes from claude.ai.

## Files

- `weightmapdemo.html`: the page. PostHog settings are in the marked block near the top.
- `data/weightmap-weights-every5-f16.bin.gz`: 1,101 snapshots x 3,662 weights, float16, gzipped
  (6,795,192 bytes, sha256 390be377...e120; unpacks to 8,063,724 bytes, sha256 b1e79fdd...c940).
- `data/weightmap-manifest-every5.json`: snapshot list, error curve, per-weight labels.
- `fonts/`: Inter, JetBrains Mono and Space Grotesk (latin, variable), self-hosted so the page makes
  no request to Google. Each is under the SIL Open Font License; the licenses sit beside them.

The page checks the first two bytes of the weights file, so it works whether the server sends the
`.gz` as-is or the browser unpacks it on the way in.

## Publishing on GitHub Pages

Pages serves this repo from the root of its main branch (`.nojekyll` at the root keeps Pages from
running Jekyll). Bump `PAGE_VERSION` and the `version` meta tag together when the page changes.

## Analytics (PostHog, US cloud)

PostHog loads only when `POSTHOG_KEY` holds a real `phc_` key. Settings used:
`persistence: 'memory'` (no cookies or localStorage from PostHog, so no cookie banner; each page
load counts as a new anonymous visitor), session recording and surveys off, autocapture, heatmaps and web vitals left to the PostHog project's settings
(all on in this project), pageleave on (gives time on page). The page itself keeps the last speed and
layout in localStorage as a convenience; that never leaves the browser.

Add `?debug` to the address to see every event in the browser console. A link from YouTube can
carry `?utm_source=youtube&utm_campaign=tinylogic` and PostHog records it on the page view.

Every event carries `page: tinylogic-weight-map` and `page_version`.

| Event | When | Properties |
|---|---|---|
| `$pageview` | PostHog loaded | (PostHog's own: referrer, UTM, browser, country) |
| `weightmap_loaded` | data unpacked and drawn | `load_ms`, `layout`, `speed` |
| `weightmap_load_failed` | data didn't load | `reason` |
| `weightmap_play` | Play (button or Space) | `from_update`, `restarted`, `speed`, `layout`, `input` |
| `weightmap_pause` | Pause | `at_update`, `from_update`, `speed`, `input` |
| `weightmap_speed_change` | speed menu or arrow keys | `from_speed`, `to_speed`, `while_playing`, `input` |
| `weightmap_scrub` | one drag on the timeline (press to release) | `from_update`, `to_update`, `drag_ms`, `while_playing` |
| `weightmap_step` | a run of steps in a row (ends after 1.2 s idle) | `steps`, `size`, `net_updates`, `from_update`, `to_update`, `input` |
| `weightmap_layout_toggle` | rectangle and layers switch | `to`, `at_update`, `while_playing`, `input` |
| `weightmap_help_open` | shortcuts panel opened | `input` |
| `weightmap_dot_pin` | a dot clicked and pinned | `weight`, `layer`, `kind`, `at_update` |
| `weightmap_progress` | playback first passes 25, 50, 75, 100% of the run | `percent`, `update`, `speed` |
| `weightmap_reached_end` | playback reaches update 5,500 | `from_update`, `speed`, `layout`, `played_seconds` |
| `weightmap_session_summary` | visitor leaves or hides the tab (once, by beacon) | counts of each action, `played_seconds`, `updates_played`, `max_update_played`, `reached_end`, `seconds_on_page`, `data_loaded`, `final_layout`, `final_speed` |

`input` is `button`, `key` or `select`. Progress counts playback only, since the page opens on the
last update.

## Testing

`/tools/test_standalone.js` (at the repo root) serves this folder from a local server, opens `weightmapdemo.html` as `/playground/2026/11/tinylogic/weightmapdemo`, loads
it in jsdom with PostHog's script swapped for a stub (nothing reaches PostHog), drives the controls
and prints every event. Needs `npm install jsdom@25.0.1`, then
`node test_standalone.js <folder holding playground/2026/11/tinylogic/>`. It checks logic, data loading and
events; it doesn't draw pixels, so look at the page in a real browser before publishing.
