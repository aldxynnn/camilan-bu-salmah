import * as THREE from 'three';

const { sin, cos, PI, abs, min, max, sqrt } = Math;
const limit = (x) => min(1, max(0, x));
const ease = (v) => limit(v) ** 2 * (3 - 2 * limit(v));
const colors = [0xffbb66, 0xffefa3, 0x582516, 0xffdc82, 0xffda9b];
const compact = matchMedia('(max-width: 900px), (pointer: coarse)').matches;
const economy = navigator.hardwareConcurrency <= 4 || navigator.deviceMemory <= 4;

// Distance to a silhouette (including the hole in the ring doughnut). Two
// chamfer passes give each grid vertex an approximate distance in local units.
function distances(mask, n) {
  const values = new Float32Array(mask.length);
  for (let k = 0; k < mask.length; k++) {
    const col = k % n;
    values[k] =
      !mask[k] || !col || col === n - 1 || k < n || k >= n * (n - 1)
        ? 0
        : min(values[k - 1] + 1, values[k - n] + 1, values[k - n - 1] + 1.414, values[k - n + 1] + 1.414);
  }
  for (let k = values.length - n - 2; k >= n; k--) {
    if (values[k])
      values[k] = min(
        values[k],
        values[k + 1] + 1,
        values[k + n] + 1,
        values[k + n + 1] + 1.414,
        values[k + n - 1] + 1.414
      );
  }
  return values;
}

// Build both surfaces of a closed mesh. Displace the front using the shape
// of the food, then add a small amount of local relief from its texture.
// The two pieces of rempeyek share a jagged seam but move independently.
function foodGeometry(map, kind, half = 0) {
  const n = kind === 3 ? (compact || economy ? 42 : 58) : economy ? 80 : compact ? 100 : 132;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = n;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(map.image, 0, 0, n, n);
  const rgba = ctx.getImageData(0, 0, n, n).data;
  const mask = new Uint8Array(n * n);
  for (let i = 0; i < n * n; i++) {
    const x = i % n,
      y = Math.floor(i / n);
    const split =
      x - n / 2 + 2.3 * sin(y * 0.39) + 1.2 * sin(y * 1.15) + 0.8 * sin(y * 2.18) + 2.2 * sin(y * 0.126);
    if (!x || !y || x === n - 1 || y === n - 1) continue;
    if (rgba[i * 4 + 3] > 145 && (!half || (half < 0 ? split < 0 : split >= 0))) mask[i] = 1;
  }
  const dist = distances(mask, n);
  const positions = [],
    uv = [],
    indices = [],
    sides = [];
  const halfDepth = [0.042, 0.135, 0.32, 0.37, 0.35][kind];
  const vertex = (x, y) => y * (n + 1) + x;
  const count = (n + 1) * (n + 1);
  for (let y = 0; y <= n; y++)
    for (let x = 0; x <= n; x++) {
      const u = x / n,
        v = y / n;
      let a = 0,
        b = 0,
        depth = 0,
        light = 0;
      for (const dx of [-1, 0])
        for (const dy of [-1, 0]) {
          const k = (y + dy) * n + x + dx;
          if (!mask[k]) continue;
          a += x + dx + 0.5;
          b += y + dy + 0.5;
          depth += dist[k];
          light += (rgba[k * 4 + 1] + rgba[k * 4] * 0.5) / 382.5;
        }
      const m =
        (mask[y * n + x] || 0) +
        (mask[y * n + x - 1] || 0) +
        (mask[y * n + x - n] || 0) +
        (mask[y * n + x - n - 1] || 0);
      const k = max(1, m);
      const d = (max(0, depth / k - 0.82) * 2) / n;
      const border = limit(d / [0.12, 0.24, 0.35, 0.5, 0.65][kind]);
      const round = sqrt(border * (2 - border));
      const local = (light / k - 0.48) * [0.083, 0.11, 0.063, 0.17, 0.08][kind];
      const z = round * (halfDepth + local);
      positions.push((u - 0.5) * 2, (0.5 - v) * 2, m === 4 ? max(0.003, z) : 0.001);
      uv.push(a / k / n, 1 - b / k / n);
    }
  const outline = new Map();
  function edge(a, b) {
    sides.push(a, b, b + count, a, b + count, a + count);
    if (!outline.has(a)) outline.set(a, []);
    if (!outline.has(b)) outline.set(b, []);
    outline.get(a).push(b);
    outline.get(b).push(a);
  }
  for (let y = 1; y < n - 1; y++)
    for (let x = 1; x < n - 1; x++) {
      const i = y * n + x;
      if (!mask[i]) continue;
      const a = vertex(x, y),
        b = a + 1,
        c = a + n + 1,
        d = c + 1;
      indices.push(a, c, b, b, c, d, a + count, b + count, c + count, b + count, d + count, c + count);
      if (!mask[i - 1]) edge(a, c);
      if (!mask[i + 1]) edge(d, b);
      if (!mask[i - n]) edge(b, a);
      if (!mask[i + n]) edge(c, d);
    }
  // Round the contour along its connected edges before mirroring the surface.
  // Keep the UVs inside the food, away from transparent texels.
  for (let pass = 0; pass < 4; pass++) {
    const last = Float32Array.from(positions);
    for (const [v, neighbors] of outline) {
      if (neighbors.length !== 2) continue;
      const [a, b] = neighbors;
      for (let c = 0; c < 2; c++)
        positions[3 * v + c] = 0.4 * last[3 * v + c] + 0.3 * (last[3 * a + c] + last[3 * b + c]);
    }
    const step = 3 * (n + 1);
    for (let j = step + 5; j < last.length - step - 3; j += 3) {
      if (last[j] > 0.002)
        positions[j] = last[j] * 0.6 + 0.1 * (last[j - step] + last[j + step] + last[j - 3] + last[j + 3]);
    }
  }
  for (let i = 0; i < count; i++) {
    positions.push(
      positions[3 * i],
      positions[3 * i + 1],
      -positions[3 * i + 2] * (kind === 0 ? 0.56 : 0.92)
    );
    uv.push(uv[2 * i], uv[2 * i + 1]);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices.concat(sides));
  geometry.addGroup(0, indices.length, 0);
  geometry.addGroup(indices.length, sides.length, 1);
  geometry.computeVertexNormals();
  return geometry;
}

function randomSeries(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
const random = randomSeries(12358);
const signed = () => random() * 2 - 1;
const range = (low, high) => low + random() * (high - low);

function solid(map, kind, half = 0) {
  const surface = new THREE.MeshStandardMaterial({ map, roughness: kind === 2 ? 0.48 : 0.78 });
  const edge = new THREE.MeshStandardMaterial({
    color: [0xe8902b, 0xe89334, 0xc86c27, 0xffecb9, 0xda7027][kind],
    roughness: 0.84,
    side: THREE.DoubleSide,
  });
  return new THREE.Mesh(foodGeometry(map, kind, half), [surface, edge]);
}

function arrange(source, parent, x, y, z, size, rx, ry, rz) {
  const mesh = source.clone();
  mesh.position.set(x, y, z);
  mesh.scale.setScalar(size);
  mesh.rotation.set(rx, ry, rz);
  parent.add(mesh);
  return mesh;
}

// One instanced draw for all crumbs, grains or sprinkles in each scene.
function ingredients(group, kind) {
  const count = [116, 86, 175, 42, 78][kind];
  const dimensions = [
    [0.025, 0.019, 0.02],
    [0.046, 0.016, 0.017],
    [0.013, 0.048, 0.013],
    [0.048, 0.064, 0.035],
    [0.035, 0.018, 0.012],
  ][kind];
  const grain = new THREE.SphereGeometry(1, 8, 6);
  const shape =
    kind === 0
      ? new THREE.IcosahedronGeometry(1, 0)
      : kind === 2
        ? new THREE.CapsuleGeometry(0.98, 1.95, 3, 7)
        : grain;
  const material = new THREE.MeshStandardMaterial({ roughness: kind === 2 ? 0.38 : 0.69 });
  const cloud = new THREE.InstancedMesh(shape, material, count);
  cloud.frustumCulled = false;
  cloud.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  group.add(cloud);
  const specs = [];
  const temp = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    const size = range(0.36, 1.2) * (i % 12 === 0 ? 1.45 : 1);
    specs.push({
      theta: range(0, PI * 2),
      radius: range(1.12, 1.96),
      z: signed() * 0.67,
      speed: signed(),
      phase: random(),
      size,
      vel: range(1.1, 3.4),
      spin: range(2, 9),
    });
    cloud.setColorAt(i, new THREE.Color(colors[kind]).multiplyScalar(range(0.48, 1.27)));
  }
  return (time, age, crack) => {
    specs.forEach((v, i) => {
      const angle = v.theta + time * 0.07 * v.speed;
      const offset = v.radius + 0.1 * sin(time * 0.73 + v.phase * PI * 2);
      const x = cos(angle),
        y = sin(angle);
      const a = limit((age - v.phase * 0.28) / 1.38);
      const burst = age < 2 && a > 0 && a < 1;
      let scale = v.size * (0.39 + 0.29 * sin(time * 0.61 + v.theta * 31));
      let dx = x * offset,
        dy = y * offset * 0.75,
        dz = v.z;
      if (burst) {
        const envelope = ease(a * 12) * (1 - ease((a - 0.65) * 3));
        if (kind === 2 || kind === 4) {
          dx = x * (0.4 + v.phase * 0.83) + 0.06 * sin(v.spin * a);
          dy = 2.2 + y * 0.92 - 4.2 * a * a;
          dz = 0.54 + v.z * 0.38;
        } else {
          dx = (kind === 0 ? 0.06 : 0.4) * x + v.vel * x * a;
          dy = (v.phase - 0.5) * 1.6 + (v.vel * y + 1.5) * a - 3.75 * a * a;
          dz = 0.2 + v.z * (a * 3 + 0.4);
        }
        scale = v.size * envelope * 1.5;
      } else if (kind === 0 && crack > 0.1 && i % 3 === 0) {
        dx *= 0.095;
        scale *= 1.55;
        dy -= 0.07 * cos(time + 0.5 * i);
      }
      temp.position.set(dx, dy, dz);
      temp.rotation.set(
        v.theta + time * v.speed,
        angle * 2 + v.spin * a,
        v.spin + time * v.speed * 0.46 + v.spin * a
      );
      temp.scale.set(...dimensions).multiplyScalar(scale);
      temp.updateMatrix();
      cloud.setMatrixAt(i, temp.matrix);
    });
    cloud.instanceMatrix.needsUpdate = true;
  };
}

function chapter(kind, maps) {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);
  const particles = ingredients(body, kind);
  let animate;
  if (kind === 0) {
    const left = solid(maps.rempeyek, 0, -1),
      right = solid(maps.rempeyek, 0, 1);
    const whole = solid(maps.rempeyek, 0);
    body.add(whole, left, right);
    animate = (time, age, open) => {
      whole.visible = open < 0.01;
      left.visible = right.visible = !whole.visible;
      const distance = 0.17 * open;
      left.position.set(-distance, 0.034 * open, 0.08 * open);
      right.position.set(distance, -0.034 * open, -0.02 * open);
      left.rotation.set(-open * 0.02, -open * 0.27, open * 0.095);
      right.rotation.set(0.05 * open, 0.32 * open, -0.092 * open);
    };
  } else if (kind === 1) {
    const rice = solid(maps.rengginang, 1);
    const a = arrange(rice, body, -0.45, 0.42, -0.74, 0.8, -0.66, 0.35, 0.4);
    const b = arrange(rice, body, 0.45, -0.22, -0.59, 0.85, -0.33, -0.24, -1.1);
    const c = arrange(rice, body, -0.04, -0.04, 0.34, 0.88, -0.13, -0.16, 0.22);
    animate = (time, age) => {
      const turn = ease(age / 1.35) * PI * 2;
      a.rotation.z = 0.4 - turn + time * 0.08;
      b.rotation.z = -1.1 + turn * 0.5;
      c.rotation.z = 0.22 + turn + time * 0.09;
      c.rotation.x = -0.13 + 0.5 * sin(turn);
      c.position.y = -0.04 + 0.11 * sin(time * 1.1);
    };
  } else if (kind === 2) {
    const donut = solid(maps.donat, 2);
    body.add(donut);
    animate = (time, age, open, depart) => {
      donut.rotation.set(
        -0.32 * (1 - depart) + 0.06 * sin(time),
        0.11 * (1 - depart),
        time * 0.13 + ease(age / 1.5) * PI * 0.5
      );
    };
  } else if (kind === 3) {
    const pieces = [solid(maps.popcorn, 3), solid(maps['popcorn-2'], 3), solid(maps['popcorn-3'], 3)];
    const seed = solid(maps.jagung, 3);
    const kernels = [];
    for (let i = 0; i < 19; i++) {
      const angle = i * 2.4;
      const radius = i === 0 ? 0 : 0.42 + sqrt(i / 18) * 0.93;
      const kernel = arrange(pieces[i % 3], body, 0, 0, 0, 1, signed() * 0.45, signed() * 0.36, angle);
      kernels.push({
        kernel,
        angle,
        radius,
        z: i === 0 ? 0.57 : signed() * 0.73,
        size: i === 0 ? 0.59 : range(0.14, 0.35),
      });
    }
    const yellow = arrange(seed, body, 0, 0, 0.6, 0.35, 0, 0, 0.4);
    animate = (time, age) => {
      const pop = ease((age - 0.28) * 3.1);
      yellow.visible = age < 0.57;
      yellow.scale.setScalar((1 - pop) * 0.39);
      yellow.rotation.z = 0.4 + 0.18 * sin(49 * age);
      kernels.forEach(({ kernel, angle, radius, z, size }, i) => {
        const t = limit((age - 0.29 - i * 0.013) / 0.72);
        const bounce = sin(PI * t);
        kernel.scale.setScalar(size * (ease(t * 3) + 0.23 * bounce));
        kernel.position.set(
          radius * cos(angle) * (1 + 0.27 * bounce),
          radius * sin(angle) + 0.09 * sin(time * 1.4 + i) + bounce * 0.75,
          z
        );
        kernel.rotation.z = angle + time * 0.17 + t * PI * 2;
      });
    };
  } else {
    const bread = solid(maps.odading, 4);
    const first = arrange(bread, body, -0.34, 0.41, -0.6, 0.76, -0.51, 0.18, 0.44);
    const front = arrange(bread, body, 0.18, -0.1, 0.48, 0.79, -0.27, -0.24, -0.24);
    animate = (time, age) => {
      first.rotation.z = 0.38 + 0.1 * sin(time);
      front.rotation.z = -0.22 + 0.075 * cos(time * 1.2) + 0.13 * sin(PI * ease(age / 1.65));
      front.position.y = -0.1 + 0.07 * sin(time);
    };
  }
  let started = -100;
  return {
    group,
    act(time) {
      started = time;
    },
    render(time, difference, lookX, lookY) {
      const age = time - started;
      const depart = limit(difference * 1.35);
      const crack =
        kind === 0 ? max(ease((difference - 0.06) * 3.1), ease(age * 9) * (1 - ease((age - 1.05) * 1.6))) : 0;
      body.rotation.set(
        0.1 + 0.13 * sin(time * 0.48) + lookY * 0.47,
        -0.24 + 0.12 * cos(time * 0.6) + lookX * 0.67,
        -0.16 + 0.067 * sin(time * 0.63)
      );
      body.position.y = 0.04 * sin(time * 0.95);
      animate(time, age, crack, depart);
      particles(time, age, crack);
    },
  };
}

// Dust in the shafts of window light, with perspective and a soft circular falloff.
function motes(scene) {
  const geometry = new THREE.BufferGeometry();
  const points = [];
  for (let i = 0; i < (compact ? 280 : 520); i++) points.push(signed() * 6, signed() * 3.6, range(-41, 5));
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  const material = new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 }, factor: { value: 1 } },
    vertexShader: `uniform float time; uniform float factor; varying float brightness;
  void main(){
    vec3 p = position + vec3(.23*sin(time*.42+position.z),.2*cos(time*.53+position.x*3.),.0);
    vec4 v = modelViewMatrix*vec4(p,1.);
    gl_Position=projectionMatrix*v;
    gl_PointSize=clamp(factor*25./-v.z,1.,7.);
    brightness=(.6+.35*sin(time+position.z*2.))*smoothstep(0.,2.,-v.z)*(1.-smoothstep(7.,15.,-v.z));
  }`,
    fragmentShader: `varying float brightness;
   void main(){float a=1.-smoothstep(.06,.49,length(gl_PointCoord-.5));gl_FragColor=vec4(1.,.79,.43,a*brightness*.85);}`,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });
  scene.add(new THREE.Points(geometry, material));
  return material.uniforms;
}

// One reversible camera track in world space. The lens passes through the
// doughnut, between the two halves of rempeyek and across the popped kernels.
window.makeKitchen = async function makeKitchen(canvas, onLost, first = 0) {
  const context = canvas.getContext('webgl2', {
    antialias: !economy,
    alpha: true,
    powerPreference: 'low-power',
  });
  if (!context) return null;
  const renderer = new THREE.WebGLRenderer({ canvas, context, antialias: !economy, alpha: true });
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(28, 1, 0.15, 22);
  const lens = canvas.parentElement;
  const sky = new THREE.HemisphereLight(0xfff9f2, 0xffdeb9, 1.52);
  const key = new THREE.DirectionalLight(0xfff8f0, 1.98);
  const rim = new THREE.DirectionalLight(0xffd28f, 2.45);
  key.position.set(2, 3, 4);
  rim.position.set(3, 1, -2);
  scene.add(sky, key, rim);
  const dust = motes(scene);
  const loader = new THREE.TextureLoader();
  // Prepare only the requested chapter and its next neighbour. If a jump
  // outruns the network the DOM still has the matching lightweight image.
  const names = [
    ['rempeyek'],
    ['rengginang'],
    ['donat'],
    ['popcorn', 'popcorn-2', 'popcorn-3', 'jagung'],
    ['odading'],
  ];
  const stops = Array(names.length);
  const requested = new Set();
  async function prepare(index) {
    if (!names[index] || requested.has(index) || lost) return;
    requested.add(index);
    try {
      const maps = {};
      await Promise.all(
        names[index].map(async (name) => {
          const texture = await loader.loadAsync('assets/tour/' + name + '.webp');
          texture.colorSpace = THREE.SRGBColorSpace;
          texture.anisotropy = min(compact ? 2 : 4, renderer.capabilities.getMaxAnisotropy());
          maps[name] = texture;
        })
      );
      if (lost) return;
      const shot = chapter(index, maps);
      shot.group.position.z = -index * 9;
      shot.group.visible = false;
      scene.add(shot.group);
      stops[index] = shot;
      if (active && !frame) frame = requestAnimationFrame(draw);
    } catch {
      if (index === Math.round(target)) lens.classList.remove('three');
    }
  }
  let queued;
  function anticipate(value) {
    const current = Math.round(value);
    prepare(current);
    if (queued === current) return;
    queued = current;
    const neighbour =
      current === names.length - 1 || (current > 0 && value < progress) ? current - 1 : current + 1;
    const loadNext = () => {
      if (active && queued === current) prepare(neighbour);
    };
    if (window.requestIdleCallback) requestIdleCallback(loadNext, { timeout: 700 });
    else setTimeout(loadNext, 300);
  }

  let active = false,
    lost = false,
    frame = 0,
    mobile = false,
    elapsed = 0,
    previous = 0;
  let target = first,
    progress = first,
    interactingUntil = 0,
    scale = 1,
    aimX = 0,
    aimY = 0,
    x = 0,
    y = 0;
  function resize() {
    const w = lens.clientWidth,
      h = lens.clientHeight;
    if (!w || !h) return;
    mobile = getComputedStyle(document.querySelector('.film-copy')).textAlign === 'center';
    const small = h <= 600 && !mobile;
    const px = min(
      devicePixelRatio,
      economy ? 1.2 : mobile ? 1.6 : 1.5,
      sqrt((economy ? 620000 : mobile ? 850000 : 1500000) / (w * h))
    );
    renderer.setPixelRatio(px);
    renderer.setSize(w, h, false);
    dust.factor.value = px;
    const center = mobile ? [0.5, 0.278] : [0.7, small ? 0.435 : 0.465];
    camera.aspect = w / h;
    camera.setViewOffset(w, h, w * (0.5 - center[0]), h * (0.5 - center[1]), w, h);
    scale = mobile
      ? min(h < 670 ? 0.475 : 0.565, (1.2 * w) / h)
      : min(1.08, (0.765 * w) / h, small ? 0.9 : 1.08);
    camera.updateProjectionMatrix();
  }
  function draw(now) {
    frame = 0;
    if (!active || lost || document.hidden) return;
    const ready = stops[Math.round(target)];
    if (!ready) {
      lens.classList.remove('three');
      previous = 0;
      return;
    }
    const atRest =
      abs(target - progress) < 0.002 && abs(aimX - x) + abs(aimY - y) < 0.015 && elapsed >= interactingUntil;
    if (previous && atRest && now - previous < (economy ? 45 : 31)) {
      frame = requestAnimationFrame(draw);
      return;
    }
    const dt = previous ? min(0.065, (now - previous) / 1000) : 0.016;
    previous = now;
    elapsed += dt;
    const k = 1 - Math.exp(-dt * 13);
    x += (aimX - x) * k;
    y += (aimY - y) * k;
    progress += (target - progress) * (1 - Math.exp(-dt * 24));
    if (abs(progress - target) < 0.0005) progress = target;
    const i = Math.floor(progress),
      t = progress - i;
    const fraction = ease((t - 0.18) / 0.64);
    const path = i + fraction;
    const drift = sin(fraction * PI);
    camera.position.set(0.12 * x + 0.18 * drift, 0.1 * y + 0.07 * drift, 8 - 9 * path);
    camera.rotation.z = drift * 0.145 * (i % 2 === 0 ? 1 : -1);
    dust.time.value = elapsed;
    sky.intensity = 1.5 - (0.38 * path) / 4;
    key.position.x = 2.2 - path * 0.7;
    key.intensity = 2.08 + 0.19 * sin(elapsed * 0.6);
    rim.intensity = 2.35 + path * 0.34;
    for (let n = 0; n < stops.length; n++) {
      const s = stops[n];
      if (!s) continue;
      const d = path - n;
      s.group.visible = d > -0.85 && d < 0.865;
      if (!s.group.visible) continue;
      const outgoing = ease((d - 0.15) / 0.68);
      const incoming = ease((-d - 0.04) / 0.81);
      const through = n === 2;
      s.group.scale.setScalar(scale * [1, 0.87, 1, 0.745, 0.9][n] * (1 - incoming * 0.98));
      s.group.position.x = through ? 0 : (n % 2 ? 1 : -1) * (outgoing * 1.97 + incoming * 0.68);
      s.group.position.y = (through ? 0 : outgoing * 0.38) - incoming * 0.23;
      s.group.rotation.z = -incoming * 0.57 + outgoing * 0.4;
      s.render(elapsed, progress - n, x, y);
    }
    renderer.render(scene, camera);
    lens.classList.add('three');
    frame = requestAnimationFrame(draw);
  }
  canvas.addEventListener('webglcontextlost', () => {
    lost = true;
    cancelAnimationFrame(frame);
    onLost();
  });
  const observer = new ResizeObserver(resize);
  observer.observe(lens);
  resize();
  prepare(first);
  return {
    move(value) {
      target = value;
      if (active) {
        anticipate(value);
        if (!frame) frame = requestAnimationFrame(draw);
      }
    },
    cut(value) {
      progress = target = value;
    },
    look(dx, dy) {
      aimX = dx;
      aimY = dy;
    },
    act() {
      interactingUntil = elapsed + 1.9;
      stops[Math.round(target)]?.act(elapsed);
    },
    setActive(show) {
      active = show && !lost;
      if (active && !frame) {
        queued = undefined;
        anticipate(target);
        progress = target;
        previous = 0;
        frame = requestAnimationFrame(draw);
      } else if (!active) {
        cancelAnimationFrame(frame);
        frame = 0;
      }
    },
  };
};
