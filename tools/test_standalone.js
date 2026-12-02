// Loads the standalone page in jsdom from a local server, stubs PostHog, drives the controls,
// and prints the events the page sent. Nothing reaches PostHog: its script URL is served a stub.
const http = require('http'), fs = require('fs'), path = require('path');
const { JSDOM, ResourceLoader, VirtualConsole } = require('jsdom');
const ROOT = process.argv[2];
const TYPES = { '.html': 'text/html', '.json': 'application/json', '.gz': 'application/gzip', '.woff2': 'font/woff2' };
const requested = [];
const srv = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html');
  requested.push(req.url);
  fs.readFile(p.endsWith(path.sep) ? p + 'index.html' : p, (e, b) => {
    if (e) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' }); res.end(b);
  });
});
const STUB = `window.posthog={init:function(k,c){this.key=k;this.config=c;window.__init={key:k,config:c};return this;},
 register:function(p){window.__super=p;}, capture:function(n,p,o){window.__events.push({name:n,props:p,opts:o,t:Date.now()});}};`;
const externals = [];
class Loader extends ResourceLoader {
  fetch(url, opts) {
    if (!url.startsWith('http://127.0.0.1')) {
      externals.push(url);
      if (/posthog\.com/.test(url)) return Promise.resolve(Buffer.from(STUB));
      return Promise.resolve(Buffer.from(''));
    }
    return super.fetch(url, opts);
  }
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
srv.listen(0, '127.0.0.1', async () => {
  const base = `http://127.0.0.1:${srv.address().port}/playground/2026/11/tinylogic/weightmapdemo`;
  const vc = new VirtualConsole(); const logs = [];
  vc.on('jsdomError', e => logs.push('jsdomError: ' + e.message));
  ['log', 'info', 'warn', 'error'].forEach(k => vc.on(k, (...a) => logs.push(k + ': ' + a.join(' '))));
  const html = fs.readFileSync(path.join(ROOT, 'playground/2026/11/tinylogic/weightmapdemo.html'), 'utf8');
  const dom = new JSDOM(html, {
    url: base, runScripts: 'dangerously', resources: new Loader(), pretendToBeVisual: true, virtualConsole: vc,
    beforeParse(w) {
      w.__events = [];
      w.fetch = (u, o) => fetch(new URL(u, w.location.href), o);
      w.Response = Response; w.Blob = Blob; w.DecompressionStream = DecompressionStream;
      w.ResizeObserver = class { observe() {} };
      w.matchMedia = () => ({ matches: false, addEventListener() {} });
      const noop = new Proxy(function () {}, { get: (t, k) => k === 'measureText' ? () => ({ width: 10 }) : noop, apply: () => undefined, set: () => true });
      w.HTMLCanvasElement.prototype.getContext = function () { return noop; };
      w.HTMLElement.prototype.getBoundingClientRect = function () { return { left: 0, top: 0, width: 1920, height: 1080, right: 1920, bottom: 1080 }; };
      Object.defineProperty(w.HTMLElement.prototype, 'clientWidth', { get() { return 1920; } });
      Object.defineProperty(w.HTMLElement.prototype, 'clientHeight', { get() { return 1080; } });
    }
  });
  const w = dom.window, d = w.document, $ = id => d.getElementById(id);
  const ev = (el, type, init) => el.dispatchEvent(new w.MouseEvent(type, Object.assign({ bubbles: true, cancelable: true }, init)));
  const key = (k, o) => w.dispatchEvent(new w.KeyboardEvent('keydown', Object.assign({ key: k, bubbles: true, cancelable: true }, o)));
  const names = () => w.__events.map(e => e.name);
  const state = () => `update ${$('upd-n').textContent}, ${$('acc-n').textContent} of 970 right (${$('acc-pct').textContent})`;
  for (let i = 0; i < 100 && !names().includes('weightmap_loaded'); i++) await sleep(100);
  console.log('loaded:', names().includes('weightmap_loaded'), '|', state());
  console.log('error overlay hidden:', $('error').hidden, '| loading overlay hidden:', $('loading').hidden);
  $('play').click(); await sleep(150);
  console.log('after play from end (restarts at 0):', state(), '| label', $('play-label').textContent);
  await sleep(1000);
  console.log('after 1 s at 1x:', state());
  const sel = $('rate'); sel.value = '6'; sel.dispatchEvent(new w.Event('change', { bubbles: true }));
  for (let i = 0; i < 60 && !names().includes('weightmap_reached_end'); i++) await sleep(100);
  console.log('reached end:', names().includes('weightmap_reached_end'), '|', state(), '| label', $('play-label').textContent);
  const sc = $('time');
  ev(sc, 'pointerdown', { clientX: 960, button: 0 }); ev(sc, 'pointermove', { clientX: 600 }); ev(sc, 'pointermove', { clientX: 200 }); ev(sc, 'pointerup', { clientX: 200 });
  console.log('after one drag to x=200:', state());
  $('fwd-10').click(); $('fwd-10').click(); $('fwd-10').click(); key('ArrowRight'); key('ArrowRight');
  await sleep(1500);
  console.log('after 3x +10 and 2x right arrow:', state());
  key(' '); await sleep(300); key(' ');
  key('Enter'); key('?'); key('ArrowUp'); key('ArrowDown');
  ev($('map'), 'click', { clientX: 194.8, clientY: 139.6 });
  console.log('pinned tip shows:', !$('tip').hidden, '|', $('tip-conn').textContent);
  w.dispatchEvent(new w.Event('pagehide'));
  await sleep(100);
  console.log('\nscript tags pointing outside:', externals);
  console.log('init:', JSON.stringify(w.__init), '\nsuper props:', JSON.stringify(w.__super));
  console.log('\nevents:');
  w.__events.forEach(e => console.log(' ', e.name, JSON.stringify(e.props), e.opts ? JSON.stringify(e.opts) : ''));
  console.log('\nrequests to the local server:', requested.join(' '));
  console.log('\npage console / errors:', logs.length ? logs : 'none');
  dom.window.close(); srv.close(); process.exit(0);
});
