type V2 = [number, number];
type V3 = [number, number, number];
type M4 = Float32Array;
interface Xf { M: M4 }
interface Hole { x0: number; x1: number; y0: number; y1: number }
interface Preset { name: string; line: string; say: string; a: string; b: string; type: string; typeColor: string; dest: string }
interface EngStatus { kmh: number; open: number }
interface Engine { setView(v: string, instant?: boolean): void; setPreset(i: number): void; setDoors(o: boolean): void; setRun(o: boolean): void; setSpeed(k: number): void; dispose(): void }
interface Mesh { buf: WebGLBuffer; n: number }
interface CamS { t: V3; az: number; el: number; d: number }

const PRESETS: Preset[] = [
  { name: "ウグイス", line: "ウグイス色の帯（山手線風）", say: "山手線　渋谷・新宿方面", a: "#7fc342", b: "#7fc342", type: "山手線", typeColor: "#a6e36a", dest: "渋谷・新宿方面" },
  { name: "オレンジ", line: "オレンジバーミリオンの帯（中央線快速風）", say: "快速　東京行き", a: "#f15a22", b: "#f15a22", type: "快速", typeColor: "#ff7a22", dest: "東京" },
  { name: "スカイブルー", line: "スカイブルーの帯（京浜東北線風）", say: "各駅停車　大宮行き", a: "#00b2e5", b: "#00b2e5", type: "各駅停車", typeColor: "#47cdfa", dest: "大宮" },
  { name: "カナリア", line: "カナリアイエローの帯（中央・総武線各駅停車風）", say: "各駅停車　千葉行き", a: "#ffd400", b: "#ffd400", type: "各駅停車", typeColor: "#ffe14a", dest: "千葉" },
  { name: "湘南色", line: "オレンジと緑の2色帯（東海道線風の湘南色）", say: "普通　熱海行き", a: "#f68b1e", b: "#1b9e48", type: "普通", typeColor: "#f2f2f2", dest: "熱海" },
];

const FL = 15;
const FOV = 0.7;
function ident(): M4 { const m = new Float32Array(16); m[0] = 1; m[5] = 1; m[10] = 1; m[15] = 1; return m; }
function mmul(a: M4, b: M4): M4 {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; }
  return o;
}
function mT(x: number, y: number, z: number): M4 { const m = ident(); m[12] = x; m[13] = y; m[14] = z; return m; }
function mRX(a: number): M4 { const m = ident(), c = Math.cos(a), s = Math.sin(a); m[5] = c; m[6] = s; m[9] = -s; m[10] = c; return m; }
function mRY(a: number): M4 { const m = ident(), c = Math.cos(a), s = Math.sin(a); m[0] = c; m[2] = -s; m[8] = s; m[10] = c; return m; }
function mRZ(a: number): M4 { const m = ident(), c = Math.cos(a), s = Math.sin(a); m[0] = c; m[1] = s; m[4] = -s; m[5] = c; return m; }
function mPersp(fov: number, asp: number, n: number, f: number): M4 {
  const t = 1 / Math.tan(fov / 2), m = new Float32Array(16);
  m[0] = t / asp; m[5] = t; m[10] = (f + n) / (n - f); m[11] = -1; m[14] = (2 * f * n) / (n - f); return m;
}
function mOrtho(l: number, r: number, b: number, t: number, n: number, f: number): M4 {
  const m = ident(); m[0] = 2 / (r - l); m[5] = 2 / (t - b); m[10] = -2 / (f - n); m[12] = -(r + l) / (r - l); m[13] = -(t + b) / (t - b); m[14] = -(f + n) / (f - n); return m;
}
function mLook(e: V3, c: V3, up: V3): M4 {
  const z = norm3(sub3(e, c)); const x = norm3(cross3(up, z)); const y = cross3(z, x);
  const m = ident();
  m[0] = x[0]; m[4] = x[1]; m[8] = x[2]; m[1] = y[0]; m[5] = y[1]; m[9] = y[2]; m[2] = z[0]; m[6] = z[1]; m[10] = z[2];
  m[12] = -(x[0] * e[0] + x[1] * e[1] + x[2] * e[2]); m[13] = -(y[0] * e[0] + y[1] * e[1] + y[2] * e[2]); m[14] = -(z[0] * e[0] + z[1] * e[1] + z[2] * e[2]);
  return m;
}
function hex(h: string): V3 { const n = parseInt(h.slice(1), 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; }
function sub3(a: V3, b: V3): V3 { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
function add3(a: V3, b: V3): V3 { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
function sc3(a: V3, s: number): V3 { return [a[0] * s, a[1] * s, a[2] * s]; }
function cross3(a: V3, b: V3): V3 { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
function norm3(a: V3): V3 { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
function hsh(a: number, b: number): number { let h = (a * 374761393 + b * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967295; }
function rng(seed: number): () => number { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

class Geo {
  d: number[] = [];
  xf: Xf;
  c: V3 = [1, 1, 1];
  m: number[] = [0.2, 0, 0, 0];
  constructor(xf: Xf) { this.xf = xf; }
  set(col: string | V3, spec = 0.25, metal = 0, id = 0, emis = 0): Geo { this.c = typeof col === "string" ? hex(col) : col; this.m = [spec, metal, id, emis]; return this; }
  v(p: V3, n: V3, u = 0, w = 0): void {
    const M = this.xf.M, x = p[0], y = p[1], z = p[2];
    let nx = M[0] * n[0] + M[4] * n[1] + M[8] * n[2], ny = M[1] * n[0] + M[5] * n[1] + M[9] * n[2], nz = M[2] * n[0] + M[6] * n[1] + M[10] * n[2];
    const l = Math.hypot(nx, ny, nz);
    if (l < 1e-12) { nx = 0; ny = 1; nz = 0; } else { nx /= l; ny /= l; nz /= l; }
    let px = M[0] * x + M[4] * y + M[8] * z + M[12], py = M[1] * x + M[5] * y + M[9] * z + M[13], pz = M[2] * x + M[6] * y + M[10] * z + M[14], dk = 0;
    if (BEND.on) {
      let wx: number, wz: number, c: number, s: number;
      if (BEND.rig) { const dx = px - BEND.rs, dz = pz - BEND.rn; c = BEND.rc; s = BEND.rsn; wx = BEND.ax + dx * c - dz * s; wz = BEND.az + dx * s + dz * c; }
      else { const a = alAt(px); c = Math.cos(a[2]); s = Math.sin(a[2]); wx = a[0] - pz * s; wz = a[1] + pz * c; if (darkAt(px, pz, py)) dk = 10; }
      const tnx = nx * c - nz * s, tnz = nx * s + nz * c; nx = tnx; nz = tnz; px = wx - BEND.ox; pz = wz - BEND.oz;
    }
    this.d.push(px, py, pz, nx, ny, nz, this.c[0], this.c[1], this.c[2], this.m[0], this.m[1], this.m[2] + dk, this.m[3], u, w);
  }
  tri(a: V3, b: V3, c: V3): void { const n = cross3(sub3(b, a), sub3(c, a)); this.v(a, n); this.v(b, n); this.v(c, n); }
  quad(a: V3, b: V3, c: V3, d: V3, uv?: number[]): void {
    const n = cross3(sub3(c, a), sub3(d, b));
    const t = uv ?? [0, 0, 0, 0, 0, 0, 0, 0];
    this.v(a, n, t[0], t[1]); this.v(b, n, t[2], t[3]); this.v(c, n, t[4], t[5]);
    this.v(a, n, t[0], t[1]); this.v(c, n, t[4], t[5]); this.v(d, n, t[6], t[7]);
  }
  qc(a: V3, b: V3, c: V3, d: V3, ca: V3, cb: V3, cc: V3, cd: V3): void {
    const n = cross3(sub3(c, a), sub3(d, b)); const keep = this.c;
    this.c = ca; this.v(a, n); this.c = cb; this.v(b, n); this.c = cc; this.v(c, n);
    this.c = ca; this.v(a, n); this.c = cc; this.v(c, n); this.c = cd; this.v(d, n);
    this.c = keep;
  }
  hexa(p: V3[]): void {
    const f = [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]];
    for (const q of f) this.quad(p[q[0]], p[q[1]], p[q[2]], p[q[3]]);
  }
  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): void {
    this.hexa([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]]);
  }
  tube(a: V3, b: V3, r: number, seg = 10, caps = true, rb = -1): void {
    const r2 = rb < 0 ? r : rb;
    const d = norm3(sub3(b, a));
    const ref: V3 = Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    const u = norm3(cross3(d, ref)), w = cross3(d, u), nd = sc3(d, -1);
    for (let i = 0; i < seg; i++) {
      const t0 = (i / seg) * Math.PI * 2, t1 = ((i + 1) / seg) * Math.PI * 2;
      const n0 = add3(sc3(u, Math.cos(t0)), sc3(w, Math.sin(t0))), n1 = add3(sc3(u, Math.cos(t1)), sc3(w, Math.sin(t1)));
      const p0 = add3(a, sc3(n0, r)), p1 = add3(a, sc3(n1, r)), q0 = add3(b, sc3(n0, r2)), q1 = add3(b, sc3(n1, r2));
      this.v(p0, n0); this.v(p1, n1); this.v(q1, n1); this.v(p0, n0); this.v(q1, n1); this.v(q0, n0);
      if (caps) { this.v(a, nd); this.v(p0, nd); this.v(p1, nd); this.v(b, d); this.v(q0, d); this.v(q1, d); }
    }
  }
  lathe(pr: V2[], seg: number): void {
    for (let i = 0; i < pr.length - 1; i++) {
      const r0 = pr[i][0], y0 = pr[i][1], r1 = pr[i + 1][0], y1 = pr[i + 1][1];
      let nr = y1 - y0, ny = -(r1 - r0); const l = Math.hypot(nr, ny) || 1; nr /= l; ny /= l;
      for (let j = 0; j < seg; j++) {
        const a0 = (j / seg) * Math.PI * 2, a1 = ((j + 1) / seg) * Math.PI * 2;
        const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
        const A: V3 = [r0 * c0, y0, r0 * s0], B: V3 = [r0 * c1, y0, r0 * s1], C: V3 = [r1 * c1, y1, r1 * s1], D: V3 = [r1 * c0, y1, r1 * s0];
        const nA: V3 = [nr * c0, ny, nr * s0], nB: V3 = [nr * c1, ny, nr * s1];
        this.v(A, nA); this.v(B, nB); this.v(C, nB); this.v(A, nA); this.v(C, nB); this.v(D, nA);
      }
    }
  }
  stripX(pts: V2[], x0: number, x1: number, s: number): void {
    const n = pts.length; if (n < 2) return;
    const sn: V2[] = [];
    for (let i = 0; i < n - 1; i++) { const dy = pts[i + 1][0] - pts[i][0], dz = pts[i + 1][1] - pts[i][1]; const l = Math.hypot(dy, dz) || 1; sn.push([-dz / l, dy / l]); }
    const C = 0.85;
    for (let i = 0; i < n - 1; i++) {
      const cur = sn[i]; let na = cur, nb = cur;
      if (i > 0) { const p = sn[i - 1]; if (p[0] * cur[0] + p[1] * cur[1] > C) na = [p[0] + cur[0], p[1] + cur[1]]; }
      if (i < n - 2) { const q = sn[i + 1]; if (q[0] * cur[0] + q[1] * cur[1] > C) nb = [q[0] + cur[0], q[1] + cur[1]]; }
      const ya = pts[i][0], za = pts[i][1] * s, yb = pts[i + 1][0], zb = pts[i + 1][1] * s;
      const NA: V3 = [0, na[0], na[1] * s], NB: V3 = [0, nb[0], nb[1] * s];
      this.v([x0, ya, za], NA); this.v([x1, ya, za], NA); this.v([x1, yb, zb], NB);
      this.v([x0, ya, za], NA); this.v([x1, yb, zb], NB); this.v([x0, yb, zb], NB);
    }
  }
  fanYZ(pts: V2[], x: number): void {
    let cy = 0, cz = 0; for (const p of pts) { cy += p[0]; cz += p[1]; } cy /= pts.length; cz /= pts.length;
    for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; this.tri([x, cy, cz], [x, a[0], a[1]], [x, b[0], b[1]]); }
  }
}

// ---- car body dimensions (m, rail top = 0) ----
const HALF = 9.75, FLOOR = 1.13, DOOR_TOP = 2.98, WIN_B = 2.05, WIN_T = 2.92, GUT = 3.14, ROOF_TOP = 3.65;
const DOORS = [-7.23, -2.41, 2.41, 7.23];
const SIDE: V2[] = [[1.0, 1.38], [1.13, 1.4], [1.95, 1.475], [3.06, 1.475], [3.14, 1.462], [3.22, 1.43], [3.34, 1.33], [3.46, 1.16], [3.55, 0.92], [3.61, 0.62], [3.64, 0.3], [3.65, 0]];
const CLOSED: V2[] = SIDE.concat(SIDE.slice(0, -1).reverse().map((p): V2 => [p[0], -p[1]]));
const INNER: V2[] = [[1.13, 1.33], [3.06, 1.405], [3.36, 1.12], [3.36, -1.12], [3.06, -1.405], [1.13, -1.33]];
const NOSE: V2[] = [[1.0, 0.24], [1.95, 0.22], [3.2, 0.1], [3.65, 0.0]];
const C_SUS = "#bfc4ca", C_SUSD = "#b3b8be", C_ROOF = "#8f9499", C_RUB = "#1b1c1e", C_GLASS = "#1f2b2c", C_INW = "#e8e5dc", C_UNDER = "#3c3f43", C_BOGIE = "#2b2d30", C_FRP = "#d5d8dc";
const AW = 1024, AH = 1024;
const R_FRONT = [0, 0, 1024, 268], R_SIDE = [0, 300, 480, 200], R_RUN = [0, 540, 300, 105];
const R_NUM = [[500, 300, 524, 64], [500, 380, 524, 64], [500, 460, 524, 64]];
const NUMS = ["クハ5001", "モハ5101", "クハ5051"];

interface Geos { st: Geo; gl: Geo; dL: Geo; dR: Geo; gL: Geo; gR: Geo; dLn: Geo; dRn: Geo; gLn: Geo; gRn: Geo; lab: Geo }

function zAt(y: number): number {
  for (let i = 0; i < SIDE.length - 1; i++) { const a = SIDE[i], b = SIDE[i + 1]; if (y <= b[0]) { const t = Math.max(0, Math.min(1, (y - a[0]) / (b[0] - a[0]))); return a[1] + (b[1] - a[1]) * t; } }
  return 0;
}
function prof(y0: number, y1: number, off = 0): V2[] {
  if (y1 - y0 < 1e-5) return [];
  const r: V2[] = [[y0, zAt(y0) + off]];
  for (const p of SIDE) if (p[0] > y0 + 1e-4 && p[0] < y1 - 1e-4) r.push([p[0], p[1] + off]);
  r.push([y1, zAt(y1) + off]); return r;
}
function noseAt(y: number): number {
  if (y <= NOSE[0][0]) return NOSE[0][1];
  for (let i = 0; i < NOSE.length - 1; i++) { const a = NOSE[i], b = NOSE[i + 1]; if (y <= b[0]) return a[1] + ((b[1] - a[1]) * (y - a[0])) / (b[0] - a[0]); }
  return 0;
}
function FX(y: number): number { return HALF + noseAt(y); }

function wall(g: Geo, x0: number, x1: number, y0: number, y1: number, holes: Hole[], off: number, s: number): void {
  const xs = [x0, x1];
  for (const h of holes) { if (h.x0 > x0 && h.x0 < x1) xs.push(h.x0); if (h.x1 > x0 && h.x1 < x1) xs.push(h.x1); }
  xs.sort((a, b) => a - b);
  for (let i = 0; i < xs.length - 1; i++) {
    const a = xs[i], b = xs[i + 1]; if (b - a < 1e-5) continue; const m = (a + b) / 2;
    const h = holes.find((q) => q.x0 <= m && q.x1 >= m);
    if (!h) g.stripX(prof(y0, y1, off), a, b, s);
    else { if (h.y0 > y0 + 1e-4) g.stripX(prof(y0, Math.min(h.y0, y1), off), a, b, s); if (h.y1 < y1 - 1e-4) g.stripX(prof(Math.max(h.y1, y0), y1, off), a, b, s); }
  }
}
function frame(g: Geo, h: Hole, off: number, w: number, s: number): void {
  g.stripX(prof(h.y1, h.y1 + w, off), h.x0 - w, h.x1 + w, s);
  g.stripX(prof(h.y0 - w, h.y0, off), h.x0 - w, h.x1 + w, s);
  g.stripX(prof(h.y0, h.y1, off), h.x0 - w, h.x0, s);
  g.stripX(prof(h.y0, h.y1, off), h.x1, h.x1 + w, s);
}
function reveal(g: Geo, h: Hole, o: number, inn: number, s: number): void {
  for (const y of [h.y0, h.y1]) { const z = zAt(y); g.quad([h.x0, y, s * (z + o)], [h.x1, y, s * (z + o)], [h.x1, y, s * (z + inn)], [h.x0, y, s * (z + inn)]); }
  const p = prof(h.y0, h.y1, 0);
  for (const x of [h.x0, h.x1]) for (let i = 0; i < p.length - 1; i++) { const a = p[i], b = p[i + 1]; g.quad([x, a[0], s * (a[1] + o)], [x, b[0], s * (b[1] + o)], [x, b[0], s * (b[1] + inn)], [x, a[0], s * (a[1] + inn)]); }
}
function uvOf(r: number[]): number[] { return [r[0] / AW, (r[0] + r[2]) / AW, r[1] / AH, (r[1] + r[3]) / AH]; }
function labelSide(g: Geo, x0: number, x1: number, y0: number, y1: number, s: number, r: number[], off: number): void {
  const q = uvOf(r); const za = s * (zAt(y0) + off), zb = s * (zAt(y1) + off);
  const ul = s > 0 ? q[0] : q[1], ur = s > 0 ? q[1] : q[0];
  g.quad([x0, y0, za], [x1, y0, za], [x1, y1, zb], [x0, y1, zb], [ul, q[3], ur, q[3], ur, q[2], ul, q[2]]);
}
function extX(g: Geo, pts: V2[], s: number, off: number): void {
  for (let i = 0; i < pts.length - 1; i++) {
    const ya = pts[i][0], za = s * (pts[i][1] + off), yb = pts[i + 1][0], zb = s * (pts[i + 1][1] + off);
    g.quad([HALF, ya, za], [FX(ya), ya, za], [FX(yb), yb, zb], [HALF, yb, zb]);
  }
}
function frontFace(g: Geo): void {
  const ys = Array.from(new Set(SIDE.map((p) => p[0]).concat(NOSE.map((p) => p[0])))).sort((a, b) => a - b);
  for (let i = 0; i < ys.length - 1; i++) {
    const ya = ys[i], yb = ys[i + 1], za = zAt(ya), zb = zAt(yb);
    g.quad([FX(ya), ya, -za], [FX(ya), ya, za], [FX(yb), yb, zb], [FX(yb), yb, -zb]);
  }
}
function frontRect(g: Geo, z0: number, z1: number, y0: number, y1: number, off: number, r?: number[]): void {
  const ys = [y0]; for (const p of NOSE) if (p[0] > y0 + 1e-4 && p[0] < y1 - 1e-4) ys.push(p[0]); ys.push(y1);
  const q = r ? uvOf(r) : [0, 0, 0, 0];
  for (let i = 0; i < ys.length - 1; i++) {
    const ya = ys[i], yb = ys[i + 1];
    const va = q[2] + ((y1 - ya) / (y1 - y0)) * (q[3] - q[2]), vb = q[2] + ((y1 - yb) / (y1 - y0)) * (q[3] - q[2]);
    g.quad([FX(ya) + off, ya, z1], [FX(ya) + off, ya, z0], [FX(yb) + off, yb, z0], [FX(yb) + off, yb, z1], [q[0], va, q[1], va, q[1], vb, q[0], vb]);
  }
}

function endFace(g: Geo, x: number, dir: number): void {
  g.set(C_SUS, 0.6, 0.8); g.fanYZ(CLOSED, x);
  g.set("#a6abb1", 0.5, 0.7); g.box(x, 1.13, -0.42, x + dir * 0.012, 3.0, 0.42);
  g.set(C_GLASS, 1, 0.2); g.box(x + dir * 0.012, 2.15, -0.22, x + dir * 0.016, 2.85, 0.22);
  g.set(C_UNDER, 0.2, 0.1); g.box(x - dir * 0.25, 0.8, -1.25, x, 0.99, 1.25);
  g.set(C_INW, 0.1, 0, 4); g.fanYZ(INNER, x - dir * 0.07);
  g.set("#b6bac0", 0.3, 0.3, 4); g.box(x - dir * 0.072, 1.13, -0.42, x - dir * 0.08, 3.0, 0.42);
  g.set("#33414a", 0.6, 0.1, 4); g.box(x - dir * 0.08, 2.15, -0.22, x - dir * 0.084, 2.85, 0.22);
}

function cabFront(G: Geos, lead: boolean): void {
  const st = G.st;
  for (const s of [1, -1]) {
    st.set(C_SUS, 0.7, 0.85); extX(st, prof(1.0, GUT), s, 0);
    st.set(C_ROOF, 0.2, 0.1); extX(st, prof(GUT, ROOF_TOP), s, 0);
    st.set("#ffffff", 0.45, 0.15, 1); extX(st, prof(1.9, 1.98), s, 0.003);
    st.set("#ffffff", 0.45, 0.15, 2); extX(st, prof(1.82, 1.9), s, 0.003);
  }
  st.set(C_FRP, 0.5, 0.35); frontFace(st);
  st.set("#0a0c0f", 1.0, 0.3); frontRect(st, -1.3, 1.3, 2.02, 3.3, 0.006);
  st.set("#25282c", 0.4, 0.2); frontRect(st, -0.46, -0.4, 2.02, 3.3, 0.011); frontRect(st, 0.4, 0.46, 2.02, 3.3, 0.011);
  st.set(C_RUB, 0.3); frontRect(st, -0.46, -0.44, 1.16, 2.02, 0.009); frontRect(st, 0.44, 0.46, 1.16, 2.02, 0.009); frontRect(st, -0.46, 0.46, 1.16, 1.18, 0.009);
  st.set("#ffffff", 0.45, 0.15, 1); frontRect(st, -1.46, 1.46, 1.9, 1.98, 0.007); frontRect(st, -1.2, 1.2, 3.32, 3.38, 0.007);
  st.set("#ffffff", 0.45, 0.15, 2); frontRect(st, -1.46, 1.46, 1.82, 1.9, 0.007);
  st.set("#050505", 0.6, 0.1); frontRect(st, -0.44, 0.44, 3.02, 3.28, 0.012);
  G.lab.set("#ffffff", 0.3, 0, 0, 0.9); frontRect(G.lab, -0.42, 0.42, 3.04, 3.26, 0.016, R_FRONT); frontRect(G.lab, 0.62, 1.02, 3.1, 3.24, 0.016, R_RUN);
  for (const s of [1, -1]) {
    const zz = (a: number, b: number): V2 => (s > 0 ? [a, b] : [-b, -a]);
    let q = zz(0.6, 1.24); st.set("#111317", 0.8, 0.3); frontRect(st, q[0], q[1], 1.36, 1.7, 0.009);
    q = zz(0.92, 1.18); if (lead) st.set("#fffbe8", 1, 0, 0, 1.8); else st.set("#cfd4da", 1, 0.6); frontRect(st, q[0], q[1], 1.43, 1.63, 0.013);
    q = zz(0.66, 0.88); if (lead) st.set("#5c1414", 1, 0.2); else st.set("#ff2a1a", 1, 0, 0, 1.6); frontRect(st, q[0], q[1], 1.45, 1.61, 0.013);
    st.set("#15171a", 0.4, 0.3); st.tube([FX(2.15) + 0.02, 2.15, s * 0.7], [FX(2.75) + 0.02, 2.75, s * 1.02], 0.011, 6);
  }
  const fb = FX(1.0);
  st.set("#2c2f33", 0.3, 0.3); st.box(fb - 0.03, 1.0, -1.05, fb + 0.1, 1.14, 1.05);
  st.set("#4a4e53", 0.4, 0.4); for (let k = 0; k < 3; k++) st.box(fb + 0.1, 1.015 + k * 0.042, -1.05, fb + 0.108, 1.04 + k * 0.042, 1.05);
  const T: V3[] = [[HALF + 0.04, 0.99, -1.32], [HALF + 0.24, 0.99, -0.5], [HALF + 0.24, 0.99, 0.5], [HALF + 0.04, 0.99, 1.32]];
  const B: V3[] = [[HALF + 0.16, 0.22, -1.12], [HALF + 0.44, 0.22, -0.48], [HALF + 0.44, 0.22, 0.48], [HALF + 0.16, 0.22, 1.12]];
  st.set("#3a3d41", 0.35, 0.25); for (let i = 0; i < 3; i++) st.quad(T[i], T[i + 1], B[i + 1], B[i]);
  st.set("#26282b", 0.3, 0.2); for (let i = 0; i < 3; i++) st.quad(B[i], B[i + 1], add3(B[i + 1], [-0.04, 0.0, 0]), add3(B[i], [-0.04, 0, 0]));
  st.set("#4b4f54", 0.4, 0.3); for (let k = 0; k < 3; k++) { const y = 0.42 + k * 0.18; st.box(HALF + 0.24 + (0.99 - y) * 0.26 + 0.004, y, -0.46, HALF + 0.24 + (0.99 - y) * 0.26 + 0.02, y + 0.03, 0.46); }
  st.set("#1f2124", 0.4, 0.3); st.box(HALF, 0.8, -0.09, HALF + 0.62, 0.95, 0.09); st.box(HALF + 0.58, 0.7, -0.21, HALF + 0.8, 1.03, 0.17);
  st.set("#34373b", 0.5, 0.4); st.box(HALF + 0.8, 0.74, -0.18, HALF + 0.83, 0.99, -0.02); st.box(HALF + 0.8, 0.78, 0.02, HALF + 0.9, 0.95, 0.15);
  st.set("#2a2d31", 0.3, 0, 4); st.box(9.25, FLOOR, -1.3, HALF, 2.0, 1.3);
  st.set(C_INW, 0.1, 0, 4); st.fanYZ(INNER, 8.62);
  st.set("#b6bac0", 0.3, 0.3, 4); st.box(8.6, 1.13, -0.42, 8.615, 3.0, 0.42);
}

function interior(st: Geo, cab: boolean): void {
  const xe = cab ? 8.62 : HALF - 0.07, xb = -HALF + 0.07;
  st.set("#7f8792", 0.15, 0, 4); st.quad([xb, FLOOR + 0.001, -1.33], [xe, FLOOR + 0.001, -1.33], [xe, FLOOR + 0.001, 1.33], [xb, FLOOR + 0.001, 1.33]);
  st.set("#f3f2ee", 0.1, 0, 4); st.quad([xb, 3.36, -1.12], [xe, 3.36, -1.12], [xe, 3.36, 1.12], [xb, 3.36, 1.12]);
  for (const s of [1, -1]) st.stripX([[3.06, 1.405], [3.36, 1.12]], xb, xe, s);
  st.set("#ffffff", 0.1, 0, 4, 0.9); for (const s of [1, -1]) st.box(xb + 0.3, 3.33, s * 0.42, xe - 0.3, 3.355, s * 0.56);
  const benches: [number, number, boolean][] = [[-9.62, -7.94, true], [-6.52, -3.12, false], [-1.7, 1.7, false], [3.12, 6.52, false], cab ? [7.94, 8.55, true] : [7.94, 9.62, true]];
  for (const s of [1, -1]) {
    st.set("#e2b72c", 0.1, 0, 4); for (const dx of DOORS) st.box(dx - 0.65, FLOOR, s * 1.18, dx + 0.65, FLOOR + 0.004, s * 1.36);
    for (const bn of benches) {
      const a = bn[0], b = bn[1], pri = bn[2];
      st.set(pri ? "#7b5aa6" : "#3c4fa3", 0.15, 0, 4); st.box(a, 1.5, s * 0.8, b, 1.58, s * 1.33); st.box(a, 1.58, s * 1.2, b, 2.02, s * 1.31);
      st.set("#9aa0a8", 0.3, 0.3, 4); st.box(a + 0.05, FLOOR, s * 0.95, b - 0.05, 1.5, s * 1.33);
      st.set("#c9ccd0", 0.5, 0.6, 4); st.box(a, 2.86, s * 1.0, b, 2.88, s * 1.37);
      st.set("#d8dbde", 0.3, 0.2, 4);
      if (a > -9.5) st.box(a - 0.015, FLOOR, s * 0.78, a + 0.015, 2.12, s * 1.33);
      if (b < 9.5 && b < 8.5) st.box(b - 0.015, FLOOR, s * 0.78, b + 0.015, 2.12, s * 1.33);
      st.set("#d0d3d6", 0.8, 0.8, 4);
      if (b - a > 3) { const px = a + ((b - a) * 3) / 7; st.tube([px, FLOOR, s * 0.79], [px, 3.36, s * 0.79], 0.018, 8); }
      for (let x = a + 0.15; x < b - 0.1; x += 0.3) {
        st.set("#d8d8d0", 0.2, 0, 4); st.box(x - 0.012, 2.92, s * 0.715, x + 0.012, 3.17, s * 0.735);
        st.set(pri ? "#f0c419" : "#f4f4f0", 0.3, 0, 4); st.box(x - 0.05, 2.82, s * 0.715, x + 0.05, 2.92, s * 0.735);
      }
    }
    st.set("#c9ccd0", 0.6, 0.7, 4); st.tube([xb, 3.18, s * 0.725], [xe, 3.18, s * 0.725], 0.016, 6);
    for (const dx of DOORS) {
      st.set("#16181b", 0.4, 0, 4); st.box(dx - 0.56, 3.0, s * 1.33, dx + 0.56, 3.2, s * 1.4);
      st.set("#2a6fd6", 0.6, 0, 4, 0.7); st.box(dx - 0.52, 3.02, s * 1.324, dx - 0.03, 3.18, s * 1.33);
      st.set("#e9edf2", 0.6, 0, 4, 0.6); st.box(dx + 0.03, 3.02, s * 1.324, dx + 0.52, 3.18, s * 1.33);
    }
  }
}

function underfloor(st: Geo, motor: boolean, cab: boolean): void {
  const B = (x0: number, x1: number, z0: number, z1: number, y0: number, col: string): void => { st.set(col, 0.35, 0.2); st.box(x0, y0, z0, x1, 0.97, z1); };
  if (motor) {
    B(-4.2, -0.9, -1.25, 0.25, 0.38, "#3e4246");
    st.set("#2d3034", 0.3, 0.2); for (let k = 0; k < 26; k++) st.box(-4.05 + k * 0.12, 0.45, 0.25, -4.0 + k * 0.12, 0.9, 0.34);
    B(0.4, 1.9, 0.0, 1.2, 0.5, "#474b50"); B(2.3, 3.4, -1.1, -0.2, 0.55, "#3e4246"); B(2.4, 4.2, 0.3, 1.2, 0.6, "#44484d"); B(-5.3, -4.6, 0.4, 1.15, 0.6, "#3a3e42");
  } else {
    B(-3.4, -0.8, -0.3, 1.22, 0.42, "#43474b");
    st.set("#2d3034", 0.3, 0.2); for (let k = 0; k < 20; k++) st.box(-3.25 + k * 0.12, 0.48, 1.22, -3.2 + k * 0.12, 0.9, 1.3);
    B(0.4, 1.6, -1.15, -0.25, 0.5, "#3a3d41");
    st.set("#4a4e52", 0.4, 0.3); st.tube([1.9, 0.68, 0.85], [4.6, 0.68, 0.85], 0.2, 14); st.tube([1.9, 0.68, -0.72], [4.4, 0.68, -0.72], 0.2, 14);
    st.set("#2b2d30", 0.3, 0.2); for (const bx of [2.3, 4.0]) { st.box(bx, 0.88, 0.7, bx + 0.08, 0.97, 1.0); st.box(bx, 0.88, -0.87, bx + 0.08, 0.97, -0.57); }
    B(-5.2, -3.9, -1.2, -0.3, 0.55, "#34373a");
    if (cab) B(4.9, 5.4, -0.6, 0.6, 0.7, "#3a3d41");
  }
  st.set("#2a2c2f", 0.3, 0.2); for (const s of [1, -1]) st.box(-HALF + 0.3, 0.9, s * 1.25, HALF - 0.3, 0.96, s * 1.3);
}

function bogie(st: Geo, bx: number, motor: boolean, guard: number): void {
  for (const s of [1, -1]) {
    const z0 = s * 0.88, z1 = s * 1.04;
    st.set(C_BOGIE, 0.35, 0.25);
    st.box(bx - 1.42, 0.665, z0, bx - 0.86, 0.84, z1); st.box(bx + 0.86, 0.665, z0, bx + 1.42, 0.84, z1); st.box(bx - 0.55, 0.47, z0, bx + 0.55, 0.72, z1);
    for (const sg of [-1, 1]) {
      const e = bx + sg * 0.86, c = bx + sg * 0.55;
      st.hexa([[e, 0.665, z0], [c, 0.47, z0], [c, 0.47, z1], [e, 0.665, z1], [e, 0.84, z0], [c, 0.72, z0], [c, 0.72, z1], [e, 0.84, z1]]);
    }
    for (const ax of [bx - 1.05, bx + 1.05]) {
      st.set("#3a3d41", 0.4, 0.3); st.box(ax - 0.16, 0.3, s * 0.86, ax + 0.16, 0.56, s * 1.08);
      st.set("#585c61", 0.5, 0.4); st.tube([ax, 0.43, s * 1.08], [ax, 0.43, s * 1.115], 0.09, 14);
      st.set("#1d1f22", 0.4, 0.3); for (const ox of [-0.1, 0.1]) for (let k = 0; k < 4; k++) st.tube([ax + ox, 0.562 + k * 0.026, s * 0.97], [ax + ox, 0.576 + k * 0.026, s * 0.97], 0.07, 10);
      const inb = ax < bx ? 1 : -1;
      st.set(C_BOGIE, 0.35, 0.25); st.box(ax + inb * 0.16, 0.36, s * 0.9, ax + inb * 0.4, 0.46, s * 1.02);
      const ix = ax + inb * 0.47; st.set("#33363a", 0.3, 0.2); st.box(ix - 0.07, 0.3, s * 0.48, ix + 0.07, 0.56, s * 0.64);
    }
    st.set("#141414", 0.3, 0.1); st.tube([bx, 0.72, s * 0.96], [bx, 0.935, s * 0.96], 0.26, 22);
    st.set("#5a5e63", 0.4, 0.4); st.tube([bx, 0.935, s * 0.96], [bx, 0.97, s * 0.96], 0.29, 22);
    st.set("#6b6f74", 0.5, 0.5); st.tube([bx - 0.3, 0.74, s * 1.14], [bx - 1.05, 0.9, s * 1.14], 0.04, 8);
    st.set("#9a9ea3", 0.5, 0.5); st.tube([bx - 1.05, 0.9, s * 1.14], [bx - 1.25, 0.95, s * 1.14], 0.025, 8);
  }
  st.set(C_BOGIE, 0.35, 0.25); for (const cx of [bx - 0.25, bx + 0.25]) st.tube([cx, 0.58, -0.9], [cx, 0.58, 0.9], 0.085, 12);
  st.box(bx - 0.15, 0.6, -0.25, bx + 0.15, 0.97, 0.25);
  if (motor) {
    for (const ax of [bx - 1.05, bx + 1.05]) {
      const mx = ax < bx ? ax + 0.52 : ax - 0.52;
      st.set("#3b3f44", 0.4, 0.3); st.tube([mx, 0.44, -0.42], [mx, 0.44, 0.3], 0.24, 18);
      st.set("#4a4e53", 0.4, 0.3); st.tube([mx, 0.44, -0.46], [mx, 0.44, -0.42], 0.18, 18);
      st.set("#33363a", 0.4, 0.3); st.box(Math.min(ax, mx) - 0.12, 0.28, 0.31, Math.max(ax, mx) + 0.12, 0.6, 0.44);
    }
  }
  if (guard !== 0) {
    const gx = bx + guard * 1.6;
    st.set("#2a2c2f", 0.3, 0.2);
    for (const s of [1, -1]) { st.box(gx - 0.03, 0.07, s * 0.47, gx + 0.03, 0.42, s * 0.66); st.box(gx - 0.03, 0.42, s * 0.6, gx + 0.03, 0.7, s * 0.95); }
    st.box(gx - 0.2, 0.12, -0.15, gx + 0.05, 0.2, 0.15);
  }
}

function roofEquip(st: Geo, cab: boolean, motor: boolean): void {
  const ax = motor ? 1.0 : 0;
  st.set("#c4c8cc", 0.4, 0.3); st.box(ax - 2.15, 3.5, -1.0, ax + 2.15, 3.93, 1.0);
  st.set("#b3b7bc", 0.4, 0.3); st.box(ax - 2.1, 3.93, -0.95, ax + 2.1, 3.96, 0.95);
  for (const fx of [ax - 1.05, ax + 1.05]) {
    st.set("#2c2f33", 0.4, 0.2); st.tube([fx, 3.96, 0], [fx, 3.975, 0], 0.36, 28);
    st.set("#7d8288", 0.5, 0.4); for (let k = 0; k < 6; k++) { const a = (k * Math.PI) / 3; st.box(fx + Math.cos(a) * 0.17 - 0.17, 3.975, Math.sin(a) * 0.17 - 0.012, fx + Math.cos(a) * 0.17 + 0.17, 3.982, Math.sin(a) * 0.17 + 0.012); }
    st.set("#9ea3a8", 0.5, 0.4); st.tube([fx, 3.975, 0], [fx, 3.99, 0], 0.08, 14);
  }
  st.set("#55595e", 0.3, 0.2); for (const s of [1, -1]) for (let k = 0; k < 14; k++) st.box(ax - 2.0 + k * 0.3, 3.6, s * 1.0, ax - 1.85 + k * 0.3, 3.86, s * 1.006);
  const vents = cab ? [-5.5, -7.5, 4.8] : [5.5, 7.5, -2.6];
  st.set("#a9aeb3", 0.4, 0.3); for (const vx of vents) st.tube([vx, 3.6, 0], [vx, 3.72, 0], 0.2, 16, true, 0.15);
  if (cab) {
    st.set("#2f3236", 0.4, 0.2); st.box(7.4, 3.62, -0.03, 7.9, 3.86, 0.03);
    st.set("#e8e8e8", 0.5, 0.1); st.tube([8.6, 3.6, 0.35], [8.6, 3.69, 0.35], 0.09, 14, true, 0.05);
  }
}

function panto(st: Geo, px: number): void {
  for (const ix of [px - 0.45, px + 0.45]) for (const iz of [-0.42, 0.42]) {
    st.set("#e4e0d6", 0.6, 0.05); st.tube([ix, 3.6, iz], [ix, 3.84, iz], 0.05, 10);
    for (let k = 0; k < 3; k++) st.tube([ix, 3.66 + k * 0.06, iz], [ix, 3.675 + k * 0.06, iz], 0.085, 12);
  }
  st.set("#5d6166", 0.5, 0.6); st.box(px - 0.62, 3.84, -0.5, px + 0.62, 3.9, 0.5); st.box(px + 0.25, 3.9, -0.18, px + 0.62, 4.03, 0.18);
  const K: V3 = [px - 0.98, 4.46, 0], H: V3 = [px, 4.97, 0];
  st.set("#9ca1a7", 0.7, 0.75);
  st.tube([px + 0.45, 3.96, -0.25], [K[0], K[1], -0.06], 0.035, 10); st.tube([px + 0.45, 3.96, 0.25], [K[0], K[1], 0.06], 0.035, 10);
  st.tube([px + 0.08, 4.1, -0.19], [px + 0.08, 4.1, 0.19], 0.02, 8);
  st.tube([px + 0.45, 3.96, -0.32], [px + 0.45, 3.96, 0.32], 0.045, 10); st.tube([K[0], K[1], -0.09], [K[0], K[1], 0.09], 0.045, 10);
  st.tube(K, H, 0.032, 10); st.tube([px + 0.32, 3.95, 0.12], [px - 0.9, 4.41, 0.05], 0.012, 6);
  st.set("#7f848a", 0.6, 0.7); st.tube([px, 4.965, -0.38], [px, 4.965, 0.38], 0.025, 8);
  for (const zz of [-0.35, 0, 0.35]) st.box(px - 0.16, 4.955, zz - 0.03, px + 0.16, 4.975, zz + 0.03);
  for (const dxh of [-0.13, 0.13]) {
    st.set("#aeb3b8", 0.7, 0.8); st.box(px + dxh - 0.035, 4.975, -0.62, px + dxh + 0.035, 4.995, 0.62);
    st.set("#262626", 0.3, 0.1); st.box(px + dxh - 0.025, 4.995, -0.58, px + dxh + 0.025, 5.018, 0.58);
  }
  st.set("#aeb3b8", 0.7, 0.8);
  for (const s of [1, -1]) { for (const dxh of [-0.13, 0.13]) st.tube([px + dxh, 4.985, s * 0.6], [px + dxh, 4.92, s * 0.86], 0.016, 6); st.tube([px - 0.13, 4.92, s * 0.86], [px + 0.13, 4.92, s * 0.86], 0.016, 6); }
  st.set("#2b2d30", 0.3, 0.2); st.tube([px + 0.62, 3.88, 0.3], [px + 3.4, 3.88, 0.3], 0.022, 6); st.tube([px + 3.4, 3.88, 0.3], [px + 3.4, 3.62, 0.3], 0.022, 6);
  st.set("#e4e0d6", 0.6, 0.05); st.tube([px + 1.5, 3.6, -0.5], [px + 1.5, 3.86, -0.5], 0.06, 10);
  st.set("#4a4d50", 0.1, 0); st.box(px - 1.5, 3.58, -0.6, px + 1.6, 3.662, 0.6);
}

function buildCar(G: Geos, cab: boolean, lead: boolean, mir: boolean, idx: number, motor: boolean): void {
  const st = G.st;
  const doorH: Hole[] = DOORS.map((dx): Hole => ({ x0: dx - 0.65, x1: dx + 0.65, y0: FLOOR, y1: DOOR_TOP }));
  const wins: V2[] = [[-5.82, -4.85], [-4.79, -3.82], [-0.97, -0.03], [0.03, 0.97], [3.82, 4.79], [4.85, 5.82], [-9.5, -8.62]];
  if (!cab) wins.push([8.62, 9.5]);
  const win: Hole[] = wins.map((p): Hole => ({ x0: p[0], x1: p[1], y0: WIN_B, y1: WIN_T }));
  if (cab) { win.push({ x0: 8.84, x1: 9.24, y0: 2.12, y1: 2.86 }); win.push({ x0: 9.36, x1: 9.64, y0: WIN_B, y1: WIN_T }); }
  const all = doorH.concat(win);
  for (const s of [1, -1]) {
    const ws = s * (mir ? -1 : 1);
    st.set(C_SUS, 0.7, 0.85); wall(st, -HALF, HALF, 1.0, GUT, all, 0, s);
    st.set(C_INW, 0.1, 0, 4); wall(st, -HALF + 0.07, HALF - 0.07, FLOOR, 3.06, all, -0.07, s);
    for (const h of win) {
      st.set(C_RUB, 0.3); reveal(st, h, 0, -0.07, s); frame(st, h, 0.002, 0.03, s);
      G.gl.set(C_GLASS, 1, 0.2); G.gl.stripX(prof(h.y0, h.y1, -0.02), h.x0, h.x1, s);
    }
    st.set("#8e9399", 0.5, 0.7); for (const h of doorH) reveal(st, h, 0, -0.07, s);
    st.set("#ffffff", 0.45, 0.15, 1); wall(st, -HALF, HALF, 1.9, 1.98, doorH, 0.003, s);
    st.set("#ffffff", 0.45, 0.15, 2); wall(st, -HALF, HALF, 1.82, 1.9, doorH, 0.003, s);
    for (const dx of DOORS) for (const k of [-1, 1]) {
      const wd = k * (mir ? -1 : 1);
      const g = ws > 0 ? (wd < 0 ? G.dL : G.dR) : (wd < 0 ? G.dLn : G.dRn);
      const gg = ws > 0 ? (wd < 0 ? G.gL : G.gR) : (wd < 0 ? G.gLn : G.gRn);
      const lx0 = k < 0 ? dx - 0.66 : dx, lx1 = k < 0 ? dx : dx + 0.66;
      const wh: Hole = k < 0 ? { x0: dx - 0.5, x1: dx - 0.1, y0: 2.02, y1: 2.86 } : { x0: dx + 0.1, x1: dx + 0.5, y0: 2.02, y1: 2.86 };
      g.set(C_SUSD, 0.7, 0.85); wall(g, lx0, lx1, FLOOR, DOOR_TOP, [wh], -0.035, s);
      g.set(C_RUB, 0.3); frame(g, wh, -0.033, 0.025, s);
      g.stripX(prof(FLOOR, DOOR_TOP, -0.031), k < 0 ? dx - 0.014 : dx, k < 0 ? dx : dx + 0.014, s);
      g.set("#ffffff", 0.45, 0.15, 1); g.stripX(prof(1.9, 1.98, -0.032), lx0, lx1, s);
      g.set("#ffffff", 0.45, 0.15, 2); g.stripX(prof(1.82, 1.9, -0.032), lx0, lx1, s);
      gg.set(C_GLASS, 1, 0.2); gg.stripX(prof(wh.y0, wh.y1, -0.045), wh.x0, wh.x1, s);
    }
    st.set(C_RUB, 0.3); st.stripX(prof(2.55, 2.87, 0.002), -1.73, -1.05, s);
    G.lab.set("#ffffff", 0.3, 0, 0, 0.9); labelSide(G.lab, -1.7, -1.08, 2.58, 2.84, s, R_SIDE, 0.004);
    G.lab.set("#ffffff", 0.2, 0, 0, 0); labelSide(G.lab, -9.45, -8.55, 1.47, 1.58, s, R_NUM[idx], 0.004);
    if (cab) {
      st.set(C_RUB, 0.3);
      st.stripX(prof(1.2, 2.98, 0.002), 8.74, 8.755, s); st.stripX(prof(1.2, 2.98, 0.002), 9.305, 9.32, s);
      st.stripX(prof(2.965, 2.98, 0.002), 8.74, 9.32, s); st.stripX(prof(1.2, 1.215, 0.002), 8.74, 9.32, s);
      st.set("#c9ccd0", 0.8, 0.9); st.tube([8.68, 1.45, s * (zAt(1.45) + 0.05)], [8.68, 2.55, s * (zAt(2.55) + 0.05)], 0.016, 8);
      st.set("#33363a", 0.3, 0.2); st.box(8.8, 0.72, s * 1.34, 9.28, 0.76, s * 1.5); st.box(8.8, 0.76, s * 1.34, 8.83, 1.0, s * 1.5); st.box(9.25, 0.76, s * 1.34, 9.28, 1.0, s * 1.5);
    }
  }
  st.set(C_ROOF, 0.2, 0.1); for (const s of [1, -1]) st.stripX(prof(GUT, ROOF_TOP), -HALF, HALF, s);
  st.set(C_SUS, 0.6, 0.8); for (const s of [1, -1]) st.box(-HALF, 3.115, s * 1.462, HALF, 3.16, s * 1.492);
  st.set(C_UNDER, 0.2, 0.1); st.box(-HALF, 0.97, -1.37, HALF, 1.0, 1.37);
  endFace(st, -HALF, -1);
  if (cab) cabFront(G, lead); else endFace(st, HALF, 1);
  interior(st, cab); underfloor(st, motor, cab);
  bogie(st, -6.9, motor, 0); bogie(st, 6.9, motor, cab ? 1 : 0);
  roofEquip(st, cab, motor); if (motor) panto(st, -6.0);
}

function gangway(st: Geo, xm: number): void {
  st.set("#2a2a2c", 0.2, 0.1); st.box(xm - 0.26, 1.15, -0.6, xm + 0.26, 3.1, 0.6);
  st.set("#1b1b1d", 0.2, 0.1); for (let x = xm - 0.21; x <= xm + 0.22; x += 0.06) st.box(x - 0.012, 1.12, -0.63, x + 0.012, 3.13, 0.63);
  st.set("#1f2124", 0.4, 0.3); st.box(xm - 0.6, 0.82, -0.09, xm + 0.6, 0.95, 0.09); st.box(xm - 0.08, 0.78, -0.13, xm + 0.08, 0.99, 0.13);
  st.set("#151515", 0.3, 0.1); for (const s of [1, -1]) { st.tube([xm - 0.26, 0.95, s * 0.75], [xm, 0.8, s * 0.75], 0.03, 6); st.tube([xm, 0.8, s * 0.75], [xm + 0.26, 0.95, s * 0.75], 0.03, 6); }
}

function wheelset(g: Geo): void {
  g.set("#6d7176", 0.6, 0.7); g.tube([0, 0, -1.0], [0, 0, 1.0], 0.085, 16);
  for (const s of [1, -1]) {
    const old = g.xf.M; g.xf.M = mmul(old, mRX((s * Math.PI) / 2));
    g.set("#a9adb2", 0.9, 0.85); g.lathe([[0.457, 0.495], [0.457, 0.51], [0.432, 0.53], [0.43, 0.535], [0.424, 0.62], [0.405, 0.62]], 40);
    g.set("#3b3631", 0.3, 0.2); g.lathe([[0.12, 0.47], [0.39, 0.495], [0.457, 0.495]], 40); g.lathe([[0.405, 0.62], [0.39, 0.6], [0.15, 0.61], [0.12, 0.635], [0.085, 0.635]], 40);
    g.set("#f2f2ee", 0.2, 0); g.box(0.16, 0.611, -0.014, 0.38, 0.617, 0.014);
    g.set("#8a8e93", 0.6, 0.6); for (let k = 0; k < 6; k++) { const a = (k * Math.PI) / 3; g.box(0.1 * Math.cos(a) - 0.015, 0.635, 0.1 * Math.sin(a) - 0.015, 0.1 * Math.cos(a) + 0.015, 0.65, 0.1 * Math.sin(a) + 0.015); }
    g.xf.M = old;
  }
}

function house(g: Geo, x: number, z: number, w: number, d: number, h: number, wc: string, rc: string): void {
  const y0 = -0.66, y1 = y0 + h, rh = 1.8, o = 0.4;
  g.set(wc, 0.15); g.box(x - w / 2, y0, z - d / 2, x + w / 2, y1, z + d / 2);
  g.tri([x - w / 2, y1, z - d / 2], [x - w / 2, y1, z + d / 2], [x - w / 2, y1 + rh * 0.92, z]); g.tri([x + w / 2, y1, z - d / 2], [x + w / 2, y1, z + d / 2], [x + w / 2, y1 + rh * 0.92, z]);
  g.set(rc, 0.3, 0.1);
  const xa = x - w / 2 - o, xb = x + w / 2 + o, za = z - d / 2 - o, zb = z + d / 2 + o;
  g.quad([xa, y1 - 0.15, za], [xb, y1 - 0.15, za], [xb, y1 + rh, z], [xa, y1 + rh, z]); g.quad([xa, y1 - 0.15, zb], [xb, y1 - 0.15, zb], [xb, y1 + rh, z], [xa, y1 + rh, z]);
  g.set("#34424e", 0.8, 0.2);
  for (let wx = x - w / 2 + 1.0; wx + 1.1 < x + w / 2 - 0.6; wx += 2.4) for (const fy of h > 4.5 ? [0.5, 3.1] : [0.5]) { g.box(wx, y0 + fy + 0.4, z + d / 2, wx + 1.1, y0 + fy + 1.5, z + d / 2 + 0.03); g.box(wx, y0 + fy + 0.4, z - d / 2 - 0.03, wx + 1.1, y0 + fy + 1.5, z - d / 2); }
}
function apartment(g: Geo, x: number, z: number, w: number, d: number, fl: number, face: number): void {
  const y0 = -0.66, h = fl * 2.9;
  g.set("#e6e3dc", 0.15); g.box(x - w / 2, y0, z - d / 2, x + w / 2, y0 + h + 0.4, z + d / 2);
  const zf = z + (face * d) / 2;
  for (let f = 0; f < fl; f++) {
    const y = y0 + f * 2.9;
    g.set("#3a4652", 0.8, 0.2); g.box(x - w / 2 + 0.5, y + 0.6, zf, x + w / 2 - 0.5, y + 2.4, zf + face * 0.02);
    if (f > 0) { g.set("#d2cfc8", 0.15); g.box(x - w / 2, y, zf, x + w / 2, y + 1.1, zf + face * 1.1); }
  }
}

const JPF = "'Hiragino Kaku Gothic ProN','Hiragino Sans','Noto Sans JP','Noto Sans CJK JP','Yu Gothic','Meiryo',sans-serif";
function fitText(ctx: CanvasRenderingContext2D, t: string, cx: number, cy: number, maxW: number): void {
  const w = ctx.measureText(t).width; ctx.save(); ctx.translate(cx, cy); if (w > maxW) ctx.scale(maxW / w, 1); ctx.fillText(t, 0, 0); ctx.restore();
}
function ledGrid(ctx: CanvasRenderingContext2D, r: number[], step: number): void {
  ctx.fillStyle = "rgba(0,0,0,0.5)";
  for (let x = r[0]; x < r[0] + r[2]; x += step) ctx.fillRect(x, r[1], Math.max(1, step * 0.3), r[3]);
  for (let y = r[1]; y < r[1] + r[3]; y += step) ctx.fillRect(r[0], y, r[2], Math.max(1, step * 0.3));
}
function drawAtlas(ctx: CanvasRenderingContext2D, p: Preset): void {
  ctx.clearRect(0, 0, AW, AH); ctx.textAlign = "center"; ctx.textBaseline = "middle";
  let r = R_FRONT; ctx.fillStyle = "#050505"; ctx.fillRect(r[0], r[1], r[2], r[3]);
  ctx.fillStyle = p.typeColor; ctx.font = "bold 140px " + JPF; fitText(ctx, p.type, 205, 138, 370);
  ctx.fillStyle = "#f6f3ea"; ctx.font = "bold 165px " + JPF; fitText(ctx, p.dest, 710, 138, 560);
  ledGrid(ctx, r, 6);
  r = R_SIDE; ctx.fillStyle = "#050505"; ctx.fillRect(r[0], r[1], r[2], r[3]);
  ctx.fillStyle = p.typeColor; ctx.font = "bold 66px " + JPF; fitText(ctx, p.type, 240, 352, 420);
  ctx.fillStyle = "#f6f3ea"; ctx.font = "bold 84px " + JPF; fitText(ctx, p.dest, 240, 442, 430);
  ledGrid(ctx, r, 5);
  r = R_RUN; ctx.fillStyle = "#050505"; ctx.fillRect(r[0], r[1], r[2], r[3]);
  ctx.fillStyle = "#ffb020"; ctx.font = "bold 84px " + JPF; fitText(ctx, p.line, 150, 594, 270); ledGrid(ctx, r, 5);
  ctx.fillStyle = "#1e2022"; ctx.font = "bold 50px " + JPF;
  for (let i = 0; i < 3; i++) { const q = R_NUM[i]; fitText(ctx, NUMS[i], q[0] + q[2] / 2, q[1] + q[3] / 2 + 2, q[2] - 24); }
}

const GL_SKY = [
  "vec3 skyc(vec3 d){ float h=d.y; vec3 zen=vec3(0.16,0.34,0.72); vec3 hor=vec3(0.78,0.85,0.93); vec3 gnd=vec3(0.3,0.31,0.27);",
  " return h>0.0 ? mix(hor,zen,pow(min(h,1.0),0.55)) : mix(hor,gnd,min(1.0,-h*5.0)); }",
  "vec3 aces(vec3 x){ return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14),0.0,1.0); }",
].join("\n");
const PREC = "#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n";
const VS_MAIN = [
  "attribute vec3 aP; attribute vec3 aN; attribute vec3 aC; attribute vec4 aM; attribute vec2 aU;",
  "uniform mat4 uVP; uniform mat4 uModel;",
  "varying vec3 vW; varying vec3 vN; varying vec3 vC; varying vec4 vM; varying vec2 vU;",
  "void main(){ vec4 w=uModel*vec4(aP,1.0); vW=w.xyz; vN=(uModel*vec4(aN,0.0)).xyz; vC=aC; vM=aM; vU=aU; gl_Position=uVP*w; }",
].join("\n");
const FS_MAIN = PREC + [
  "uniform vec3 uCam; uniform vec3 uSun; uniform vec3 uSA; uniform vec3 uSB; uniform mat4 uLVP;",
  "uniform sampler2D uSh; uniform sampler2D uTex; uniform float uUseTex; uniform float uAlpha; uniform float uShRes; uniform float uFogD; uniform float uDark; uniform vec3 uFogC;",
  "varying vec3 vW; varying vec3 vN; varying vec3 vC; varying vec4 vM; varying vec2 vU;",
  GL_SKY,
  "float unpack(vec4 c){ return dot(c, vec4(1.0, 1.0/255.0, 1.0/65025.0, 1.0/16581375.0)); }",
  "float shadowAt(vec3 p){ vec4 l=uLVP*vec4(p,1.0); vec3 q=l.xyz/l.w*0.5+0.5;",
  " if(q.x<0.0||q.x>1.0||q.y<0.0||q.y>1.0||q.z>1.0) return 1.0;",
  " float t=1.0/uShRes; float s=0.0;",
  " for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++){ float d=unpack(texture2D(uSh,q.xy+vec2(float(i),float(j))*t)); s+= (q.z-0.0004>d)?0.0:1.0; }",
  " return s/9.0; }",
  "void main(){",
  " vec3 base=vC; float id=vM.z; float dk=max(uDark,step(9.5,id)); id-=10.0*step(9.5,id);",
  " if(id>0.5&&id<1.5) base=uSA; else if(id>1.5&&id<2.5) base=uSB;",
  " if(uUseTex>0.5){ vec4 tx=texture2D(uTex,vU); if(tx.a<0.5) discard; base=tx.rgb; }",
  " base=pow(base,vec3(2.2));",
  " vec3 N=normalize(vN); vec3 V=normalize(uCam-vW); if(dot(N,V)<0.0) N=-N;",
  " vec3 L=normalize(uSun); float ndl=max(dot(N,L),0.0);",
  " float sh= ndl>0.0 ? shadowAt(vW+N*0.03) : 0.0; sh*=(1.0-dk);",
  " float spec=vM.x; float metal=vM.y; vec3 col;",
  " if(id>3.5){ col=base*(0.92+0.12*N.y)*mix(1.0,0.3,dk); }",
  " else {",
  "  vec3 hemi=mix(vec3(0.2,0.19,0.16),vec3(0.42,0.5,0.62),N.y*0.5+0.5); hemi*=mix(1.0,0.16,dk);",
  "  vec3 sunC=vec3(2.6,2.45,2.2);",
  "  vec3 diff=base*(hemi+sunC*ndl*sh)*(1.0-metal*0.55);",
  "  vec3 R=reflect(-V,N); float fres=pow(1.0-max(dot(N,V),0.0),5.0);",
  "  vec3 F0=mix(vec3(0.04),base,metal); vec3 F=F0+(vec3(1.0)-F0)*fres;",
  "  vec3 env=skyc(R)*mix(1.0,0.12,dk);",
  "  float shin=mix(8.0,140.0,spec); vec3 H=normalize(L+V);",
  "  float sp=pow(max(dot(N,H),0.0),shin)*(shin+8.0)/25.0;",
  "  col=diff+env*F*(0.25+0.75*spec)*(0.55+0.45*sh)+sunC*sp*F*ndl*sh*spec;",
  " }",
  " col+=base*vM.w*2.5;",
  " float dist=length(uCam-vW); col=mix(col,uFogC,1.0-exp(-dist*uFogD));",
  " col=pow(aces(col*0.7),vec3(1.0/2.2));",
  " float a=uAlpha; if(a<0.99){ float fr=pow(1.0-max(dot(N,V),0.0),3.0); a=clamp(a+fr*0.5,0.0,1.0); }",
  " gl_FragColor=vec4(col,a);",
  "}",
].join("\n");
const VS_DEPTH = "attribute vec3 aP; uniform mat4 uVP; uniform mat4 uModel; void main(){ gl_Position=uVP*uModel*vec4(aP,1.0); }";
const FS_DEPTH = PREC + "vec4 pk(float d){ vec4 e=fract(d*vec4(1.0,255.0,65025.0,16581375.0)); e-=e.yzww*vec4(1.0/255.0,1.0/255.0,1.0/255.0,0.0); return e; }\nvoid main(){ gl_FragColor=pk(gl_FragCoord.z); }";
const VS_SKY = "attribute vec2 aP; varying vec2 vP; void main(){ vP=aP; gl_Position=vec4(aP,0.999,1.0); }";
const FS_SKY = PREC + GL_SKY + "\nuniform vec3 uF; uniform vec3 uR; uniform vec3 uU; uniform float uTx; uniform float uTy; uniform vec3 uSun; varying vec2 vP;\nvoid main(){ vec3 d=normalize(uF+vP.x*uTx*uR+vP.y*uTy*uU); vec3 c=skyc(d); float sd=max(dot(d,normalize(uSun)),0.0); c+=vec3(1.0,0.9,0.7)*(pow(sd,900.0)*25.0+pow(sd,10.0)*0.22); gl_FragColor=vec4(pow(aces(c*0.7),vec3(1.0/2.2)),1.0); }";
