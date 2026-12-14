
// ================= ROUTE / WORLD DATA (架空路線) =================
type Pt = [number, number];
interface Edge { pts: Pt[] }
interface Plat { x0: number; x1: number; z0: number; z1: number; st: number; canopy: boolean }
interface StDef { name: string; kana: string; roma: string; x: number; xfer: string }
interface Sig { x: number; z: number; kind: string; st: number; seg: number; aspect: number }
interface Seg { a: number; b: number; res: number }
interface Route { curves: number[][]; tunnels: number[][]; xings: number[]; kind: string; edges: Edge[]; plats: Plat[]; seq: number[]; segs: Seg[]; bufs: { x: number; z: number; dir: number }[]; xMin: number; xMax: number; base: number[][] }
interface TypeDef { id: string; name: string; short: string; color: string; band: string; band2: string; main: number[]; branch: number[]; quad: string }

const STN: StDef[] = [
  { name: "桜ヶ丘中央", kana: "さくらがおかちゅうおう", roma: "Sakuragaoka-Chuo", x: 0, xfer: "" },
  { name: "東町", kana: "ひがしまち", roma: "Higashimachi", x: 1500, xfer: "" },
  { name: "若葉台", kana: "わかばだい", roma: "Wakabadai", x: 3200, xfer: "急行・快速の停車駅です" },
  { name: "港北", kana: "こうほく", roma: "Kohoku", x: 4800, xfer: "" },
  { name: "緑川", kana: "みどりかわ", roma: "Midorikawa", x: 7000, xfer: "" },
  { name: "青葉", kana: "あおば", roma: "Aoba", x: 9500, xfer: "温泉口方面、支線はお乗り換えです" },
  { name: "白浜", kana: "しらはま", roma: "Shirahama", x: 12000, xfer: "" },
  { name: "山辺", kana: "やまべ", roma: "Yamabe", x: 15500, xfer: "" },
  { name: "霧ヶ峰", kana: "きりがみね", roma: "Kirigamine", x: 18000, xfer: "" },
  { name: "湖畔", kana: "こはん", roma: "Kohan", x: 20500, xfer: "" },
  { name: "学園前", kana: "がくえんまえ", roma: "Gakuen-mae", x: 12500, xfer: "" },
  { name: "温泉口", kana: "おんせんぐち", roma: "Onsenguchi", x: 15000, xfer: "" },
];
const TYPES: TypeDef[] = [
  { id: "L", name: "各駅停車", short: "各停", color: "#3fb9f2", band: "#00a0e0", band2: "#00a0e0", main: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], branch: [0, 1, 2, 3, 4, 5, 10, 11], quad: "L" },
  { id: "R", name: "快速", short: "快速", color: "#ff8a2a", band: "#f15a22", band2: "#f15a22", main: [0, 2, 4, 5, 6, 7, 8, 9], branch: [0, 2, 4, 5, 10, 11], quad: "R" },
  { id: "E", name: "急行", short: "急行", color: "#ff4646", band: "#e60033", band2: "#e60033", main: [0, 2, 5, 7, 9], branch: [], quad: "R" },
  { id: "X", name: "特急", short: "特急", color: "#ffd84a", band: "#f68b1e", band2: "#1b9e48", main: [0, 5, 9], branch: [], quad: "R" },
];
const TLEN = 59.7;
function stopFront(st: number, dir: number): number {
  if (st === 0) return dir > 0 ? 62 : 3;
  if (st === 9) return dir > 0 ? 20492 : 20428;
  if (st === 11) return dir > 0 ? 14992 : 14930;
  return STN[st].x + 30 * dir;
}
function zOn(pts: Pt[], x: number): number {
  if (x <= pts[0][0]) return pts[0][1];
  const n = pts.length; if (x >= pts[n - 1][0]) return pts[n - 1][1];
  let lo = 0, hi = n - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (pts[m][0] <= x) lo = m; else hi = m; }
  const a = pts[lo], b = pts[hi]; return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]);
}
function slopeOn(pts: Pt[], x: number): number {
  const n = pts.length; if (x <= pts[0][0] || x >= pts[n - 1][0]) return 0;
  let lo = 0, hi = n - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (pts[m][0] <= x) lo = m; else hi = m; }
  const a = pts[lo], b = pts[hi]; return (b[1] - a[1]) / (b[0] - a[0]);
}
function cut(pts: Pt[], xa: number, xb: number): Pt[] {
  const r: Pt[] = [];
  if (xa > pts[0][0]) r.push([xa, zOn(pts, xa)]);
  for (const p of pts) if (p[0] >= xa && p[0] <= xb) r.push([p[0], p[1]]);
  if (xb < pts[pts.length - 1][0]) r.push([xb, zOn(pts, xb)]);
  return r;
}
function joinP(...parts: Pt[][]): Pt[] {
  const r: Pt[] = [];
  for (const p of parts) for (const q of p) { if (r.length && q[0] <= r[r.length - 1][0] + 1e-6) continue; r.push([q[0], q[1]]); }
  return r;
}
function loopPts(c: number, s: number): Pt[] { return [[c - 350, 0], [c - 200, 2 * s], [c + 200, 2 * s], [c + 350, 0]]; }

const TZ = [-22.8, -14.4, -10.4, -2.0, 2.0, 10.4, 14.4, 22.8], TT = [-6, -6, -2, -2, 2, 2, 6, 6];
const P_TERM: Pt[][] = TZ.map((z, i): Pt[] => [[-5, z], [175, z], [460, TT[i]]]);
const P_DL: Pt[] = [[460, -6], [2850, -6], [3000, -10], [3400, -10], [3550, -6], [5700, -6], [6000, -2]];
const P_DR: Pt[] = [[460, -2], [6000, -2]];
const P_UR: Pt[] = [[460, 2], [6000, 2]];
const P_UL: Pt[] = [[460, 6], [2850, 6], [3000, 10], [3400, 10], [3550, 6], [5700, 6], [6000, 2]];
const P_X: Pt[] = [[9000, -2], [9150, -9]];

function buildRoute(kind: string): Route {
  const E: Edge[] = []; const add = (pts: Pt[]): Pt[] => { E.push({ pts }); return pts; };
  P_TERM.forEach((p) => add(p)); add(P_DL); add(P_DR); add(P_UR); add(P_UL); add(P_X);
  const plats: Plat[] = [];
  const pl = (st: number, x0: number, x1: number, zs: number[][], canopy = true): void => { for (const z of zs) plats.push({ x0, x1, z0: z[0], z1: z[1], st, canopy }); };
  pl(0, 0, 175, [[-21.2, -16.0], [-8.8, -3.6], [3.6, 8.8], [16.0, 21.2]]);
  pl(1, 1420, 1580, [[-12, -7.6], [7.6, 12]]); pl(2, 3120, 3280, [[-8.4, -3.6], [3.6, 8.4]]); pl(3, 4720, 4880, [[-12, -7.6], [7.6, 12]]);
  pl(4, 6920, 7080, [[-8, -3.6], [3.6, 8]]); pl(5, 9420, 9580, [[-7.4, -3.6], [3.6, 8]]);
  const bufs: { x: number; z: number; dir: number }[] = TZ.map((z) => ({ x: -5, z, dir: -1 }));
  const segs: Seg[] = [];
  const base: number[][] = [[-100, 6000, 110], [6000, 30000, 100]];
  if (kind === "main") {
    add([[6000, -2], [9000, -2], [13200, -2], [13500, 0]]); add([[6000, 2], [13200, 2], [13500, 0]]);
    add([[9150, -9], [9700, -9], [10600, -70]]);
    add([[13500, 0], [15150, 0]]); add(loopPts(15500, -1)); add(loopPts(15500, 1));
    add([[15850, 0], [17650, 0]]); add(loopPts(18000, -1)); add(loopPts(18000, 1));
    add([[18350, 0], [20100, 0]]); add([[20100, 0], [20250, -2.2], [20503, -2.2]]); add([[20100, 0], [20250, 2.2], [20503, 2.2]]);
    pl(6, 11920, 12080, [[-8, -3.6], [3.6, 8]]); pl(7, 15420, 15580, [[-8, -3.6], [3.6, 8]]); pl(8, 17920, 18080, [[-8, -3.6], [3.6, 8]]);
    pl(9, 20320, 20500, [[-8, -3.8], [3.8, 8]]);
    bufs.push({ x: 20503, z: -2.2, dir: 1 }, { x: 20503, z: 2.2, dir: 1 });
    segs.push({ a: 13500, b: 15150, res: -1 }, { a: 15850, b: 17650, res: -1 }, { a: 18350, b: 20100, res: -1 });
    base.push([13500, 30000, 85]);
    return { kind, edges: E, plats, seq: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], segs, bufs, xMin: -60, xMax: 20560, base, curves: CURVES_C.concat(CURVES_M), tunnels: TUN_M, xings: XING_C.concat(XING_M) };
  }
  add([[6000, -2], [9000, -2], [9700, -2], [10600, 62]]); add([[6000, 2], [9700, 2], [10600, 66]]);
  add([[9150, -9], [9700, -9], [10100, 0], [12150, 0]]); add(loopPts(12500, -1)); add(loopPts(12500, 1));
  add([[12850, 0], [15003, 0]]);
  pl(10, 12420, 12580, [[-8, -3.6], [3.6, 8]]); pl(11, 14820, 14998, [[-6, -1.6], [1.6, 6]]);
  bufs.push({ x: 15003, z: 0, dir: 1 });
  segs.push({ a: 9600, b: 12150, res: -1 }, { a: 12850, b: 15000, res: -1 });
  base.push([9600, 30000, 75]);
  return { kind, edges: E, plats, seq: [0, 1, 2, 3, 4, 5, 10, 11], segs, bufs, xMin: -60, xMax: 15060, base, curves: CURVES_C.concat(CURVES_B), tunnels: TUN_B, xings: XING_C.concat(XING_B) };
}

function downPath(kind: string, quad: string): Pt[] {
  const t = quad === "L" ? 0 : 2;
  const pre = joinP(P_TERM[t], quad === "L" ? P_DL : P_DR);
  if (kind === "main") return joinP(pre, [[6000, -2], [13200, -2], [13500, 0], [15150, 0]], loopPts(15500, -1), [[15850, 0], [17650, 0]], loopPts(18000, -1), [[18350, 0], [20100, 0], [20250, -2.2], [20503, -2.2]]);
  return joinP(pre, [[6000, -2], [9000, -2]], P_X, [[9150, -9], [9700, -9], [10100, 0], [12150, 0]], loopPts(12500, -1), [[12850, 0], [15003, 0]]);
}
function upPath(kind: string, quad: string): Pt[] {
  const t = quad === "L" ? 6 : 4;
  const pre = joinP(P_TERM[t], quad === "L" ? P_UL : P_UR);
  if (kind === "main") return joinP(pre, [[6000, 2], [13200, 2], [13500, 0], [15150, 0]], loopPts(15500, 1), [[15850, 0], [17650, 0]], loopPts(18000, 1), [[18350, 0], [20100, 0], [20250, 2.2], [20503, 2.2]]);
  return joinP([[9150, -9], [9700, -9], [10100, 0], [12150, 0]], loopPts(12500, 1), [[12850, 0], [15003, 0]]);
}
function limitAt(route: Route, path: Pt[], x: number): number {
  let lim = 120;
  for (const b of route.base) if (x >= b[0] && x < b[1]) lim = b[2];
  const s = Math.abs(slopeOn(path, x));
  if (s > 0.03) lim = Math.min(lim, 45); else if (s > 0.004) lim = Math.min(lim, 55);
  if (x < 200) lim = Math.min(lim, 45);
  const cr = curveR(route, x); if (cr > 0) lim = Math.min(lim, curveLim(cr));
  return lim;
}

// ---- alignment (curves), tunnels, level crossings ----
const CURVES_C: number[][] = [[2000, 2600, 600, 1], [5000, 5500, 800, -1], [7300, 7900, 500, 1]];
const CURVES_M: number[][] = [[10400, 11300, 600, -1], [13700, 14700, 400, 1], [16200, 17200, 500, -1], [18600, 19200, 600, 1]];
const CURVES_B: number[][] = [[10300, 11000, 300, -1], [13200, 13900, 400, 1]];
const TUN_M: number[][] = [[10600, 11200, 7.6], [13900, 14800, 6.2], [16400, 17200, 6.2]];
const TUN_B: number[][] = [[10700, 11400, 6.2], [13300, 14000, 6.2]];
const XING_C = [6500, 8300], XING_M = [12700, 19500], XING_B = [11800, 14550];
const LIMV = [45, 55, 65, 75, 80, 95];
function curveLim(R: number): number { return R <= 300 ? 55 : R <= 400 ? 65 : R <= 500 ? 75 : R <= 600 ? 80 : 95; }
function curveR(route: Route, s: number): number { for (const c of route.curves) if (s >= c[0] && s <= c[1]) return c[2]; return 0; }
interface Align { s0: number; step: number; X: Float64Array; Z: Float64Array; P: Float64Array }
let AL: Align = { s0: -1e6, step: 2e6, X: new Float64Array([-1e6, 1e6]), Z: new Float64Array(2), P: new Float64Array(2) };
let TUNS: number[][] = [];
const BEND = { on: false, ox: 0, oz: 0, rig: false, rs: 0, rn: 0, ax: 0, az: 0, rc: 1, rsn: 0 };
function setAlign(route: Route): void {
  const s0 = -400, s1 = route.xMax + 800, step = 5, n = Math.ceil((s1 - s0) / step) + 1;
  const X = new Float64Array(n), Z = new Float64Array(n), P = new Float64Array(n);
  let x = s0, z = 0, p = 0;
  for (let i = 0; i < n; i++) {
    X[i] = x; Z[i] = z; P[i] = p; const s = s0 + i * step + step / 2; let k = 0;
    for (const c of route.curves) if (s >= c[0] && s < c[1]) k = c[3] / c[2];
    const pm = p + (k * step) / 2; x += step * Math.cos(pm); z += step * Math.sin(pm); p += k * step;
  }
  AL = { s0, step, X, Z, P }; TUNS = route.tunnels;
}
function alAt(s: number): number[] {
  const a = AL, n = a.X.length, f = (s - a.s0) / a.step;
  if (f <= 0) { const p = a.P[0], d = s - a.s0; return [a.X[0] + d * Math.cos(p), a.Z[0] + d * Math.sin(p), p]; }
  if (f >= n - 1) { const p = a.P[n - 1], d = s - (a.s0 + (n - 1) * a.step); return [a.X[n - 1] + d * Math.cos(p), a.Z[n - 1] + d * Math.sin(p), p]; }
  const i = Math.floor(f), t = f - i;
  return [a.X[i] + (a.X[i + 1] - a.X[i]) * t, a.Z[i] + (a.Z[i + 1] - a.Z[i]) * t, a.P[i] + (a.P[i + 1] - a.P[i]) * t];
}
function W(s: number, n: number): number[] { const a = alAt(s); return [a[0] - n * Math.sin(a[2]), a[1] + n * Math.cos(a[2]), a[2]]; }
function projS(wx: number, wz: number): number[] {
  const a = AL; let best = 0, bd = 1e18;
  for (let i = 0; i < a.X.length; i += 4) { const d = (a.X[i] - wx) ** 2 + (a.Z[i] - wz) ** 2; if (d < bd) { bd = d; best = i; } }
  for (let i = Math.max(0, best - 4); i <= Math.min(a.X.length - 1, best + 4); i++) { const d = (a.X[i] - wx) ** 2 + (a.Z[i] - wz) ** 2; if (d < bd) { bd = d; best = i; } }
  return [a.s0 + best * a.step, Math.sqrt(bd)];
}
function darkAt(s: number, n: number, y: number): boolean { for (const t of TUNS) if (s > t[0] + 0.5 && s < t[1] - 0.5 && Math.abs(n) <= t[2] + 0.6 && y < 12) return true; return false; }
function tunAt(s: number): number[] | null { for (const t of TUNS) if (s > t[0] && s < t[1]) return t; return null; }
interface XUnit { s: number; n: number; side: number }
function xingUnits(route: Route, c: number): XUnit[] {
  const zs = xingZs(route, c); const lo = Math.min(...zs), hi = Math.max(...zs);
  return [{ s: c + 4.2, n: lo - 3.0, side: 1 }, { s: c - 4.2, n: hi + 3.0, side: -1 }];
}
function xingZs(route: Route, c: number): number[] { const z = edgeAtX(route, c).filter((v) => Math.abs(v) < 30); return z.length ? z : [0]; }
