
// ================= ROUTE / WORLD DATA (架空路線) =================
type Pt = [number, number];
interface Edge { pts: Pt[] }
interface Plat { x0: number; x1: number; z0: number; z1: number; st: number; canopy: boolean }
interface StDef { name: string; kana: string; roma: string; x: number; xfer: string }
interface Sig { x: number; z: number; kind: string; st: number; seg: number; aspect: number }
interface Seg { a: number; b: number; res: number }
interface Route { kind: string; edges: Edge[]; plats: Plat[]; seq: number[]; segs: Seg[]; bufs: { x: number; z: number; dir: number }[]; xMin: number; xMax: number; base: number[][] }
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
    return { kind, edges: E, plats, seq: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], segs, bufs, xMin: -60, xMax: 20560, base };
  }
  add([[6000, -2], [9000, -2], [9700, -2], [10600, 62]]); add([[6000, 2], [9700, 2], [10600, 66]]);
  add([[9150, -9], [9700, -9], [10100, 0], [12150, 0]]); add(loopPts(12500, -1)); add(loopPts(12500, 1));
  add([[12850, 0], [15003, 0]]);
  pl(10, 12420, 12580, [[-8, -3.6], [3.6, 8]]); pl(11, 14820, 14998, [[-6, -1.6], [1.6, 6]]);
  bufs.push({ x: 15003, z: 0, dir: 1 });
  segs.push({ a: 9600, b: 12150, res: -1 }, { a: 12850, b: 15000, res: -1 });
  base.push([9600, 30000, 75]);
  return { kind, edges: E, plats, seq: [0, 1, 2, 3, 4, 5, 10, 11], segs, bufs, xMin: -60, xMax: 15060, base };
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
  return lim;
}
