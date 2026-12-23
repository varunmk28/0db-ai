// Every shape on the site is the same N cells, rearranged.
// A form stores, per cell: p(osition) s(cale) r(otation) and m = taper, tint, glow, phase.
// tint: -1 = hot, ungoverned noise · 0 = foam · 1 = signal teal

export const N = 2700;

let seed = 7;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const gauss = () => (rnd() + rnd() + rnd() - 1.5) / 1.5;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

class Builder {
  constructor() {
    this.cells = [];
  }
  add(x, y, z, sx, sy, sz, o = {}) {
    if (this.cells.length >= N) return this;
    this.cells.push([x, y, z, sx, sy, sz, o.rx || 0, o.ry || 0, o.rz || 0, o.taper || 0, o.tint || 0, o.glow || 0, o.phase ?? -1]);
    return this;
  }
  // Fill a box volume with a grid of cells
  fill(cx, cy, cz, w, h, d, nx, ny, nz, o = {}) {
    const gap = o.gap ?? 0.9;
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < ny; j++)
        for (let k = 0; k < nz; k++) {
          if (o.keep && !o.keep(i, j, k)) continue;
          const t = typeof o.tint === 'function' ? o.tint(i, j, k) : o.tint || 0;
          const g = typeof o.glow === 'function' ? o.glow(i, j, k) : o.glow || 0;
          this.add(
            cx + ((i + 0.5) / nx - 0.5) * w,
            cy + ((j + 0.5) / ny - 0.5) * h,
            cz + ((k + 0.5) / nz - 0.5) * d,
            (w / nx) * gap, (h / ny) * gap, (d / nz) * gap,
            { tint: t, glow: g, phase: o.phase }
          );
        }
    return this;
  }
  // A line of small cells that carries light pulses from a to b
  line(a, b, n, size = 0.09, o = {}) {
    const lift = o.lift || 0;
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      this.add(
        a[0] + (b[0] - a[0]) * t,
        a[1] + (b[1] - a[1]) * t + Math.sin(t * Math.PI) * lift,
        a[2] + (b[2] - a[2]) * t,
        size, size, size, { tint: o.tint ?? 0.6, glow: 0.1, phase: t * 0.999 + Math.floor((o.offset || 0) * 10) }
      );
    }
    return this;
  }
  floor(w, d, nx, nz, y, o = {}) {
    for (let i = 0; i < nx; i++)
      for (let k = 0; k < nz; k++) {
        const x = ((i + 0.5) / nx - 0.5) * w, z = ((k + 0.5) / nz - 0.5) * d;
        const e = Math.hypot(x / (w / 2), z / (d / 2));
        const s = 1 - smooth(0.55, 1.0, e);
        if (s <= 0.02) continue;
        this.add(x, y, z, (w / nx) * 0.94 * s, 0.05, (d / nz) * 0.94 * s, { tint: o.tint || 0 });
      }
    return this;
  }
  done(anchors = {}, opts = {}) {
    // Sort loosely by x so cells flow between forms rather than swapping at random
    if (!opts.keepOrder) {
      const k = this.cells.map((c) => [c[0] + gauss() * 1.6, c]);
      k.sort((a, b) => a[0] - b[0]);
      this.cells = k.map((e) => e[1]);
    }
    const real = this.cells.length;
    const out = { p: new Float32Array(N * 3), s: new Float32Array(N * 3), r: new Float32Array(N * 3), m: new Float32Array(N * 4), anchors, ...opts };
    for (let i = 0; i < N; i++) {
      // Spare cells hide at zero size inside an existing one
      const src = Math.floor((i / N) * real);
      const spare = real < N && i > 0 && Math.floor(((i - 1) / N) * real) === src;
      const c = this.cells[src];
      for (let a = 0; a < 3; a++) {
        out.p[i * 3 + a] = c[a];
        out.s[i * 3 + a] = spare ? 0 : c[3 + a];
        out.r[i * 3 + a] = c[6 + a];
      }
      for (let a = 0; a < 4; a++) out.m[i * 4 + a] = c[9 + a];
    }
    return out;
  }
}

/* ---------- The chamber: a concave wall of sound-absorbing wedges ---------- */

function wall({ aspect = 1.6, flat = 0, spot = null, center = false }) {
  const b = new Builder();
  // Tiles of three foam wedges, each tile turned against its neighbours, as in a real anechoic room
  const cols = 34, rows = 26, T = 1.02, w = T / 3, R = 27;
  const wide = aspect > 1;
  // The quiet zone: wedges lie flat behind the words
  const q = center
    ? { x: 0, y: 0, rx: 9, ry: 4.4 }
    : wide ? { x: -5.8, y: -0.3, rx: 8.6, ry: 5.4 } : { x: 0, y: -2.6, rx: 6, ry: 4.3 };
  const c = spot || (wide ? { x: 6.0, y: 0.7 } : { x: 0.6, y: 3.6 });
  // Snap the lit core to a whole tile
  const snap = (v, n) => (Math.round(v / T + n / 2 - 0.5) + 0.5 - n / 2) * T;
  const core = { x: snap(c.x, cols), y: snap(c.y, rows) };
  for (let i = 0; i < cols; i++)
    for (let j = 0; j < rows; j++) {
      const turned = (i + j) % 2, cu = (i + 0.5 - cols / 2) * T, cv = (j + 0.5 - rows / 2) * T;
      const isCore = Math.hypot(cu - core.x, cv - core.y) < T * 0.4;
      for (let k = -1; k <= 1; k++) {
        const u = cu + (turned ? 0 : k * w), v = cv + (turned ? k * w : 0);
        const a = u / R, e = v / (R * 1.5);
        const z = (1 - Math.cos(a)) * R + (1 - Math.cos(e)) * R * 1.5;
        const d = Math.hypot((u - q.x) / q.rx, (v - q.y) / q.ry);
        const loud = Math.pow(smooth(0.66, 1.5, d), 1.35) * (1 - flat);
        const dc = Math.hypot(u - core.x, v - core.y), well = smooth(0.4, 3.4, dc);
        const h = 0.05 + loud * (0.3 + 1.5 * well);
        const lit = Math.exp(-(dc * dc) / 3.0);
        b.add(Math.sin(a) * R, v, z, w * 0.96, T * 0.985, isCore ? 0.3 : h, {
          ry: -a, rx: e, rz: turned ? Math.PI / 2 : 0,
          taper: isCore ? 0.1 : smooth(0.05, 0.3, h), tint: lit * (flat ? 0.75 : 1), glow: isCore ? 1.2 : lit * 0.2,
        });
      }
    }
  const lean = flat || center ? { rx: 0, ry: 0 } : wide ? { rx: 0.1, ry: -0.5 } : { rx: 0.2, ry: -0.3 };
  return b.done({}, { keepOrder: true, isWall: true, view: { ...lean, s: 1, free: 0 } });
}

/* ---------- The eight building blocks around one core ---------- */

export const MODULES = [
  'behavioral-growth-ai', 'assessment-automation-ai', 'data-matrix', 'workflow-orchestration',
  'messaging-engine', 'secure-compliant-architecture', 'core-libraries', 'agentic-ai-harness',
];
const modAngle = [-112, -68, -20, 18, 58, 122, 162, 200];

const sculpt = {
  'behavioral-growth-ai'(b, x, y, z, u) {
    [2, 4, 6, 9].forEach((h, i) => b.fill(x + (i - 1.5) * u * 2.5, y + (h * u) / 2, z, u * 2, h * u, u * 2, 2, h, 2, { tint: i === 3 ? 0.9 : i * 0.12 }));
  },
  'assessment-automation-ai'(b, x, y, z, u) {
    b.fill(x, y + u * 4.5, z, u * 7, u * 9, u, 7, 9, 1, {});
    [2, 4.5, 7].forEach((r) => {
      b.add(x - u * 2, y + u * r, z + u * 0.8, u * 1.2, u * 1.2, u * 0.7, { tint: 1, glow: 0.35 });
      b.fill(x + u * 1.1, y + u * r, z + u * 0.7, u * 3, u * 0.6, u * 0.5, 3, 1, 1, { tint: 0.25, gap: 1 });
    });
  },
  'data-matrix'(b, x, y, z, u) {
    [0, 1, 2].forEach((l) => {
      b.fill(x, y + u * (1.2 + l * 2.9), z, u * 7, u * 2.1, u * 7, 7, 1, 7, {
        keep: (i, _, k) => Math.hypot(i - 3, k - 3) < 3.6, tint: l === 1 ? 0.95 : 0.05,
      });
    });
  },
  'workflow-orchestration'(b, x, y, z, u) {
    const n = (nx, ny, t) => b.fill(x + nx * u, y + ny * u, z, u * 3, u * 3, u * 2, 3, 3, 2, { tint: t });
    n(0, 7.5, 0.95); n(-3.4, 2, 0.1); n(3.4, 2, 0.1);
    b.fill(x, y + u * 2, z, u * 3.6, u * 0.6, u * 0.6, 4, 1, 1, { tint: 0.7, gap: 1 });
    b.fill(x, y + u * 4.4, z, u * 0.6, u * 3.2, u * 0.6, 1, 4, 1, { tint: 0.7, gap: 1 });
  },
  'messaging-engine'(b, x, y, z, u) {
    b.fill(x, y + u * 0.8, z, u * 7, u * 1.3, u * 7, 6, 1, 6, { tint: 0.05 });
    b.fill(x, y + u * 3, z, u * 7, u * 1.3, u * 7, 6, 1, 6, { tint: 0.75 });
    [5, 3, 1].forEach((n, i) => b.fill(x, y + u * (5 + i * 1.25), z, u * n * 1.2, u * 1.2, u * n * 1.2, n, 1, n, { tint: 0.05 }));
  },
  'secure-compliant-architecture'(b, x, y, z, u) {
    const rows = ['1111111', '1111111', '1111111', '1111111', '0111110', '0111110', '0011100', '0001000'];
    const chk = new Set(['5,2', '4,3', '3,4', '2,3']);
    rows.forEach((r, j) => [...r].forEach((c, i) => {
      if (c === '0') return;
      const on = chk.has(`${i},${j}`);
      b.add(x + (i - 3) * u * 1.05, y + (8.4 - j) * u * 1.05, z + (on ? u * 0.45 : 0), u * 0.97, u * 0.97, u * (on ? 1.9 : 1.2), { tint: on ? 1 : 0.05, glow: on ? 0.35 : 0 });
    }));
  },
  'core-libraries'(b, x, y, z, u) {
    [[-1, 0, -1], [1, 0, -1], [-1, 0, 1], [1, 0, 1], [-1, 1, -1], [1, 1, -1], [0, 2, -1]].forEach(([i, j, k], n) =>
      b.fill(x + i * u * 1.75, y + u * (1.5 + j * 3.2), z + k * u * 1.75, u * 3, u * 3, u * 3, 2, 2, 2, { tint: n === 3 ? 0.95 : 0.05, gap: 0.94 }));
  },
  'agentic-ai-harness'(b, x, y, z, u) {
    [0, 1, 2].forEach((l) => b.fill(x, y + u * (1 + l * 2.7), z, u * 7, u * 0.9, u * 7, 6, 1, 6, { tint: l === 0 ? 1 : 0.05, glow: l === 0 ? 0.12 : 0 }));
  },
};

function blocks({ aspect = 1.6 }) {
  const b = new Builder();
  const wide = aspect > 1;
  const RX = wide ? 7.4 : 4.7, RZ = wide ? 5.3 : 6.4, u = 0.2;
  const anchors = {};
  // Core: eight cubes, one lit
  b.fill(0, 0.12, 0, 3.9, 0.24, 3.9, 1, 1, 1, { gap: 1 });
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) for (let k = 0; k < 2; k++) {
    const lit = i === 0 && j === 1 && k === 1;
    b.fill((i - 0.5) * 1.42, 1 + j * 1.42, (k - 0.5) * 1.42, 1.28, 1.28, 1.28, 4, 4, 4, { gap: 0.97, tint: lit ? 1 : 0.12 + j * 0.05, glow: lit ? 0.55 : 0 });
  }
  MODULES.forEach((id, n) => {
    const a = (modAngle[n] * Math.PI) / 180;
    const x = Math.cos(a) * RX, z = Math.sin(a) * RZ;
    b.add(x, 0.1, z, 2.3, 0.2, 2.3, { tint: 0 });
    sculpt[id](b, x, 0.24, z, u);
    const k = 1.4 / Math.hypot(x, z), c = 2.2 / Math.hypot(x, z);
    b.line([x * c, 0.1, z * c], [x * (1 - k), 0.1, z * (1 - k)], 12, 0.1, { offset: n / 10 });
    anchors[id] = [x, 2.35, z];
  });
  anchors.models = [0, 3.3, -RZ - 0.6];
  anchors.foundation = [0, 0.1, RZ + 0.9];
  b.floor(24, 17, 44, 31, -0.06);
  return b.done(anchors, { view: { rx: 0.62, ry: 0, s: wide ? 0.79 : 0.6, free: 0.16, x: wide ? 1.35 : 0, y: wide ? -1.15 : 0.2 }, wide: true });
}

/* ---------- Data matrix: noise, cleansing, lattice, analytics ---------- */

const LX = 27, LY = 10, LZ = 10, LS = 0.44;
const lat = (i, j, k) => [(i - (LX - 1) / 2) * LS, (j - (LY - 1) / 2) * LS, (k - (LZ - 1) / 2) * LS];
const each = (fn) => {
  for (let i = 0; i < LX; i++) for (let j = 0; j < LY; j++) for (let k = 0; k < LZ; k++) fn(i, j, k);
};
const scatter = (b, x, spread, hot) => {
  const s = 0.12 + Math.pow(rnd(), 2) * 0.42;
  b.add(x + gauss() * 3.2, gauss() * spread, gauss() * spread, s * (0.6 + rnd() * 0.9), s * (0.6 + rnd() * 0.7), s, {
    rx: rnd() * 6, ry: rnd() * 6, rz: rnd() * 6, tint: rnd() < hot ? -0.35 - rnd() * 0.65 : 0,
  });
};
const viewLattice = { rx: 0.36, ry: -0.62, s: 0.78, free: 0.12, y: 0.2 };

function noise() {
  const b = new Builder();
  each((i) => scatter(b, (i - LX / 2) * LS * 1.15, 4.6, 0.72));
  return b.done({}, { view: viewLattice });
}
function half() {
  const b = new Builder();
  each((i, j, k) => {
    const [x, y, z] = lat(i, j, k);
    const order = smooth(8, 15, i + (rnd() - 0.5) * 3);
    if (order < 0.5) scatter(b, x * 1.15 - 0.6, 1.4 + (1 - i / 14) * 3, 0.62 * (1 - order));
    else b.add(x, y, z, LS * 0.84, LS * 0.84, LS * 0.84, { tint: smooth(12, 24, i) * 0.8, rx: (1 - order) * rnd(), ry: (1 - order) * rnd() });
  });
  return b.done({}, { view: viewLattice });
}
function lattice() {
  const b = new Builder();
  each((i, j, k) => {
    const [x, y, z] = lat(i, j, k);
    b.add(x, y, z, LS * 0.84, LS * 0.84, LS * 0.84, { tint: 0.3 + 0.7 * smooth(0, LX, i + rnd() * 6), glow: rnd() < 0.03 ? 0.7 : 0 });
  });
  return b.done({}, { view: viewLattice });
}
function analytics() {
  const b = new Builder();
  each((i, j, k) => {
    const h = 0.7 + 1.7 * (0.5 + 0.5 * Math.sin(i * 0.33 + k * 0.42)) + 2.6 * Math.exp(-((i - 19) ** 2 + (k - 4) ** 2) / 26);
    const [x, , z] = lat(i, j, k);
    b.add(x, -2.1 + ((j + 0.5) / LY) * h, z, LS * 0.8, (h / LY) * 0.98, LS * 0.8, { tint: smooth(0.6, 4.4, h) * (0.3 + (j / LY) * 0.7), glow: j === LY - 1 && h > 3.3 ? 0.4 : 0 });
  });
  return b.done({}, { view: { ...viewLattice, rx: 0.5 } });
}

/* ---------- The harness: a private courtyard, a ring, models inside, frontier outside ---------- */

function harness({ aspect = 1.6 }) {
  const b = new Builder();
  const S = 7.4, n = 26, h = 0.3;
  for (let side = 0; side < 4; side++)
    for (let i = 0; i < n; i++)
      for (let j = 0; j < 3; j++) {
        const t = ((i + 0.5) / n - 0.5) * S;
        // Two gates: workflows come in on the left, generic tasks leave on the right
        if ((side === 1 || side === 3) && Math.abs(t) < 0.62) continue;
        const [x, z] = side === 0 ? [t, -S / 2] : side === 1 ? [S / 2, t] : side === 2 ? [t, S / 2] : [-S / 2, t];
        b.add(x, 0.18 + j * h, z, 0.27, h * 0.9, 0.27, { tint: j === 2 ? 0.95 : 0.12, glow: j === 2 ? 0.22 : 0 });
      }
  const arcs = [[-150, -36], [-24, 84], [96, 198]];
  arcs.forEach(([a0, a1], g) => {
    for (let i = 0; i < 40; i++)
      for (let r = 0; r < 2; r++)
        for (let j = 0; j < 3; j++) {
          const a = ((a0 + ((a1 - a0) * (i + 0.5)) / 40) * Math.PI) / 180, R = 2.45 + r * 0.27;
          b.add(Math.cos(a) * R, 0.2 + j * 0.26, Math.sin(a) * R, 0.17, 0.23, 0.24, { ry: -a, tint: 0.35 + g * 0.2, glow: j === 2 ? 0.12 : 0 });
        }
  });
  [[-0.62, -0.5], [0.72, -0.42], [0.05, 0.78]].forEach(([x, z], i) =>
    b.fill(x, 0.68, z, 0.98, 0.98, 0.98, 5, 5, 5, { gap: 0.95, tint: i === 2 ? 1 : 0.55, glow: i === 2 ? 0.45 : 0.12 }));
  // Frontier models: outside, uncoloured
  [[6.9, -1.35, 3], [7.1, 1.3, 3]].forEach(([x, z, r]) => {
    const u = 0.26;
    for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) for (let k = -r; k <= r; k++) {
      const d = Math.hypot(i, j, k);
      if (d > r + 0.2 || d < r - 1.1) continue;
      b.add(x + i * u, 1.0 + j * u, z + k * u, u * 0.9, u * 0.9, u * 0.9, {});
    }
  });
  b.line([2.9, 0.3, 0], [6.2, 0.3, 0], 18, 0.11, { tint: 0.1 });
  b.line([-7.4, 0.3, 0], [-2.9, 0.3, 0], 24, 0.13, { tint: 0.8, offset: 0.3 });
  b.fill(-7.7, 0.5, 0, 1, 0.8, 2, 3, 3, 6, { tint: 0.2 });
  b.floor(S - 0.3, S - 0.3, 26, 26, 0);
  const wide = aspect > 1;
  return b.done(
    {
      workflows: [-7.7, 1.2, 0], harness: [-1.2, 1.1, -3.7], memory: [0.7, 1.05, -2.55], guardrails: [2.35, 0.95, 1.2], gates: [-2.1, 0.95, 2.0],
      private: [0.05, 1.5, 0.2], boundary: [0, 0.9, 3.7], generic: [4.9, 0.5, 0], frontier: [7, 2.1, 0],
    },
    { view: { rx: 0.72, ry: wide ? -0.3 : -0.55, s: wide ? 0.82 : 0.5, free: 0.12, y: 0 }, wide: true }
  );
}

/* ---------- One small step, then the next ten ---------- */

function stairs() {
  const b = new Builder();
  const w = 0.84, rise = 0.42;
  for (let s = 0; s < 10; s++)
    b.fill((s - 4.5) * w, -2.1 + ((s + 1) * rise) / 2, 0, w, (s + 1) * rise, 3.4, 2, (s + 1) * 2, 12, { gap: 0.95, tint: s === 0 ? 1 : 0.03 + s * 0.012, glow: s === 0 ? 0.4 : 0 });
  const anchors = {};
  for (let s = 0; s < 10; s++) anchors['s' + s] = [(s - 4.5) * w, -2.1 + (s + 1) * rise, 1.7];
  return b.done(anchors, { view: { rx: 0.42, ry: -0.62, s: 0.94, free: 0.14, y: 0.1 } });
}

/* ---------- Harness, components, your intelligence: three layers ---------- */

function layers() {
  const b = new Builder();
  const W = 7.6, D = 4.8, gx = 29, gz = 19;
  b.fill(0, 2.3, 0, W, 0.42, D, gx, 1, gz, { gap: 1, keep: (i, _, k) => i % 2 === 0 || k % 2 === 0, tint: 0.05 });
  const cuts = [[0, 9, 0, 6], [10, 18, 0, 8], [19, 28, 0, 5], [0, 6, 7, 18], [7, 18, 9, 18], [19, 28, 6, 12], [19, 28, 13, 18]];
  cuts.forEach(([x0, x1, z0, z1], n) => {
    const nx = x1 - x0 + 1, nz = z1 - z0 + 1, c = W / gx, d = D / gz;
    b.fill(-W / 2 + ((x0 + x1 + 1) / 2) * c, 0.1 + (n % 3) * 0.06, -D / 2 + ((z0 + z1 + 1) / 2) * d, nx * c - 0.1, 0.55, nz * d - 0.1, nx, 1, nz, { gap: 0.99, tint: n === 4 ? 0.95 : 0.04 + n * 0.05, glow: n === 4 ? 0.12 : 0 });
  });
  b.fill(0, -2.15, 0, W, 0.34, D, 24, 1, 15, { gap: 1, tint: 0.1 });
  for (let i = 0; i < 9; i++) b.fill(-W / 2 + 0.55 + i * 0.81, -2.05, D / 2 + 0.28, 0.5, 0.5, 0.5, 3, 3, 3, { tint: i === 4 ? 1 : 0.75, glow: 0.3 });
  return b.done({ harness: [W / 2, 2.3, D / 2], components: [W / 2, 0.1, D / 2], intelligence: [W / 2, -2.15, D / 2] }, { view: { rx: 0.5, ry: -0.6, s: 0.92, free: 0.14, y: 0 } });
}

/* ---------- A workflow: six stations, one lit path ---------- */

function path({ aspect = 1.6 }) {
  const b = new Builder();
  const wide = aspect > 1;
  const pts = [[-4.6, -2.6], [-1.6, -2.9], [1.5, -1.7], [2.2, 0.8], [-0.6, 1.9], [-3.6, 1.7]].map(([x, z]) => [x * (wide ? 1 : 0.8), z]);
  const anchors = {};
  pts.forEach(([x, z], i) => {
    const h = [0.8, 1.3, 0.9, 1.7, 1.1, 0.7][i];
    b.fill(x, h / 2 + 0.05, z, 1.15, h, 1.15, 5, Math.round(h * 4.4), 5, { gap: 0.95, tint: i === 3 ? 1 : 0.1 + i * 0.05, glow: i === 3 ? 0.4 : 0 });
    anchors['n' + i] = [x, h + 0.35, z];
    if (i < 5) b.line([x, 0.12, z], [pts[i + 1][0], 0.12, pts[i + 1][1]], 22, 0.11, { offset: i / 10, tint: 0.9 });
  });
  b.floor(15, 11, 46, 34, -0.04);
  return b.done(anchors, { view: { rx: 0.68, ry: -0.3, s: 0.92, free: 0.12, y: -0.3 } });
}

/* ---------- Security: shells inside shells ---------- */

function vault() {
  const b = new Builder();
  const shell = (n, size, gap, o, open) => {
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) for (let k = 0; k < n; k++) {
      if (![i, j, k].some((v) => v === 0 || v === n - 1)) continue;
      if (open(i / (n - 1), j / (n - 1), k / (n - 1))) continue;
      const c = (v) => ((v + 0.5) / n - 0.5) * size;
      b.add(c(i), c(j), c(k), (size / n) * gap, (size / n) * gap, (size / n) * gap, o(i, j, k));
    }
  };
  // Each shell is cut away at one corner so you can see the one inside it
  shell(16, 6.2, 0.86, (i, j) => ({ tint: 0.02 + (j / 16) * 0.05 }), (x, y, z) => x + y + z > 1.62);
  shell(11, 3.9, 0.88, () => ({ tint: 0.42 }), (x, y, z) => x + y + z > 1.95);
  shell(6, 1.7, 0.94, () => ({ tint: 1, glow: 0.55 }), () => false);
  return b.done({ subnet: [-3.1, 2.2, 3.1], gateway: [0.3, 1.1, 1.0] }, { view: { rx: 0.52, ry: -0.76, s: 0.94, free: 0.2, y: 0.1 } });
}

/* ---------- Counted forms: twelve systems, four industries, six domains ---------- */

function twelve() {
  const b = new Builder();
  const hs = [1.7, 0.9, 1.3, 1.1, 2.3, 1.5, 0.8, 1.9, 1.2, 2.0, 1.0, 1.6];
  for (let n = 0; n < 12; n++) {
    const i = n % 4, k = Math.floor(n / 4), h = hs[n];
    b.fill((i - 1.5) * 1.95, h / 2 - 1.2, (k - 1) * 1.95, 1.5, h, 1.5, 6, 6, 6, { gap: 0.95, tint: [4, 9, 2].includes(n) ? 0.95 : 0.05, glow: n === 4 ? 0.25 : 0 });
  }
  b.fill(0, -1.4, 0, 8.2, 0.24, 6.2, 9, 1, 7, { gap: 0.985 });
  return b.done({}, { view: { rx: 0.6, ry: -0.55, s: 0.96, free: 0.16, y: 0.1 } });
}
function four() {
  const b = new Builder();
  b.fill(0, -1.75, 0, 7.2, 0.5, 7.2, 22, 1, 22, { gap: 0.96, tint: (i, _, k) => (Math.hypot(i - 10.5, k - 10.5) < 5 ? 0.9 : 0.15), glow: (i, _, k) => (Math.hypot(i - 10.5, k - 10.5) < 3 ? 0.3 : 0) });
  [[-1, -1, 3.0], [1, -1, 2.0], [-1, 1, 1.6], [1, 1, 2.5]].forEach(([x, z, h], n) =>
    b.fill(x * 1.75, h / 2 - 1.2, z * 1.75, 2.5, h, 2.5, 8, 8, 8, { gap: 0.95, tint: (_, j) => (j === 7 ? 0.85 : 0.04 + n * 0.03) }));
  return b.done({}, { view: { rx: 0.56, ry: -0.72, s: 0.94, free: 0.16, y: -0.1 } });
}
function six() {
  const b = new Builder();
  for (let n = 0; n < 6; n++) {
    const a = (n / 6) * Math.PI * 2 + 0.3, x = Math.cos(a) * 2.9, z = Math.sin(a) * 2.9;
    const h = 1.5 + (n % 3) * 0.6;
    b.fill(x, h / 2 - 1.3, z, 1.75, h, 1.75, 7, 8, 7, { gap: 0.95, tint: n === 1 ? 0.95 : 0.04, glow: n === 1 ? 0.2 : 0 });
    b.line([x * 0.25, -1.2, z * 0.25], [x * 0.68, -1.2, z * 0.68], 8, 0.12, { offset: n / 10, tint: 0.9 });
  }
  b.fill(0, -0.95, 0, 1, 1, 1, 5, 5, 5, { tint: 1, glow: 0.5 });
  return b.done({}, { view: { rx: 0.62, ry: -0.3, s: 1, free: 0.2, y: 0.1 } });
}
// Built inside real companies: one block leaves, and starts the next
function cube() {
  const b = new Builder();
  const n = 13, c = 0.36;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) for (let k = 0; k < n; k++) {
    const out = i >= 8 && j >= 8 && k >= 8;
    const d = out ? 1.5 : 0;
    const v = (q) => (q - (n - 1) / 2) * c;
    b.add(v(i) + d, v(j) + d * 0.75, v(k) + d, c * 0.93, c * 0.93, c * 0.93, { tint: out ? 1 : 0.02 + 0.1 * (j / n), glow: out ? 0.25 : 0 });
  }
  return b.done({}, { view: { rx: 0.46, ry: -0.74, s: 0.92, free: 0.2, y: -0.3 } });
}

// One building block, up close: its sculpture re-cut into finer cells
function block(id) {
  const b = new Builder();
  sculpt[id](b, 0, 0, 0, 0.62);
  const src = b.cells, m = Math.max(1, Math.floor(Math.cbrt((N - 380) / src.length)));
  b.cells = [];
  const lift = id === 'data-matrix' ? -2.7 : -2.6;
  for (const c of src) {
    const [x, y, z, sx, sy, sz, , , , , tint, glow] = c;
    b.fill(x, y + lift, z, sx, sy, sz, m, m, m, { gap: 0.965, tint, glow });
  }
  b.floor(9, 9, 21, 21, lift - 0.12);
  return b.done({}, { view: { rx: 0.42, ry: -0.58, s: 0.95, free: 0.2, y: 0 } });
}

const make = {
  wall, blocks, noise, half, lattice, analytics, harness, stairs, layers, path, vault, twelve, four, six, cube,
  calm: (o) => wall({ ...o, flat: 1, spot: { x: 60, y: 60 } }),
  // One lit cell in a silent room
  one: (o) => wall({ ...o, flat: 1, spot: o.aspect > 1 ? { x: 6.2, y: 1.2 } : { x: 0, y: 4 } }),
  hush: (o) => wall({ ...o, center: true, spot: { x: 0, y: -4.4 } }),
};

const cache = new Map();
export function getForm(name, aspect) {
  const key = name + (aspect > 1 ? ':w' : ':n');
  if (!cache.has(key)) {
    seed = 7 + name.length * 131;
    cache.set(key, name.startsWith('block:') ? block(name.slice(6)) : (make[name] || make.calm)({ aspect }));
  }
  return cache.get(key);
}
