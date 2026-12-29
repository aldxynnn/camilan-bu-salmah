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
assert.ok(
  fs.statSync('assets/menu/rempeyek-sm.webp').size + fs.statSync('assets/scene/meja-sm.webp').size < 150000
);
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
