'use strict';

// The URL and the document scroll position remain usable without the renderer.
function createJourney({ items, choices, icon, reduceMotion, updateBag, openOrder, clamp }) {
  const get = (selector) => document.querySelector(selector);
  const section = get('#jelajah');
  const film = get('.film');
  const kitchen = get('.kitchen');
  const scene = get('.scene');
  scene.prepend(get('.seal'));
  const track = get('.track');
  const sound = get('#sound');
  const music = get('#music');
  const run = get('#run');
  const add = get('#tour-add');
  const sample = get('.tasting');
  const still = get('.still');
  const status = get('#tour-status');
  const labels = [
    [
      'Gurih & renyah',
      'Kacang di sela lapisan rempeyek yang tipis. Patahkan sedikit, lalu nikmati bersama nasi hangat.',
      'Patahkan rempeyek',
    ],
    [
      'Ketan yang mekar',
      'Butir demi butir ketan menyatu jadi kepingan renyah. Enak dicocol ke sambal favoritmu.',
      'Putar rengginang',
    ],
    [
      'Manis & lembut',
      'Lembut di dalam, dengan taburan di atasnya. Kamu bisa minta topping kesukaanmu ke Bu Salmah.',
      'Tabur meses',
    ],
    [
      'Ringan & meletup',
      'Manis atau gurih? Pilih rasanya untuk menemani film favorit atau dibagi saat kumpul bersama.',
      'Letupkan jagung',
    ],
    [
      'Teman ngeteh',
      'Kulit keemasan dan roti yang empuk. Pas untuk menutup sore dengan segelas teh.',
      'Tabur wijen',
    ],
  ];
  const last = items.length - 1;
  let index = -1,
    part = 0,
    visible = false,
    engaged = false;
  let renderer,
    loading = false,
    playing = false,
    ticking,
    beatStart,
    lastTime;
  let wantsSound = false;
  let timer, settle, parked;
  let pressedItem;
  const buttons = items.map((item, i) => {
    const button = document.createElement('button');
    button.textContent = item.name;
    button.type = 'button';
    button.setAttribute('aria-label', 'Jelajahi ' + item.name);
    button.onclick = () => jump(i);
    track.append(button);
    return button;
  });
  function updateSelection() {
    if (index < 0) return;
    const item = items[index];
    const chosen = choices.has(item.id);
    add.classList.toggle('chosen', chosen);
    add.innerHTML = chosen ? icon('check') + 'Lihat pesanan' : icon('plus') + 'Tambah ke pesanan';
    add.setAttribute('aria-label', chosen ? 'Lihat pesanan' : 'Tambah ' + item.name + ' ke pesanan');
  }
  function show(i) {
    if (index === i) return;
    index = i;
    const item = items[i];
    const [tag, copy, action] = labels[i];
    section.dataset.flavor = item.id;
    get('#flavor').textContent = item.name;
    get('.chapter-no').textContent = '0' + (i + 1);
    get('.chapter-tag').textContent = tag;
    get('.caption').textContent = copy;
    get('#gesture').textContent = action;
    if (visible) still.src = 'assets/tour/' + item.id + '.webp';
    buttons.forEach((button, n) => {
      if (n === i) button.setAttribute('aria-current', 'step');
      else button.removeAttribute('aria-current');
    });
    updateSelection();
    if (visible && !reduceMotion.matches) {
      const title = get('.chapter');
      title.getAnimations().forEach((animation) => animation.cancel());
      title.animate(
        [
          { opacity: 0, transform: 'translateY(14px)' },
          { opacity: 1, transform: 'none' },
        ],
        { duration: 420, easing: 'cubic-bezier(.2,.7,.3,1)' }
      );
    }
  }
  function updateProgress(position) {
    buttons.forEach((button, i) => {
      const fill = clamp(position - i);
      button.style.setProperty('--piece', fill);
    });
  }
  function display(value) {
    part = value;
    const chapter = Math.round(part);
    show(chapter);
    if (!playing) updateProgress(chapter === last ? last + 1 : part + 0.5);
    kitchen.style.setProperty('--sky', part / last);
    kitchen.style.setProperty('--pan', (reduceMotion.matches ? 0 : 2 - part) + '%');
    kitchen.style.setProperty(
      '--zoom',
      reduceMotion.matches ? 1 : 1.02 + 0.07 * Math.sin(part * Math.PI) ** 2
    );
    // A small scroll after settling must not send the camera back through
    // the same transition. Release the hold on the next chapter boundary.
    clearTimeout(settle);
    if (parked !== chapter || playing || Math.abs(part - chapter) < 0.08) parked = undefined;
    renderer?.move(parked ?? part, parked !== undefined);
    if (!playing && parked === undefined && Math.abs(part - chapter) > 0.09 && !reduceMotion.matches) {
      settle = setTimeout(() => {
        parked = chapter;
        renderer?.move(chapter, true);
      }, 310);
    }
  }

  function load() {
    kitchen.classList.add('warm');
    if (loading || reduceMotion.matches || location.protocol === 'file:' || navigator.connection?.saveData)
      return;
    loading = true;
    const script = document.createElement('script');
    script.src = 'assets/tour/world.js';
    script.onload = async () => {
      try {
        renderer = await window.makeKitchen(
          get('#world'),
          () => {
            renderer = null;
            scene.classList.remove('three');
          },
          Math.round(part)
        );
        if (renderer) {
          renderer.move(parked ?? part);
          renderer.setActive(visible && !reduceMotion.matches);
        }
      } catch {
        scene.classList.remove('three');
      }
    };
    document.head.append(script);
  }

  let glide;
  function travelTo(destination, duration, done) {
    const start = scrollY;
    if (Math.abs(start - destination) < 2 || reduceMotion.matches) {
      window.scrollTo({ top: destination, behavior: 'instant' });
      done?.();
      return;
    }
    let first;
    function advance(now) {
      first ??= now;
      const t = clamp((now - first) / duration);
      const eased = 0.5 - 0.5 * Math.cos(Math.PI * t);
      window.scrollTo({ top: start + (destination - start) * eased, behavior: 'instant' });
      if (t < 1) glide = requestAnimationFrame(advance);
      else {
        glide = 0;
        done?.();
      }
    }
    glide = requestAnimationFrame(advance);
  }

  function stop() {
    cancelAnimationFrame(glide);
    glide = 0;
    cancelAnimationFrame(ticking);
    if (!playing) return;
    playing = false;
    parked = index;
    renderer?.move(index, true);
    updateProgress(index === last ? last + 1 : part + 0.5);
    run.setAttribute('aria-label', 'Putar tur');
    run.innerHTML = icon('play');
  }
  function locationOf(n) {
    const rect = section.getBoundingClientRect();
    return rect.top + scrollY + ((rect.height - film.offsetHeight) * n) / last;
  }
  function jump(n) {
    stop();
    if (reduceMotion.matches) {
      display(n);
      return;
    }
    const far = Math.abs(part - n) > 1.4;
    if (far) {
      renderer?.cut(n);
      scene.animate([{ opacity: 0.12 }, { opacity: 1 }], { duration: 420 });
    }
    window.scrollTo({ top: locationOf(n), behavior: far ? 'instant' : 'smooth' });
  }
  function play() {
    if (reduceMotion.matches) return;
    stop();
    clearTimeout(settle);
    parked = undefined;
    playing = true;
    run.setAttribute('aria-label', 'Jeda tur');
    run.innerHTML = icon('pause');
    const from = index;
    updateProgress(from);
    const destination = locationOf(from);
    load();
    beatStart = 0;
    lastTime = 0;
    function tick(time) {
      if (!playing) return;
      if (!beatStart) beatStart = time;
      if (lastTime && time - lastTime > 500) beatStart += time - lastTime;
      lastTime = time;
      const elapsed = time - beatStart;
      const chapter = from + Math.floor(elapsed / 5400);
      const u = elapsed % 5400;
      if (chapter > last || (chapter === last && u >= 4050)) {
        stop();
        const menu = get('#produk');
        if (location.hash === '#jelajah') history.replaceState(null, '', '#produk');
        menu.focus({ preventScroll: true });
        travelTo(menu.getBoundingClientRect().top + scrollY, 1450);
        return;
      }
      updateProgress(chapter + u / (chapter === last ? 4050 : 5400));
      if (u >= 3800 && chapter < last) {
        const t = clamp((u - 3800) / 1600);
        window.scrollTo({ top: locationOf(chapter + t * t * (3 - 2 * t)), behavior: 'instant' });
      }
      if (u > 1450 && u < 2700 && lastAction !== chapter) {
        lastAction = chapter;
        renderer?.act();
      }
      ticking = requestAnimationFrame(tick);
    }
    let lastAction = -1;
    travelTo(destination, Math.abs(scrollY - destination) > innerHeight * 0.6 ? 1550 : 540, () => {
      ticking = requestAnimationFrame(tick);
    });
  }
  run.onclick = () => (playing ? stop() : play());
  get('#begin').addEventListener('click', (e) => {
    if (reduceMotion.matches || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    stop();
    if (location.hash !== '#jelajah') history.pushState(null, '', '#jelajah');
    section.focus({ preventScroll: true });
    show(0);
    play();
  });
  for (const type of ['wheel', 'touchmove', 'popstate'])
    window.addEventListener(type, stop, { passive: true });
  window.addEventListener('keydown', (e) => {
    if (
      e.key === 'Escape' ||
      ['PageUp', 'PageDown', 'Home', 'End', 'ArrowUp', 'ArrowDown', 'Tab'].includes(e.key) ||
      (e.key === ' ' && !run.contains(e.target) && !sound.contains(e.target))
    )
      stop();
  });
  // Keep long navigation links direct, including the skip link. Native anchor
  // navigation still handles history, focus, and opening a separate tab.
  document.addEventListener('click', (e) => {
    const link = e.target.closest('a[href^="#"]');
    if (!link || e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    stop();
    const target = document.getElementById(link.hash.slice(1));
    if (!target || reduceMotion.matches || Math.abs(target.getBoundingClientRect().top) >= innerHeight * 1.55)
      return;
    document.documentElement.style.scrollBehavior = 'smooth';
    requestAnimationFrame(() => document.documentElement.style.removeProperty('scroll-behavior'));
  });
  document.addEventListener('pointerdown', (event) => {
    if (!run.contains(event.target) && !sound.contains(event.target) && !sample.contains(event.target))
      stop();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      stop();
      music.pause();
    } else if (wantsSound && engaged) startSound();
    renderer?.setActive(visible && !document.hidden && !reduceMotion.matches);
  });
  section.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      jump(Math.max(0, Math.min(last, index + (e.key === 'ArrowRight' ? 1 : -1))));
    }
  });
  let downX = null;
  sample.onpointerdown = (e) => {
    downX = e.clientX;
    sample.setPointerCapture(e.pointerId);
  };
  sample.onpointercancel = () => {
    downX = null;
  };
  sample.onclick = (e) => {
    stop();
    const distance = downX === null || e.detail === 0 ? 0 : e.clientX - downX;
    downX = null;
    if (Math.abs(distance) > 44) {
      jump(Math.max(0, Math.min(last, index + (distance < 0 ? 1 : -1))));
    } else renderer?.act();
  };
  film.onpointermove = (e) => {
    if (e.pointerType === 'mouse')
      renderer?.look(e.clientX / innerWidth - 0.5, e.clientY / innerHeight - 0.5);
  };
  film.onpointerleave = () => renderer?.look(0, 0);
  // Remember the dish at press time. A scroll already in motion can advance
  // the chapter between a pointer going down and its click being dispatched.
  add.onpointerdown = () => {
    pressedItem = items[index];
    stop();
    window.scrollTo({ top: scrollY, behavior: 'instant' });
  };
  add.onpointercancel = () => {
    pressedItem = null;
  };
  add.onclick = (event) => {
    stop();
    const item = event.detail && pressedItem ? pressedItem : items[index];
    pressedItem = null;
    if (choices.has(item.id)) {
      openOrder();
      return;
    }
    choices.set(item.id, '');
    updateBag();
    if (item !== items[index]) jump(items.indexOf(item));
    status.textContent = item.name + ' ditambahkan ke pesanan.';
  };

  function soundLabel() {
    sound.innerHTML = icon(wantsSound ? 'volume' : 'muted');
    sound.setAttribute('aria-label', wantsSound ? 'Matikan musik' : 'Nyalakan musik');
    sound.setAttribute('aria-pressed', wantsSound);
  }
  function startSound() {
    music.volume = 0.35;
    music.play().catch(() => {
      if (!engaged || !wantsSound) return;
      wantsSound = false;
      soundLabel();
      const toast = get('.toast');
      get('.toast span').textContent = 'Musik belum bisa diputar.';
      toast.hidden = false;
      clearTimeout(timer);
      timer = setTimeout(() => {
        toast.hidden = true;
      }, 2400);
    });
  }
  sound.onclick = () => {
    wantsSound = !wantsSound;
    soundLabel();
    if (wantsSound) startSound();
    else music.pause();
  };

  // Match the presentation of the first and last 3D meshes to the tray in
  // screen space. The same path is used both ways, including manual scroll.
  const ease = (value) => {
    const v = clamp(value);
    return v * v * (3 - 2 * v);
  };
  let portrait = false;
  const measure = () => {
    portrait = getComputedStyle(get('.film-copy')).textAlign === 'center';
  };
  measure();
  window.addEventListener('resize', measure);
  function sync(top, bottom, anchor) {
    const h = anchor.height ?? film.offsetHeight;
    const { approach, focus, end } = anchor;
    const reduced = reduceMotion.matches;
    const onscreen = reduced ? top < h && bottom > 0 : approach > 0.085;
    const active = onscreen && (reduced ? top < h * 0.5 && bottom > h * 0.5 : approach > 0.72);
    const entered = onscreen && !visible;
    if (!onscreen && top < h && bottom > 0 && !navigator.connection?.saveData) load();
    if (onscreen !== visible) {
      visible = onscreen;
      section.classList.toggle('visible', visible);
      renderer?.setActive(visible && !reduced && !document.hidden);
    }
    if (active !== engaged) {
      engaged = active;
      section.classList.toggle('ready', active);
      if (!active) {
        if (playing) stop();
        music.pause();
      } else if (wantsSound) startSound();
    }
    if (!visible) return false;
    const value = reduced ? part : clamp(-top / Math.max(1, bottom - top - h)) * last;
    if (entered) {
      parked = undefined;
      renderer?.cut(value);
    }
    const reveal = reduced ? 1 : ease((approach - 0.65) / 0.24);
    section.style.setProperty('--reveal', reveal);
    scene.style.opacity = reduced ? 1 : ease((approach - 0.09) / 0.23);
    scene.style.setProperty(
      '--seal',
      reduced || end ? 0 : ease((approach - 0.24) / 0.19) * (1 - ease((approach - 0.59) / 0.18)) * 0.84
    );
    scene.style.setProperty('--turn', 45 * focus - 15 + 'deg');
    if (!reduced && focus < 1) {
      const w = anchor.frameWidth ?? film.clientWidth;
      const x = w * (portrait ? 0.5 : 0.7),
        y = h * (portrait ? 0.278 : h <= 600 ? 0.435 : 0.465);
      const r = 1 - focus,
        arc = Math.sin(focus * Math.PI);
      const dx = (anchor.x - x) * r + arc * w * (portrait ? (end ? -0.065 : 0.065) : end ? -0.04 : -0.19);
      const dy = (anchor.y - y) * r - arc * h * 0.055;
      const diameter = portrait ? Math.min(w * 0.6, h * 0.28) : Math.min(w * 0.38, h * 0.53);
      const start = Math.min(0.75, (anchor.width * (end ? 0.31 : 0.48)) / diameter);
      const scale = start * r + focus + 0.16 * arc;
      scene.style.transform =
        'translate3d(' +
        dx +
        'px,' +
        dy +
        'px,0) scale(' +
        scale +
        ') rotate(' +
        (end ? 34 : -36) * r +
        'deg)';
    } else scene.style.transform = 'none';
    display(value);
    if (entered) {
      const src = 'assets/tour/' + items[index].id + '.webp';
      if (still.getAttribute('src') !== src) still.src = src;
      load();
    }
    return active;
  }
  reduceMotion.addEventListener('change', () => {
    stop();
    renderer?.setActive(visible && !reduceMotion.matches);
    if (reduceMotion.matches) scene.classList.remove('three');
  });
  show(0);
  // Opening the page needs only the small WebGL tray. Prepare the kitchen
  // once a visitor shows intent, never download the music before pressing play.
  for (const link of document.querySelectorAll('a[href="#jelajah"]')) {
    for (const event of ['pointerenter', 'focus', 'touchstart'])
      link.addEventListener(event, load, { once: true, passive: true });
  }
  const hint = get('.scroll-hint');
  hint.addEventListener('click', (event) => {
    if (reduceMotion.matches || event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    stop();
    load();
    history.pushState(null, '', '#jelajah');
    section.focus({ preventScroll: true });
    travelTo(locationOf(0), 1450);
  });
  return { sync, updateSelection, travelling: () => playing || Boolean(glide) };
}
