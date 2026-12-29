'use strict';

/*
 * A small, orthographically textured relief, viewed from above. The rim
 * folds down to form the woven sides. Coordinates are in tray radii, +z
 * facing the viewer. This small opening renderer works before Three.js loads.
 */
window.createTray = function createTray(button, scene, initial) {
  const canvas = button.querySelector('canvas');
  const gl = canvas.getContext('webgl', { alpha: true, antialias: true, powerPreference: 'low-power' });
  if (!gl) return null;
  const program = gl.createProgram();
  function shader(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  shader(
    gl.VERTEX_SHADER,
    `
    attribute vec3 point;
    attribute vec3 surface;
    uniform vec2 tilt;
    uniform mediump vec4 flight;
    varying vec2 uv;
    varying float light;
    void main() {
      vec2 c = cos(tilt), s = sin(tilt);
      vec3 p = point;
      // The top crisp shares the tray's motion but has its own spin,
      // camber and height. The baked shadows stay below it.
      if(flight.x>.5){
        float a=flight.z;
        p.xy=mat2(cos(a),sin(a),-sin(a),cos(a))*p.xy*.48;
        p.z=.27+flight.y+.16*p.x+.04*p.y+.022*sin(point.x*8.)*cos(point.y*6.);
        p.y+=.13-flight.y*.18;
      }
      p.xz = mat2(c.x,-s.x,s.x,c.x) * p.xz;
      p.yz = mat2(c.y,-s.y,s.y,c.y) * p.yz;
      gl_Position = vec4(p.x / 1.09, -p.y / 1.09, -p.z*.72, 1.0 - p.z * .123);
      uv = surface.xy;
      light = surface.z * (1.0 - dot(s, vec2(.14,.085)) + dot(s,point.xy) * .29);
      if(flight.x>.5){
        uv=.5+point.xy*.55;
        light=1.04+point.x*.07-point.y*.13;
      }
      if(point.z < -.055){
        float theta=atan(point.y,point.x);
        float weave=.95+.10*sin(127.*theta+point.z*28.)+.085*cos(point.z*171.);
        light *= weave;
      }
    }`
  );
  shader(
    gl.FRAGMENT_SHADER,
    `
    precision mediump float;
    uniform sampler2D photo;
    uniform mediump vec4 flight;
    uniform float evening;
    varying vec2 uv;
    varying float light;
    void main() {
      vec4 pixel=texture2D(photo,uv);
      if(flight.x>.5){
        if(pixel.a<.08)discard;
        gl_FragColor=vec4(pixel.rgb*light,pixel.a*flight.w);
        return;
      }
      vec3 color = pixel.rgb;
      float shade=1.-smoothstep(.135,.265,length(uv-vec2(.52,.60)));
      color *= 1.-.53*shade*flight.w;
      float edge = smoothstep(.21,.57,length(uv - vec2(.42,.39)));
      color *= mix(vec3(1.),vec3(1.02,.90,.78) * (1. - .33 * edge), evening);
      gl_FragColor = vec4(color * light, 1.);
    }`
  );
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);
  const tilt = gl.getUniformLocation(program, 'tilt');
  const evening = gl.getUniformLocation(program, 'evening');
  const flight = gl.getUniformLocation(program, 'flight');
  const crisp = gl.createTexture();
  let readyAt = null;
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  const economy =
    navigator.connection?.saveData || navigator.hardwareConcurrency <= 4 || navigator.deviceMemory <= 4;
  const compact = matchMedia('(max-width: 900px), (pointer: coarse)').matches;
  const segments = economy ? 144 : compact ? 192 : 256;
  const rings = economy ? 26 : compact ? 32 : 38;
  // Radius, height, texture radius, and relative light across the lip.
  const rim = [
    [0.96, -0.04, 0.96, 0.98],
    [0.978, 0.012, 0.977, 1],
    [0.994, 0.009, 0.988, 1],
    [1, -0.01, 0.994, 0.95],
    [0.998, -0.049, 0.986, 0.81],
    [0.99, -0.062, 0.982, 0.64],
    [0.989, -0.081, 0.98, 0.84],
    [0.984, -0.106, 0.976, 0.73],
    [0.978, -0.13, 0.978, 0.78],
    [0.971, -0.145, 0.981, 0.56],
    [0.966, -0.155, 0.983, 0.78],
    [0.956, -0.173, 0.98, 0.72],
    [0.94, -0.185, 0.973, 0.37],
  ];
  const indices = [];
  for (let ring = 0; ring < rings + rim.length; ring++) {
    for (let i = 0; i < segments; i++) {
      const a = ring * segments + i;
      const b = ring * segments + ((i + 1) % segments);
      indices.push(a, b, a + segments, b, b + segments, a + segments);
    }
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  for (const [name, offset] of [
    ['point', 0],
    ['surface', 12],
  ]) {
    const location = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, 3, gl.FLOAT, false, 24, offset);
  }

  // Individual mounds follow each snack's position on its banana leaf.
  const centers = {
    rempeyek: [
      [-0.38, -0.32],
      [0.06, -0.55],
      [0.48, -0.18],
      [-0.5, 0.19],
      [0.22, 0.14],
      [-0.18, 0.45],
      [0.37, 0.46],
    ],
    donat: [
      [-0.34, -0.48],
      [0.34, -0.47],
      [-0.57, 0.04],
      [0, 0],
      [0.57, 0],
      [-0.26, 0.51],
      [0.32, 0.54],
    ],
    rengginang: [
      [-0.38, -0.37],
      [0.19, -0.53],
      [-0.54, 0.18],
      [0.52, -0.17],
      [0.44, 0.34],
      [0, -0.08],
      [-0.17, 0.45],
    ],
    odading: [
      [0, -0.54],
      [-0.48, -0.38],
      [0.48, -0.28],
      [-0.54, 0.05],
      [0.54, 0.23],
      [0, 0.52],
      [-0.15, -0.06],
      [0.2, 0],
    ],
  };
  function height(x, y, radius, dish) {
    const taper = Math.max(0, Math.min(1, (0.95 - radius) / 0.16));
    const width = dish === 'rempeyek' ? 0.41 : 0.31;
    let peak = 0;
    if (dish === 'popcorn') {
      peak = 0.7 + Math.sin(40 * x) * Math.cos(40 * y) * 0.16;
    } else {
      for (const [cx, cy] of centers[dish]) {
        let d = Math.hypot(x - cx, y - cy) / width;
        if (dish === 'donat') d = (d - 0.55) * 2;
        peak = Math.max(peak, 1 - d * d);
      }
    }
    return -0.049 + taper * (0.07 + (1 - radius) * 0.09 + peak * (dish === 'rempeyek' ? 0.045 : 0.11));
  }
  const meshes = new Map();
  function mesh(dish) {
    if (meshes.has(dish)) return meshes.get(dish);
    const vertices = [];
    for (let ring = 0; ring <= rings + rim.length; ring++) {
      const [radius, z, uv, shade] =
        ring > rings ? rim[ring - rings - 1] : [(0.945 * ring) / rings, null, (0.945 * ring) / rings, 1];
      for (let i = 0; i < segments; i++) {
        const angle = (i * 2 * Math.PI) / segments;
        const dx = Math.cos(angle),
          dy = Math.sin(angle);
        const x = dx * radius,
          y = dy * radius;
        vertices.push(x, y, z ?? height(x, y, radius, dish), 0.5 + (dx * uv) / 2, 0.5 + (dy * uv) / 2, shade);
      }
    }
    const data = new Float32Array(vertices);
    meshes.set(dish, data);
    return data;
  }

  let x = 0,
    y = 0,
    goalX = 0,
    goalY = 0,
    dusk = 0,
    travel = 0,
    raf = 0;
  let active = true,
    visible = true,
    previous = 0,
    elapsed = 0,
    force = true;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  function queue() {
    if (!raf && active && visible && !document.hidden && !motion.matches) raf = requestAnimationFrame(paint);
  }
  function paint(now) {
    raf = 0;
    if (!active || !visible || document.hidden || motion.matches) return;
    const delay = now - previous;
    const moving = Math.abs(x - goalX) + Math.abs(y - goalY) > 0.006;
    if (!force && elapsed > 1.6 && !moving && delay < (economy || compact ? 30 : 14)) {
      queue();
      return;
    }
    const dt = previous ? Math.min(0.08, delay / 1000) : 0.016;
    previous = now;
    elapsed += dt;
    const k = 1 - Math.exp(-dt * 8.5);
    x += (goalX - x) * k;
    y += (goalY - y) * k;
    const settle = Math.pow(Math.max(0, 1 - elapsed / 1.55), 3);
    const drift = elapsed * 0.64;
    const tx = 0.075 + 0.14 * Math.sin(drift) + x * 0.24 - 0.3 * travel;
    const ty = -0.51 + 0.105 * Math.sin(1.4 * drift) + y * 0.18 - 0.58 * settle - 0.48 * travel;
    gl.uniform2f(tilt, tx, ty);
    gl.uniform1f(evening, dusk);
    const age = elapsed - readyAt;
    const showCrisp = readyAt !== null && scene.dataset.dish === 'rempeyek' && dusk < 0.28;
    const alpha = showCrisp ? Math.min(1, age * 5, (0.28 - dusk) * 6) : 0;
    gl.uniform4f(flight, 0, 0, 0, alpha);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);
    if (showCrisp) {
      const fall = Math.max(0, 1 - age / 0.97);
      const bounce = 0.066 * Math.abs(Math.sin(12 * (age - 0.97))) * Math.exp(-Math.max(0, age - 0.97) * 4);
      const lift = 0.045 + 0.46 * fall + 0.056 * Math.sin(2 * drift) + bounce + travel * 0.94;
      const spin = -0.46 - 2.3 * fall * fall + 0.17 * Math.cos(drift) - travel * 1.5;
      gl.uniform4f(flight, 1, lift, spin, alpha);
      gl.bindTexture(gl.TEXTURE_2D, crisp);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.drawElements(gl.TRIANGLES, segments * rings * 6, gl.UNSIGNED_SHORT, 0);
      gl.disable(gl.BLEND);
      gl.bindTexture(gl.TEXTURE_2D, texture);
    }
    scene.style.setProperty('--sx', -x * 9 + 6 * Math.sin(drift) + 'px');
    scene.style.setProperty('--sy', -y * 7 + 6 + 4 * Math.cos(drift) + 'px');
    scene.style.setProperty('--shadow-x', Math.cos(tx));
    scene.style.setProperty('--shadow-y', Math.cos(ty) * 1.02);
    scene.style.setProperty('--px', x * 16 + 5 * Math.sin(drift) + 'px');
    scene.style.setProperty('--py', y * 13 + 6 * Math.cos(drift) + 'px');
    button.classList.add('live');
    force = false;
    if (!economy || elapsed < 1.6 || moving) queue();
  }
  function resize() {
    const size = Math.min(
      economy ? 680 : 1120,
      Math.ceil(canvas.clientWidth * Math.min(devicePixelRatio, 1.8))
    );
    if (canvas.width === size) return;
    canvas.width = canvas.height = size;
    gl.viewport(0, 0, size, size);
    force = true;
    queue();
  }
  function setDish(img, id) {
    if (!active) return;
    gl.bufferData(gl.ARRAY_BUFFER, mesh(id), gl.STATIC_DRAW);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    force = true;
    queue();
  }
  function reset() {
    goalX = goalY = 0;
    queue();
  }
  canvas.addEventListener('webglcontextlost', () => {
    active = false;
    button.classList.remove('live');
  });
  motion.addEventListener('change', () => {
    button.classList.remove('live');
    reset();
  });
  window.addEventListener('pointermove', (event) => {
    if (!visible || motion.matches) return;
    const box = scene.getBoundingClientRect();
    goalX = Math.max(-1, Math.min(1, (2 * (event.clientX - box.left)) / box.width - 1));
    goalY = Math.max(-1, Math.min(1, (2 * (event.clientY - box.top)) / box.height - 1));
    queue();
  });
  document.addEventListener('pointerleave', reset);
  button.addEventListener('pointercancel', reset);
  button.addEventListener('pointerup', reset);
  new ResizeObserver(resize).observe(button);
  resize();
  setDish(initial, scene.dataset.dish);
  if (!navigator.connection?.saveData) {
    const piece = new Image();
    piece.onload = () => {
      if (!active) return;
      gl.bindTexture(gl.TEXTURE_2D, crisp);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, piece);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      readyAt = elapsed > 1.4 ? elapsed - 1.45 : elapsed;
      force = true;
      queue();
    };
    piece.src = 'assets/scene/peyek.webp';
  }
  return {
    setDish,
    pose(value, phase, show) {
      if (!show) {
        visible = false;
        return;
      }
      if (visible && value === dusk && phase === travel) return;
      visible = true;
      dusk = value;
      travel = phase;
      force = true;
      queue();
    },
  };
};
