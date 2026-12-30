'use strict';

// Keep driver initialization, shader compilation, the relief mesh, and
// texture uploads away from input handling and layout on the main thread.
let tray;
self.onmessage = ({ data }) => {
  if (data.type === 'init') {
    tray = createRenderer(data);
    if (!tray) self.postMessage('fallback');
  } else if (tray) tray(data);
};

function createRenderer({ canvas, economy, compact }) {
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
  let crispReady = false;
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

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
    visible = false,
    previous = 0;

  let dish,
    reveal = false;
  function queue() {
    if (!raf && dish && visible && active) raf = requestAnimationFrame(paint);
  }
  function paint(now) {
    raf = 0;
    if (!active || !visible) return;
    const delay = now - previous;
    const moving = Math.abs(x - goalX) + Math.abs(y - goalY) > 0.006;
    const dt = previous ? Math.min(0.08, delay / 1000) : 0.016;
    previous = now;
    const k = 1 - Math.exp(-dt * 8.5);
    x += (goalX - x) * k;
    y += (goalY - y) * k;
    // Match the perspective of the two CSS layers at rest.
    const tx = 0.18 + x * 0.24 - 0.3 * travel;
    const ty = -0.4 + y * 0.18 - 0.48 * travel;
    gl.uniform2f(tilt, tx, ty);
    gl.uniform1f(evening, dusk);
    const showCrisp = crispReady && dish === 'rempeyek' && dusk < 0.28;
    const alpha = showCrisp ? Math.min(1, (0.28 - dusk) * 6) : 0;
    gl.uniform4f(flight, 0, 0, 0, alpha);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);
    if (showCrisp) {
      const lift = 0.077 + travel * 0.94;
      const spin = -0.4 - travel * 1.5;
      gl.uniform4f(flight, 1, lift, spin, alpha);
      gl.bindTexture(gl.TEXTURE_2D, crisp);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.drawElements(gl.TRIANGLES, segments * rings * 6, gl.UNSIGNED_SHORT, 0);
      gl.disable(gl.BLEND);
      gl.bindTexture(gl.TEXTURE_2D, texture);
    }

    if (reveal) {
      self.postMessage('ready');
      reveal = false;
    }
    // At rest, CSS carries the idle drift without redrawing the entire mesh.
    if (moving) queue();
  }
  canvas.addEventListener('webglcontextlost', () => {
    active = false;
    self.postMessage('fallback');
  });

  return (data) => {
    switch (data.type) {
      case 'size':
        if (canvas.width === data.size && canvas.height === data.size) return;
        canvas.width = canvas.height = data.size;
        gl.viewport(0, 0, data.size, data.size);
        break;
      case 'dish':
        dish = data.id;
        gl.bufferData(gl.ARRAY_BUFFER, mesh(data.id), gl.STATIC_DRAW);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, data.image);
        data.image.close();
        reveal = true;
        break;
      case 'crisp':
        gl.bindTexture(gl.TEXTURE_2D, crisp);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, data.image);
        data.image.close();
        gl.bindTexture(gl.TEXTURE_2D, texture);
        crispReady = true;
        break;
      case 'look':
        goalX = data.x;
        goalY = data.y;
        break;
      case 'pose':
        visible = data.show;
        travel = data.phase;
        dusk = data.value;
        break;
    }
    queue();
  };
}
