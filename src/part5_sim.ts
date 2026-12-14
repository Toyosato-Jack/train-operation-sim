
// ================= SIMULATION =================
interface GT { id: number; dir: number; path: Pt[]; lim: Float32Array; lx0: number; x: number; v: number; aAct: number; aCmd: number; type: TypeDef; dest: number; stops: number[]; si: number; state: string; dwellT: number; doorT: number; doorOpen: boolean; doorSide: number; atlas: WebGLTexture | null; atlasKey: string; band: string; band2: string; player: boolean; trig: number; dist: number; hideLead: boolean; ai: string; arrT: number }
interface Rec { st: number; arrS: number; depS: number; arrived: boolean; arr: number; departed: boolean; dep: number; err: number; stopPts: number; punct: number; comfort: number; ann: number; opened: boolean; closed: boolean; board: number; boarding: boolean; pass: boolean; notes: string[] }
const B_PLAN = 0.62, A_MAX0 = 0.833;
function aMax(v: number): number { const k = v * 3.6; return k < 40 ? A_MAX0 : A_MAX0 * 40 / k; }
function resist(v: number): number { const k = v * 3.6; return (0.02 + 0.00003 * k * k) * 0.2778; }
function makeLim(route: Route, path: Pt[]): { lim: Float32Array; x0: number } {
  const x0 = path[0][0] - 100, x1 = path[path.length - 1][0] + 100, n = Math.ceil((x1 - x0) / 10) + 1;
  const lim = new Float32Array(n); for (let i = 0; i < n; i++) lim[i] = limitAt(route, path, x0 + i * 10) / 3.6;
  return { lim, x0 };
}
function limAt(t: GT, x: number): number { const i = Math.max(0, Math.min(t.lim.length - 1, Math.round((x - t.lx0) / 10))); return t.lim[i]; }
function limNow(t: GT): number { let m = 1e9; for (let k = 0; k <= 6; k++) m = Math.min(m, limAt(t, t.x - t.dir * k * 10)); return m; }
interface Con { d: number; v: number }
function atoCore(v: number, lim: number, cons: Con[]): number {
  let vA = lim, stopD = 1e9;
  for (const c of cons) { if (c.v <= 0.01) stopD = Math.min(stopD, c.d); else vA = Math.min(vA, Math.sqrt(c.v * c.v + 2 * B_PLAN * Math.max(0, c.d - 10))); }
  if (stopD < 1e8) {
    vA = Math.min(vA, Math.sqrt(2 * B_PLAN * Math.max(0, stopD - 0.2)));
    if (stopD < 400) {
      if (v < 0.05) return stopD > 0.6 ? 0.35 : -0.5;
      const req = (v * v) / (2 * Math.max(0.02, stopD));
      if (req > B_PLAN * 0.9 || stopD < 4) return -Math.min(1.15, req);
      if (v < 2.5 && stopD < 30) return v < 1.6 ? 0.2 : 0;
    }
  }
  if (v > vA + 0.25) return -Math.min(1.0, 0.35 + (v - vA) * 0.5);
  if (v < vA - 1.2) return Math.min(aMax(v), 0.3 + (vA - v) * 0.25);
  return 0;
}
function physStep(t: GT, dt: number): void {
  let cmd = t.aCmd;
  if (t.doorT > 0 || t.doorOpen) cmd = Math.min(cmd, -0.4);
  if (cmd > 0) cmd = Math.min(cmd, aMax(t.v));
  t.aAct += (cmd - t.aAct) * Math.min(1, dt / 0.4);
  let a = t.aAct; if (t.v > 0) a -= resist(t.v);
  t.v += a * dt; if (t.v < 0) t.v = 0;
  if (t.v === 0 && t.aAct < 0) t.aAct = Math.max(t.aAct, -0.05);
  t.x += t.dir * t.v * dt; t.dist += t.v * dt;
}
function baseCons(t: GT, stopIdx: number): Con[] {
  const cons: Con[] = [];
  if (stopIdx < t.stops.length) cons.push({ d: (stopFront(t.stops[stopIdx], t.dir) - t.x) * t.dir, v: 0 });
  const p = t.path; const end = t.dir > 0 ? p[p.length - 1][0] - 9 - t.x : t.x - (p[0][0] + 9);
  cons.push({ d: end, v: 0 });
  for (let i = 1; i <= 90; i++) { const d = i * 10; const l = limAt(t, t.x + t.dir * d); cons.push({ d: d - 5, v: l }); }
  return cons;
}
function simRunTimes(route: Route, path: Pt[], stops: number[]): number[] {
  const L = makeLim(route, path);
  const t: GT = { id: -1, dir: 1, path, lim: L.lim, lx0: L.x0, x: stopFront(stops[0], 1), v: 0, aAct: 0, aCmd: 0, type: TYPES[0], dest: 0, stops, si: 1, state: "run", dwellT: 0, doorT: 0, doorOpen: false, doorSide: 0, atlas: null, atlasKey: "", band: "#fff", band2: "#fff", player: false, trig: 0, dist: 0, hideLead: false, ai: "", arrT: 0 };
  const out: number[] = []; let tm = 0; const dt = 0.1;
  while (t.si < stops.length && tm < 7200) {
    t.aCmd = atoCore(t.v, limNow(t), baseCons(t, t.si)); physStep(t, dt); tm += dt;
    const d = stopFront(stops[t.si], 1) - t.x;
    if (t.v < 0.02 && Math.abs(d) < 1.5) { out.push(tm); tm = 0; t.si++; t.v = 0; t.aAct = 0; }
  }
  return out;
}
