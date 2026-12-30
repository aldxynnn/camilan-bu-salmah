'use strict';

const $ = (selector) => document.querySelector(selector);
const all = (selector) => [...document.querySelectorAll(selector)];
const clamp = (v) => Math.max(0, Math.min(1, v));
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const mobile = matchMedia('(max-width: 900px)');
const serving = $('.serving');
const tray = $('#tray');
const photo = $('#food');
const header = $('.mast');
const toggle = $('.toggle');
const detail = $('#detail');
const order = $('#order');
const notes = $('#notes');
const date = $('#date');
const toast = $('.toast');
const navLinks = all('nav a');
const sections = navLinks.map((link) => $(link.hash));
const descriptions = {
  rempeyek:
    'Rempeyek yang tipis dan renyah. Bisa jadi teman makan nasi atau camilan untuk dinikmati bersama.',
  rengginang: 'Butiran ketan yang mengembang memberi rengginang tekstur renyah di setiap gigitan.',
  donat: 'Donat lembut dengan aneka topping. Kalau punya topping favorit, tulis di kolom permintaan khusus.',
  popcorn:
    'Popcorn yang ringan untuk teman menonton atau suguhan saat berkumpul. Tulis pilihan rasa manis atau gurih saat memesan.',
  odading:
    'Roti goreng dengan bagian luar kecokelatan dan bagian dalam yang empuk. Enak disantap bersama teh atau kopi.',
};
const items = all('.dishes li').map((row) => {
  const id = row.dataset.id;
  const add = document.createElement('button');
  add.className = 'round';
  row.append(add);
  return {
    id,
    row,
    add,
    name: row.querySelector('.preview span:last-child').firstChild.textContent.trim(),
    image: 'assets/menu/' + id + '.webp',
    detail: row.querySelector('img').getAttribute('src'),
  };
});

function icon(name, cls = '') {
  return '<svg class="icon ' + cls + '" aria-hidden="true"><use href="#' + name + '"/></svg>';
}

function navigation(open) {
  header.classList.toggle('open', open);
  toggle.setAttribute('aria-expanded', open);
  toggle.setAttribute('aria-label', open ? 'Tutup navigasi' : 'Buka navigasi');
}
toggle.onclick = () => navigation(!header.classList.contains('open'));
document.addEventListener('click', (event) => {
  if (!toggle.contains(event.target)) navigation(false);
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && header.classList.contains('open')) {
    navigation(false);
    toggle.focus();
  }
});
header.addEventListener('focusout', (event) => {
  if (event.relatedTarget && !header.contains(event.relatedTarget)) navigation(false);
});
mobile.addEventListener('change', () => navigation(false));

// Keep a full-bleed, tap-to-open map on touch screens. The embedded desktop
// map is created only when there is room and the visitor approaches it.
const mapWindow = $('.map-window');
const desktopMap = matchMedia('(min-width: 901px) and (hover: hover) and (pointer: fine)');
let nearMap = false;
function syncMap() {
  const iframe = mapWindow.querySelector('iframe');
  const preview = mapWindow.querySelectorAll('a');
  if (!desktopMap.matches || navigator.connection?.saveData) {
    iframe?.remove();
    preview.forEach((link) => (link.hidden = false));
  } else if (nearMap && !iframe) {
    const map = $('#google-map').content.querySelector('iframe').cloneNode(true);
    map.addEventListener(
      'load',
      () => {
        if (map.isConnected) preview.forEach((link) => (link.hidden = true));
      },
      { once: true }
    );
    mapWindow.append(map);
  }
}
if ('IntersectionObserver' in window) {
  const observeMap = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting) return;
      nearMap = true;
      observeMap.disconnect();
      syncMap();
    },
    { rootMargin: '380px' }
  );
  observeMap.observe(mapWindow);
  desktopMap.addEventListener('change', syncMap);
}

/* The same scroll coordinates drive both lenses. Read the two end points
   before changing styles, including the menu landing spot on a phone. */
const story = $('.story');
const intro = $('.intro');
const menuText = $('.menu-text');
const stage = $('.stage');
const kitchen = $('.kitchen');
const evening = $('.evening');
const surface = $('.surface');
const scrollHint = $('.scroll-hint');
const landing = $('.menu-landing');
const film = $('.film');
const smooth = (value) => {
  const v = clamp(value);
  return v * v * (3 - 2 * v);
};
let frame = 0,
  inMenu = false,
  model;
let currentLink = -1;
let visualScroll, lastFrame, lastHeight;
function syncPosition(time = performance.now()) {
  frame = 0;
  const viewport = innerHeight;
  const positions = sections.map((section) => section.getBoundingClientRect().top);
  const [, journeyTop, menuTop, about] = positions;
  const height = film.offsetHeight,
    narrow = mobile.matches;
  const noMotion = reduceMotion.matches;
  const atBottom = scrollY + viewport >= document.documentElement.scrollHeight - 2;
  const storyHeight = about <= viewport ? story.offsetHeight : 0;
  // Smooth only the artwork. Native scroll, focus, deep links and the
  // customer's ability to leave the tour stay independent of this filter.
  const elapsed = Math.max(1, Math.min(32, time - lastFrame || 16));
  const gap = scrollY - visualScroll;
  const follow =
    !noMotion &&
    !journey.travelling() &&
    lastHeight === height &&
    journeyTop <= height + 4 &&
    menuTop >= -4 &&
    Math.abs(gap) < height * 0.85;
  if (follow && Math.abs(gap) > 0.45) {
    visualScroll += gap * (1 - Math.exp(-elapsed / (narrow ? 54 : 78)));
    schedule();
  } else visualScroll = scrollY;
  lastFrame = time;
  lastHeight = height;
  const top = journeyTop + (scrollY - visualScroll);
  const bottom = menuTop + (scrollY - visualScroll);
  const entry = noMotion ? Number(top <= 0) : clamp(1 - top / height);
  const exit = noMotion ? Number(bottom <= 0) : clamp(1 - bottom / height);
  const end = exit > 0;
  const between = entry === 1 && !end;
  const approach = end ? 1 - exit : entry;
  const focus = smooth((approach - 0.08) / 0.81);
  const stageTop = stage.getBoundingClientRect().top;
  const size = serving.offsetWidth,
    originX = serving.offsetLeft,
    originY = serving.offsetTop;
  const target = end && narrow ? landing.getBoundingClientRect() : null;
  const margin = Math.min(innerWidth * 0.215, 380);
  const dockX = target ? target.left + target.width * 0.5 : originX - 2 * margin;
  const dockY = target ? target.top + target.height * 0.5 - stageTop : originY + 16;
  const dockScale = target ? target.width / size : 0.91;
  const restX = end ? dockX : originX,
    restY = end ? dockY : originY;
  const docked = end ? dockScale : 1;
  const scale = docked * (1 + 0.14 * Math.sin(Math.PI * focus) - 0.26 * focus * focus);
  const dx = restX - originX + (end ? -0.065 : narrow ? 0.065 : 0.29) * size * focus;
  const dy = restY - originY + (end && narrow ? -0.2 : 0.37) * focus * size;
  const trayAlpha = 1 - smooth((approach - 0.38) / 0.34);
  const titleAlpha = 1 - smooth((entry - 0.015) / 0.29);
  const menuAlpha = noMotion ? 1 : smooth((exit - (narrow ? 0.32 : 0.45)) / 0.44);
  const held = between || approach > 0.31;
  const anchor = {
    x: restX,
    y: restY + stageTop,
    width: size * docked,
    focus,
    approach,
    end,
    height,
    frameWidth: film.clientWidth,
  };
  const tourActive = journey.sync(top, bottom, anchor);
  if (approach > 0.72 && !noMotion) {
    if (bottom < height * 1.9 && selected !== items.length - 1) select(items.length - 1, 0, true);
    if (top > -height * 0.85 && selected !== 0) select(0, 0, true);
  }
  let current = positions.length - 1;
  while (current > 0 && positions[current] > viewport * 0.38) current--;
  if (atBottom) current = sections.length - 1;
  if (current !== currentLink) {
    navLinks.forEach((link, i) => {
      if (i === current) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
    currentLink = current;
  }
  header.classList.toggle('raised', scrollY > (narrow ? 4 : 35));
  header.classList.toggle('watching', tourActive || (!noMotion && approach > 0.45));
  if (serving.inert !== held) serving.inert = held;
  serving.classList.toggle('away', end || held);
  inMenu = bottom < height * 0.5;
  if (about >= -height || !evening.style.opacity) {
    const set = (name, value) => serving.style.setProperty('--' + name, value);
    const dusk = end ? 1 : smooth(entry * 1.38);
    evening.style.opacity = dusk;
    scrollHint.style.opacity = clamp(1 - 3 * dusk);
    set('travel', dx + 'px');
    set('lift', dy + 'px');
    set('spin', noMotion ? '0deg' : (end ? -14 - 34 * focus : -42 * focus) + 'deg');
    set('scale', scale);
    surface.style.setProperty('--push', noMotion ? 1 : 1 + 0.24 * focus);
    set('labels', end ? 0 : titleAlpha);
    set('garnish', end && narrow ? 0 : 1 - smooth(approach * 1.6));
    set('angle', (noMotion ? 23 : 23 + 27 * focus) + 'deg');
    set('peyek', end ? 0 : 1 - smooth(entry * 3.6));
    serving.style.opacity = trayAlpha;
    kitchen.style.opacity = noMotion ? Number(tourActive) : smooth((approach - 0.13) / 0.61);
    intro.style.opacity = noMotion ? 1 : titleAlpha;
    menuText.style.opacity = menuAlpha;
    intro.style.pointerEvents = titleAlpha > 0.4 || noMotion ? 'auto' : 'none';
    menuText.style.pointerEvents = menuAlpha > 0.4 ? 'auto' : 'none';
  }
  model?.pose(
    end ? 0.68 : entry,
    focus,
    trayAlpha > 0.01 && about > 0 && (!target || target.bottom > 0) && !document.hidden
  );
  if (about <= viewport) {
    const p = clamp((viewport - about) / (viewport + storyHeight));
    story.style.setProperty('--drift', (noMotion ? 0 : p * 9 - 4.5) + '%');
  }
}
function schedule() {
  if (!frame) frame = requestAnimationFrame(syncPosition);
}
window.addEventListener('resize', schedule);
window.addEventListener('scroll', schedule, { passive: true });
window.addEventListener('pageshow', schedule);
document.addEventListener('visibilitychange', schedule);
reduceMotion.addEventListener('change', schedule);
document.fonts.ready.then(schedule);

/* Carousel. Decode first, so a fast series of gestures never flashes an empty plate. */
let selected = 0;
let displayed = 0;
let switchAnimation;
async function select(index, direction = 0, silent = false) {
  const next = (index + items.length) % items.length;
  if (next === selected && next === displayed) return;
  selected = next;
  const item = items[next];
  const image = new Image();
  const small = item.id === 'rempeyek' ? 'assets/menu/rempeyek-sm.webp' : item.image;
  image.src = mobile.matches ? small : item.image;
  try {
    await image.decode();
  } catch {
    if (selected === next) selected = displayed;
    return;
  }
  if (selected !== next || displayed === next) return;
  const sign = direction || Math.sign(next - displayed);
  displayed = next;
  $('#tray source').srcset = small;
  photo.src = item.image;
  photo.alt = item.name + ' di atas tampah';
  tray.setAttribute('aria-label', 'Lihat ' + item.name);
  serving.dataset.dish = item.id;
  $('.annotation span').textContent = $('#current').textContent = item.name;
  $('.series b').textContent = String(next + 1).padStart(2, '0');
  $('.tick').style.setProperty('--at', (100 * next) / items.length + '%');
  items.forEach((dish, i) => dish.row.classList.toggle('active', i === next));
  model?.setDish(image, item.id);
  if (!reduceMotion.matches && !silent) {
    switchAnimation?.cancel();
    switchAnimation = tray.animate(
      [
        { transform: 'translateX(' + sign * 6 + '%) scale(.88) rotate(' + sign * 22 + 'deg)', opacity: 0.38 },
        { transform: 'translateX(0) scale(1) rotate(0)', opacity: 1 },
      ],
      { duration: 600, easing: 'cubic-bezier(.2,.8,.18,1)' }
    );
    $('.annotation').animate([{ translate: '0 8px', opacity: 0 }, { translate: '0 0' }], { duration: 430 });
  }
}
function step(direction) {
  select(selected + direction, direction);
}
items[0].row.classList.add('active');
$('#prev').onclick = () => step(-1);
$('#next').onclick = () => step(1);
serving.onkeydown = (event) => {
  if (event.key === 'ArrowLeft') step(-1);
  if (event.key === 'ArrowRight') step(1);
};
let startX = null;
let swiped = false;
tray.onpointerdown = (event) => {
  if (!event.isPrimary || event.button !== 0) return;
  startX = event.clientX;
  swiped = false;
  tray.setPointerCapture(event.pointerId);
};
tray.onpointercancel = () => {
  startX = null;
};
tray.onpointerup = (event) => {
  if (startX === null || !event.isPrimary) return;
  const delta = event.clientX - startX;
  if (Math.abs(delta) > 36) {
    swiped = true;
    step(delta < 0 ? 1 : -1);
  }
  startX = null;
};
tray.onclick = (event) => {
  if (!swiped || event.detail === 0) showDetail(items[displayed]);
  swiped = false;
};
let hoverTimer;
items.forEach((item, index) => {
  item.row.onpointerenter = (event) => {
    if (event.pointerType !== 'mouse' || mobile.matches) return;
    clearTimeout(hoverTimer);
    hoverTimer = setTimeout(() => select(index), 85);
  };
  item.row.onpointerleave = () => clearTimeout(hoverTimer);
  item.row.onfocusin = () => {
    if (inMenu) select(index);
  };
  item.row.querySelector('.preview').onclick = () => showDetail(item);
  item.add.onclick = () => {
    const added = !choices.has(item.id);
    if (added) choices.set(item.id, '');
    else choices.delete(item.id);
    updateBag();
    showToast(item.name + (added ? ' ditambahkan' : ' dihapus'));
  };
});

/* Store only the menu selection and quantities in this tab. */
const storageKey = 'salmah:pesanan:v1';
const choices = new Map();
try {
  const saved = JSON.parse(sessionStorage.getItem(storageKey));
  for (const item of items) {
    if (typeof saved?.[item.id] === 'string') choices.set(item.id, saved[item.id].slice(0, 48));
  }
} catch {
  /* Storage may be disabled. The form still works in memory. */
}
function save() {
  try {
    sessionStorage.setItem(storageKey, JSON.stringify(Object.fromEntries(choices)));
  } catch {
    /* Optional storage. */
  }
}
function updateBag() {
  const count = $('#count');
  count.textContent = choices.size;
  count.hidden = !choices.size;
  for (const item of items) {
    const selected = choices.has(item.id);
    item.add.setAttribute('aria-pressed', selected);
    item.add.setAttribute('aria-label', (selected ? 'Hapus ' : 'Tambah ') + item.name);
    item.add.innerHTML = icon(selected ? 'check' : 'plus');
  }
  notes.setCustomValidity('');
  journey.updateSelection();
  save();
}
let toastTimer;
function showToast(message) {
  clearTimeout(toastTimer);
  toast.hidden = false;
  $('.toast span').textContent = message;
  toastTimer = setTimeout(() => {
    toast.hidden = true;
  }, 3600);
}
function showDetail(item) {
  toast.hidden = true;
  $('#dish-photo').src = item.detail;
  $('#dish-photo').alt = item.name;
  $('#dish-title').textContent = item.name;
  $('#dish-copy').textContent = descriptions[item.id];
  $('#choose span').textContent = choices.has(item.id) ? 'Lihat pesanan' : 'Tambah ke pesanan';
  $('#choose').onclick = () => {
    if (!choices.has(item.id)) choices.set(item.id, '');
    updateBag();
    detail.close();
    openOrder();
  };
  detail.showModal();
}
function fillOrder() {
  const basket = $('#basket');
  basket.replaceChildren();
  $('#empty').hidden = choices.size > 0;
  $('#more').lastChild.textContent = choices.size ? 'Pilih camilan lain' : 'Pilih camilan';
  for (const item of items) {
    if (!choices.has(item.id)) continue;
    const row = document.createElement('li');
    const image = new Image();
    image.alt = '';
    image.src = item.detail;
    const label = document.createElement('label');
    label.textContent = item.name;
    const amount = document.createElement('input');
    amount.setAttribute('aria-label', 'Jumlah ' + item.name);
    amount.maxLength = 48;
    amount.placeholder = ['donat', 'odading'].includes(item.id)
      ? 'Jumlah, mis. 10 buah'
      : 'Jumlah, mis. 2 bungkus';
    amount.value = choices.get(item.id);
    amount.oninput = () => {
      choices.set(item.id, amount.value);
      save();
    };
    label.append(amount);
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'remove';
    remove.setAttribute('aria-label', 'Hapus ' + item.name);
    remove.innerHTML = icon('plus', 'cross');
    remove.onclick = () => {
      const destination = row.nextElementSibling || row.previousElementSibling;
      choices.delete(item.id);
      updateBag();
      row.remove();
      if (!choices.size) fillOrder();
      (destination?.querySelector('button') || $('#more')).focus();
    };
    row.append(image, label, remove);
    basket.append(row);
  }
}
function today() {
  const now = new Date();
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
  ].join('-');
}
function openOrder(custom = false) {
  toast.hidden = true;
  date.min = today();
  fillOrder();
  order.showModal();
  $('.fields').scrollTop = 0;
  if (custom) notes.focus();
}
all('[data-order]').forEach((button) => (button.onclick = () => openOrder()));
all('[data-custom]').forEach((button) => (button.onclick = () => openOrder(true)));
all('dialog').forEach((dialog) => {
  dialog.querySelector('.close').onclick = () => dialog.close();
  dialog.addEventListener('click', (event) => {
    if (event.target !== dialog) return;
    const { left, right, top, bottom } = dialog.getBoundingClientRect();
    if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom)
      dialog.close();
  });
});
$('#more').onclick = () => order.close();
notes.oninput = () => notes.setCustomValidity('');
function orderMessage(selection, note, day) {
  const lines = ['Halo Bu Salmah, saya ingin bertanya tentang pesanan berikut.', ''];
  for (const item of items) {
    if (!selection.has(item.id)) continue;
    const amount = selection.get(item.id).trim();
    lines.push('• ' + item.name + (amount ? ' — ' + amount : ''));
  }
  if (note) lines.push(note);
  if (day) {
    const requested = new Date(day + 'T12:00:00');
    lines.push('Dibutuhkan pada ' + requested.toLocaleDateString('id-ID', { dateStyle: 'long' }) + '.');
  }
  lines.push('', 'Boleh tahu ketersediaan dan harganya, Bu? Terima kasih.');
  return lines.join('\n');
}
$('#request').onsubmit = (event) => {
  event.preventDefault();
  const note = notes.value.trim();
  if (!choices.size && !note) {
    notes.setCustomValidity('Pilih camilan atau tulis permintaanmu dulu.');
    notes.reportValidity();
    return;
  }
  const message = orderMessage(choices, note, date.value);
  const whatsapp = new URL($('.chat').href);
  whatsapp.searchParams.set('text', message);
  window.open(whatsapp.href, '_blank', 'noopener,noreferrer');
};
const journey = createJourney({ items, choices, icon, reduceMotion, updateBag, openOrder, clamp });
$('#year').textContent = new Date().getFullYear();
updateBag();
schedule();

// CSS handles the entrance and native scroll. Allocate a WebGL context
// only when someone actually interacts with the carousel.
if (location.protocol !== 'file:' && window.createTray && !navigator.connection?.saveData) {
  const intent = new AbortController();
  const activate = (event) => {
    if (reduceMotion.matches || !photo.complete || !photo.naturalWidth) return;
    if (event.type === 'pointermove' && !event.movementX && !event.movementY) return;
    intent.abort();
    model = window.createTray(tray, serving, photo);
    schedule();
  };
  for (const name of ['pointermove', 'pointerdown', 'focusin']) {
    serving.addEventListener(name, activate, { passive: true, signal: intent.signal });
  }
}
