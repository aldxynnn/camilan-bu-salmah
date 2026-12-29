const fs = require('node:fs'),
  vm = require('node:vm'),
  assert = require('node:assert/strict');
const source = fs.readFileSync('journey.js', 'utf8');
// Exercise the exact worker bundle served to browsers without a WebGL context.
function testWorker() {
  const n = 92;
  const rgba = new Uint8ClampedArray(n * n * 4).fill(255);
  const replies = [];
  const self = {
    postMessage({ mesh }) {
      replies.push(mesh);
    },
  };
  vm.runInNewContext(fs.readFileSync('assets/tour/mesh-worker.js', 'utf8'), { self });
  for (const half of [0, -1, 1]) {
    self.onmessage({ data: { id: half, rgba, n, kind: 0, half } });
    const mesh = replies.at(-1);
    assert.ok(mesh.positions.every(Number.isFinite));
    assert.ok(mesh.uv.every(Number.isFinite));
    assert.ok(mesh.triangles.every((index) => index < mesh.positions.length / 3));
    assert.ok(mesh.edgeStart > 0 && mesh.triangles.length > mesh.edgeStart);
  }
  assert.equal(replies[0].edgeStart, replies[1].edgeStart + replies[2].edgeStart);
}
testWorker();
const items = ['Rempeyek', 'Rengginang', 'Donat', 'Popcorn', 'Odading'].map((name) => ({
  id: name.toLowerCase(),
  name,
}));
async function test(reduce, protocol, saveData = false) {
  const nodes = new Map(),
    choices = new Map(),
    events = {},
    frames = new Map();
  let bundle;
  let count = 0,
    loaded = false;
  const stub = () => ({
    children: [],
    prepend() {},
    getAttribute(k) {
      return this[k];
    },
    clientWidth: 360,
    style: {
      setProperty(k, v) {
        this[k] = v;
      },
    },
    classList: { add() {}, toggle() {}, remove() {} },
    dataset: {},
    offsetHeight: 600,
    addEventListener(k, f) {
      this[k] = f;
    },
    setAttribute(k, v) {
      this[k] = v;
    },
    removeAttribute(k) {
      delete this[k];
    },
    getAnimations() {
      return [];
    },
    animate() {},
    append(child) {
      this.children.push(child);
    },
    focus() {},
    pause() {},
    contains() {
      return false;
    },
    getBoundingClientRect() {
      return { height: 2400, top: 600 - ctx.scrollY };
    },
  });
  function get(k) {
    if (!nodes.has(k)) nodes.set(k, stub());
    return nodes.get(k);
  }
  const ctx = {
    navigator: { connection: { saveData } },
    innerHeight: 600,
    getComputedStyle: () => ({ textAlign: 'center' }),
    document: {
      querySelectorAll: () => [],
      querySelector: get,
      createElement: stub,
      head: {
        append(script) {
          loaded = true;
          bundle = script;
        },
      },
      addEventListener() {},
    },
    window: {
      addEventListener(k, f) {
        events[k] = f;
      },
      scrollTo({ top }) {
        ctx.scrollY = top;
      },
    },
    location: { protocol, hash: '#jelajah' },
    history: { replaceState() {} },
    scrollY: 600,
    setTimeout(f) {
      f();
    },
    clearTimeout() {},
    requestAnimationFrame(f) {
      frames.set(++count, f);
      return count;
    },
    cancelAnimationFrame(i) {
      frames.delete(i);
    },
  };
  get('#produk').getBoundingClientRect = () => ({ top: 3000 - ctx.scrollY });
  const create = vm.runInNewContext(source + '\ncreateJourney;', ctx);
  const journey = create({
    items,
    choices,
    icon: (s) => s,
    reduceMotion: { matches: reduce, addEventListener() {} },
    updateBag() {
      journey.updateSelection();
    },
    openOrder() {},
    clamp: (x) => Math.max(0, Math.min(x, 1)),
  });
  function update() {
    const top = 600 - ctx.scrollY,
      bottom = (reduce ? 1200 : 3000) - ctx.scrollY;
    const approach = Math.max(0, Math.min(1, 1 - top / 600, bottom / 600));
    journey.sync(top, bottom, { approach, focus: approach, x: 180, y: 340, width: 250, end: bottom < 600 });
  }
  ctx.scrollY = 0;
  update();
  assert.equal(loaded, false, 'The 3D tour must not load on the initial home screen');
  ctx.scrollY = 600;
  update();
  assert.equal(loaded, !reduce && protocol === 'http:' && !saveData);
  assert.equal(get('.track').children.length, 5);
  if (loaded) {
    const moves = [];
    ctx.window.makeKitchen = () => ({
      move(part) {
        moves.push(part);
      },
      setActive() {},
      act() {},
      cut() {},
    });
    await bundle.onload();
    ctx.scrollY = 850;
    update();
    assert.equal(moves.at(-1), 1, 'settle on the second dish');
    ctx.scrollY += 17;
    update();
    assert.equal(moves.at(-2), 1, 'small scroll must not re-open a completed camera move');
    assert.equal(moves.at(-1), 1);
  }
  for (let i = 0; i < 5; i++) {
    get('.track').children[i].onclick();
    update();
    assert.equal(get('#flavor').textContent, items[i].name);
    assert.equal(get('.still').src, 'assets/tour/' + items[i].id + '.webp');
  }
  get('.track').children[2].onclick();
  update();
  get('#tour-add').onpointerdown();
  get('.track').children[3].onclick();
  update();
  get('#tour-add').onclick({ detail: 1 });
  assert.deepEqual([...choices.keys()], ['donat']);
  update();
  if (reduce) {
    get('#run').onclick();
    assert.equal(frames.size, 0);
    return;
  }
  get('#begin').click({ preventDefault() {} });
  update();
  assert.equal(get('#run')['aria-label'], 'Jeda tur');
  events.wheel();
  assert.equal(frames.size, 0);
  get('.track').children[0].onclick();
  update();
  get('#run').onclick();
  const visited = new Set();
  for (let t = 20; t <= 29000; t += 50) {
    for (const [key, f] of [...frames]) {
      frames.delete(key);
      f(t);
    }
    update();
    visited.add(get('#flavor').textContent);
  }
  assert.equal(ctx.scrollY, 3000);
  assert.equal(frames.size, 0);
  assert.deepEqual(
    [...visited],
    items.map((i) => i.name)
  );
}
Promise.all([test(true, 'http:'), test(false, 'file:'), test(false, 'http:'), test(false, 'http:', true)])
  .then(() =>
    console.log(
      'OK: mesh worker, camera settling, save-data, reduced motion, static images, local file fallback, 5 chapters, pointer selection, wheel pause, autoplay ending at menu.'
    )
  )
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
