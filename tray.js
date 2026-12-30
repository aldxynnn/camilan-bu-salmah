'use strict';

// The responsive picture remains visible during startup and on browsers
// without OffscreenCanvas. Rendering and texture uploads run in the worker.
window.createTray = function createTray(button, scene, initial) {
  const canvas = button.querySelector('canvas');
  if (!canvas.transferControlToOffscreen || !window.Worker || !window.createImageBitmap) return null;
  const economy =
    navigator.connection?.saveData || navigator.hardwareConcurrency <= 4 || navigator.deviceMemory <= 4;
  const compact = matchMedia('(max-width: 900px), (pointer: coarse)').matches;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const dish = scene.querySelector('.dish');
  const scatter = scene.querySelector('.scatter');
  let worker,
    observer,
    serial = 0,
    visible = false,
    ready = false,
    dusk,
    travel,
    size = 0;
  const events = new AbortController();
  function fallback() {
    events.abort();
    observer?.disconnect();
    worker?.terminate();
    worker = null;
    button.classList.remove('live');
  }
  function resize() {
    const next = Math.min(
      economy ? 680 : 1120,
      Math.ceil(canvas.clientWidth * Math.min(devicePixelRatio, 1.8))
    );
    if (!next || next === size) return;
    size = next;
    worker?.postMessage({ type: 'size', size });
  }
  async function upload(img, id) {
    const version = id ? ++serial : null;
    try {
      const image = await createImageBitmap(img, { premultiplyAlpha: 'none' });
      if (!worker || (id && version !== serial)) {
        image.close();
        return;
      }
      worker.postMessage({ type: id ? 'dish' : 'crisp', id, image }, [image]);
    } catch {
      if (id && version === serial) fallback();
    }
  }
  try {
    worker = new Worker('tray-worker.js');
    worker.onmessage = ({ data }) => {
      if (data === 'fallback') return fallback();
      ready = true;
      if (!motion.matches) button.classList.add('live');
    };
    worker.onerror = fallback;
    const surface = canvas.transferControlToOffscreen();
    worker.postMessage({ type: 'init', canvas: surface, economy: Boolean(economy), compact }, [surface]);
  } catch {
    fallback();
    return null;
  }

  function point(x, y) {
    worker?.postMessage({ type: 'look', x, y });
    dish.style.setProperty('--sx', -x * 9 + 'px');
    dish.style.setProperty('--sy', 6 - y * 7 + 'px');
    scatter.style.setProperty('--px', x * 16 + 'px');
    scatter.style.setProperty('--py', y * 13 + 'px');
  }
  const reset = () => point(0, 0);
  const options = { passive: true, signal: events.signal };
  window.addEventListener(
    'pointermove',
    (event) => {
      if (!visible || motion.matches || event.pointerType !== 'mouse') return;
      const box = scene.getBoundingClientRect();
      const norm = (v) => Math.max(-1, Math.min(1, v));
      point(
        norm((2 * (event.clientX - box.x)) / box.width - 1),
        norm((2 * (event.clientY - box.y)) / box.height - 1)
      );
    },
    options
  );
  document.addEventListener('pointerleave', reset, options);
  button.addEventListener('pointercancel', reset, options);
  button.addEventListener('pointerup', reset, options);
  motion.addEventListener('change', () => button.classList.toggle('live', ready && !motion.matches), options);
  observer = new ResizeObserver(resize);
  observer.observe(button);
  upload(initial, scene.dataset.dish);
  if (!navigator.connection?.saveData) {
    const piece = new Image();
    piece.decoding = 'async';
    piece.onload = () => upload(piece);
    piece.src = 'assets/scene/peyek.webp';
  }

  return {
    setDish(img, id) {
      if (worker) upload(img, id);
    },
    pose(value, phase, show) {
      show = show && !motion.matches;
      if (!worker || (show === visible && (!show || (dusk === value && travel === phase)))) return;
      visible = show;
      dusk = value;
      travel = phase;
      worker.postMessage({ type: 'pose', show, value, phase });
    },
  };
};
