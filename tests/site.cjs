const fs = require('node:fs');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const html = fs.readFileSync('index.html', 'utf8');
const script = fs.readFileSync('script.js', 'utf8');
const css = fs.readFileSync('style.css', 'utf8') + fs.readFileSync('journey.css', 'utf8');
const refs = [...html.matchAll(/(?:src|srcset|href)="([^"]+)"/g), ...css.matchAll(/url\((.*?)\)/g)]
  .map((x) => x[1].replace(/^['"]|['"]$/g, ''))
  .filter((f) => !f.startsWith('http') && !f.startsWith('#'));
for (const file of refs) assert.ok(fs.existsSync(file), file);
const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((x) => x[1]);
assert.equal(ids.length, new Set(ids).size);
for (const [, id] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.includes(id), id);
const items = [...html.matchAll(/data-id="([^"]+)"/g)].map(([, id]) => ({
  id,
  name: id[0].toUpperCase() + id.slice(1),
}));
for (const item of items) assert.ok(fs.existsSync('assets/menu/' + item.id + '.webp'));
assert.equal(items.length, 5);
for (const name of [...items.map((x) => x.id), 'jagung', 'popcorn-2', 'popcorn-3', 'dapur'])
  assert.ok(fs.existsSync('assets/tour/' + name + '.webp'));
for (const name of ['world.js', 'mesh-worker.js', 'sore.mp3', 'THREE-LICENSE.txt'])
  assert.ok(fs.existsSync('assets/tour/' + name));
const number = html.match(/class="chat round"\s+href="([^"]+)"/)[1];
assert.equal(number, 'https://wa.me/6287813248376');
const mapLinks = [...html.matchAll(/class="(?:directions|map-preview)"\s+href="([^"]+)"/g)];
assert.equal(mapLinks.length, 2);
for (const [, href] of mapLinks) assert.equal(href, 'https://maps.app.goo.gl/jPxMKCNa1mhjT5ff6');
assert.match(html, /<template id="google-map">\s*<iframe/);
assert.ok(html.includes('https://www.openstreetmap.org/copyright'));
assert.match(fs.readFileSync('assets/scene/pelamunan.svg', 'utf8'), /-6\.0763029, 106\.1242841/);
assert.ok(html.includes('0x2e418bc0f3e21863%3A0x1bd637f3829eac19'));
assert.doesNotMatch(html, /ilustrasi|testimoni|galeri|FAQ/i);
for (const link of html.matchAll(/href="(https:\/\/wa.me\/[^"]+)"/g)) assert.equal(link[1], number);
assert.deepEqual(
  items.map((item) => item.id),
  ['rempeyek', 'rengginang', 'donat', 'popcorn', 'odading']
);
assert.match(html, /<audio[^>]+preload="none"/);
assert.ok(!html.includes('src="assets/tour/world.js"'));
const totalSize = (files) => files.reduce((total, path) => total + fs.statSync(path).size, 0);
const fonts = new Set(refs.filter((file) => file.endsWith('.woff2')));
assert.ok(totalSize([...fonts]) <= 75000, 'Font budget exceeded');
for (const [variant, budget] of [
  ['-sm', 115000],
  ['', 225000],
]) {
  const images = ['assets/menu/rempeyek', 'assets/scene/meja'].map((name) => name + variant + '.webp');
  assert.ok(totalSize(images) <= budget, 'Hero image budget exceeded');
}
assert.ok(html.includes('data-dish="' + items[0].id + '"'));
assert.ok(!html.includes('src="tray-worker.js"'));
assert.ok(fs.existsSync('tray-worker.js'));
// Drive the worker with a fake graphics context. Pixel output is checked
// in a browser, while the frame scheduler can be tested deterministically.
function testTrayWorker() {
  let frame,
    onLoss,
    draws = 0,
    now = 0;
  const replies = [];
  const self = { postMessage: (value) => replies.push(value) };
  const gl = new Proxy(
    {
      getProgramParameter: () => true,
      drawElements: () => draws++,
    },
    { get: (target, key) => target[key] ?? (() => {}) }
  );
  vm.runInNewContext(fs.readFileSync('tray-worker.js', 'utf8'), {
    self,
    requestAnimationFrame(callback) {
      assert.equal(frame, undefined, 'Only one tray frame should be pending');
      frame = callback;
      return 1;
    },
  });
  const send = (type, data = {}) => self.onmessage({ data: { type, ...data } });
  const tick = () => {
    const callback = frame;
    frame = undefined;
    callback((now += 16));
  };
  send('init', { canvas: { getContext: () => null } });
  assert.equal(replies.pop(), 'fallback');
  send('init', {
    economy: true,
    canvas: {
      getContext: () => gl,
      addEventListener(name, callback) {
        if (name === 'webglcontextlost') onLoss = callback;
      },
    },
  });
  send('size', { size: 460 });
  send('dish', { id: 'rempeyek', image: { close() {} } });
  assert.equal(frame, undefined, 'The invisible tray should not render');
  const pose = (show) => send('pose', { show, phase: 0, value: 0 });
  pose(true);
  tick();
  assert.equal(replies.pop(), 'ready');
  assert.equal(draws, 1);
  assert.equal(frame, undefined, 'The resting tray should not loop');
  send('look', { x: 0.6, y: -0.8 });
  for (let n = 0; n < 90 && frame; n++) tick();
  assert.ok(draws > 2);
  assert.equal(frame, undefined, 'The tray should settle after pointer movement');
  pose(false);
  send('dish', { id: 'donat', image: { close() {} } });
  assert.equal(frame, undefined);
  pose(true);
  tick();
  assert.equal(replies.pop(), 'ready');
  onLoss();
  assert.equal(replies.pop(), 'fallback');
}
testTrayWorker();
let href;
const request = {};
const ctx = {
  items,
  choices: new Map(),
  notes: {
    value: '',
    setCustomValidity(message) {
      this.msg = message;
    },
    reportValidity() {},
  },
  date: { value: '' },
  URL,
  window: {
    open(url) {
      href = url;
    },
  },
  $: (selector) => (selector === '#request' ? request : { href: number }),
};
const source = script.slice(
  script.indexOf('function orderMessage'),
  script.indexOf('const journey = createJourney')
);
vm.runInNewContext(source, ctx);
function submit() {
  href = null;
  request.onsubmit({ preventDefault() {} });
  if (!href) return;
  const url = new URL(href);
  assert.equal(url.origin + url.pathname, number);
  return url.searchParams.get('text');
}
assert.equal(submit(), undefined);
assert.match(ctx.notes.msg, /Pilih camilan/);
ctx.notes.value = '   ';
assert.equal(submit(), undefined);
ctx.notes.value = 'Risoles & pastel + 2% #arisan 😊';
assert.ok(submit().includes(ctx.notes.value));
ctx.choices.set('donat', '20 buah');
ctx.choices.set('rempeyek', '2 bungkus');
ctx.date.value = '2027-01-15';
const result = submit();
assert.match(result, /Donat — 20 buah/);
assert.match(result, /Rempeyek — 2 bungkus/);
assert.match(result, /15 Januari 2027/);
ctx.choices.delete('donat');
ctx.notes.value = '';
ctx.date.value = '';
assert.doesNotMatch(submit(), /donat|Januari|Risoles/i);
console.log(
  'OK',
  refs.length,
  'local resource references, navigation, SVG IDs, 5 dishes, WA and Maps links, empty order, custom only, quantity, special characters, date, removal. WhatsApp simulated.'
);
