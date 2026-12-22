/* Geometria pura. Pontos são [lon, lat]; anéis são listas planas [lon, lat, lon, lat, …]. */
const RAD = Math.PI / 180;

/* desfaz o formato compacto: milésimos de grau, cada ponto como diferença do anterior */
export function unpackRing(q) {
  const out = new Float64Array(q.length);
  let x = 0, y = 0;
  for (let i = 0; i < q.length; i += 2) {
    x += q[i]; y += q[i + 1];
    out[i] = x / 1000; out[i + 1] = y / 1000;
  }
  return out;
}

export function makeShape(packed) {
  const rings = packed.map(unpackRing);
  let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity;
  for (const r of rings) for (let i = 0; i < r.length; i += 2) {
    if (r[i] < w) w = r[i]; if (r[i] > e) e = r[i];
    if (r[i + 1] < s) s = r[i + 1]; if (r[i + 1] > n) n = r[i + 1];
  }
  return { rings, w, s, e, n };
}

export function contains(shape, [x, y]) {
  if (x < shape.w || x > shape.e || y < shape.s || y > shape.n) return false;
  let hit = false;
  for (const r of shape.rings) for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
    const yi = r[i + 1], yj = r[j + 1];
    if ((yi > y) !== (yj > y) && x < (r[j] - r[i]) * (y - yi) / (yj - yi) + r[i]) hit = !hit;
  }
  return hit;
}

/* ponto da divisa mais próximo e distância em km (projeção plana local) */
export function nearest(shape, [px, py]) {
  const kx = Math.cos(py * RAD) * 111.32, ky = 110.57;
  let best = Infinity, bx = 0, by = 0;
  for (const r of shape.rings) for (let i = 0; i + 3 < r.length; i += 2) {
    const ax = (r[i] - px) * kx, ay = (r[i + 1] - py) * ky;
    const dx = (r[i + 2] - px) * kx - ax, dy = (r[i + 3] - py) * ky - ay;
    const len = dx * dx + dy * dy;
    const t = len ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len)) : 0;
    const x = ax + t * dx, y = ay + t * dy, d = x * x + y * y;
    if (d < best) { best = d; bx = x; by = y; }
  }
  return { km: Math.sqrt(best), point: [px + bx / kx, py + by / ky] };
}

export function distance([lon1, lat1], [lon2, lat2]) {
  const a = Math.sin((lat2 - lat1) * RAD / 2) ** 2
    + Math.cos(lat1 * RAD) * Math.cos(lat2 * RAD) * Math.sin((lon2 - lon1) * RAD / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(a));
}
