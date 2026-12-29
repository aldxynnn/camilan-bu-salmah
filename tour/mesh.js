// Pure mesh construction, shared by the worker and the fallback for restricted browsers.
const { sin, min, max, sqrt } = Math;
const limit = (x) => min(1, max(0, x));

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
export function buildMesh({ rgba, n, kind, half }) {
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

  return {
    positions: new Float32Array(positions),
    uv: new Float32Array(uv),
    triangles: new Uint16Array(indices.concat(sides)),
    edgeStart: indices.length,
  };
}
