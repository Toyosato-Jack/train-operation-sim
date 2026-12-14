
// ================= WORLD GEOMETRY (chunks) =================
const CH = 250;
const SIGN_W = 2048, SIGN_H = 2048;
function signRect(i: number): number[] { return [(i % 2) * 1024, Math.floor(i / 2) * 256, 1024, 256]; }
function suv(r: number[], flip: boolean): number[] {
  const u0 = r[0] / SIGN_W + 0.002, u1 = (r[0] + r[2]) / SIGN_W - 0.002, v0 = r[1] / SIGN_H + 0.002, v1 = (r[1] + r[3]) / SIGN_H - 0.002;
  return flip ? [u1, v0, u0, v0, u0, v1, u1, v1] : [u0, v0, u1, v0, u1, v1, u0, v1];
}
function drawSigns(ctx: CanvasRenderingContext2D, route: Route): void {
  ctx.fillStyle = "#000"; ctx.fillRect(0, 0, SIGN_W, SIGN_H);
  const seq = route.seq;
  for (let k = 0; k < seq.length; k++) {
    const st = seq[k], r = signRect(st), s = STN[st];
    ctx.fillStyle = "#fbfbf8"; ctx.fillRect(r[0], r[1], r[2], r[3]);
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillStyle = "#1a1a1a"; ctx.font = "bold 40px " + JPF; fitText(ctx, s.kana, r[0] + 512, r[1] + 34, 700);
    ctx.font = "bold 112px " + JPF; fitText(ctx, s.name, r[0] + 512, r[1] + 108, 760);
    ctx.font = "bold 34px " + JPF; ctx.fillStyle = "#333"; fitText(ctx, s.roma, r[0] + 512, r[1] + 170, 700);
    ctx.fillStyle = "#1f8a4c"; ctx.fillRect(r[0], r[1] + 196, r[2], 60);
    ctx.fillStyle = "#1f8a4c"; ctx.fillRect(r[0] + 40, r[1] + 20, 120, 44);
    ctx.fillStyle = "#fff"; ctx.font = "bold 30px " + JPF; fitText(ctx, "SK" + String(k + 1).padStart(2, "0"), r[0] + 100, r[1] + 43, 110);
    const prev = k > 0 ? STN[seq[k - 1]].name : "", next = k < seq.length - 1 ? STN[seq[k + 1]].name : "";
    ctx.font = "bold 36px " + JPF; ctx.fillStyle = "#fff";
    ctx.textAlign = "left"; if (prev) ctx.fillText("◀ " + prev, r[0] + 24, r[1] + 227);
    ctx.textAlign = "right"; if (next) ctx.fillText(next + " ▶", r[0] + 1000, r[1] + 227);
    if (st === 5 && route.kind === "main") { ctx.textAlign = "right"; ctx.font = "bold 24px " + JPF; ctx.fillStyle = "#e8f5ec"; ctx.fillText("（支線 学園前方面は乗換）", r[0] + 820, r[1] + 227); }
  }
  for (let i = 0; i < LIMV.length; i++) {
    const r = limRect(LIMV[i]); ctx.fillStyle = "#111"; ctx.fillRect(r[0], r[1], r[2], r[3]); ctx.fillStyle = "#fafafa"; ctx.fillRect(r[0] + 12, r[1] + 12, r[2] - 24, r[3] - 24);
    ctx.fillStyle = "#111"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.font = "bold 34px " + JPF; ctx.fillText("曲線", r[0] + 128, r[1] + 48);
    ctx.font = "bold 130px " + JPF; fitText(ctx, String(LIMV[i]), r[0] + 128, r[1] + 148, 210);
  }
  // generic boards
  let r = signRect(14); ctx.fillStyle = "#123a6b"; ctx.fillRect(r[0], r[1], r[2], r[3]);
  ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.font = "bold 120px " + JPF; fitText(ctx, "桜ヶ丘電鉄", r[0] + 512, r[1] + 128, 900);
  r = signRect(15); ctx.fillStyle = "#f5f2e8"; ctx.fillRect(r[0], r[1], r[2], r[3]);
  ctx.fillStyle = "#c62828"; ctx.font = "bold 96px " + JPF; fitText(ctx, "止まれ　停止位置", r[0] + 512, r[1] + 128, 900);
}

interface World { route: Route; sigs: Sig[]; player: Pt[] }

function edgeAtX(route: Route, x: number): number[] {
  const zs: number[] = [];
  for (const e of route.edges) { const p = e.pts; if (x >= p[0][0] && x <= p[p.length - 1][0]) zs.push(zOn(p, x)); }
  return zs;
}
function bandAt(w: World, x: number): number[] {
  let lo = 1e9, hi = -1e9;
  for (const z of edgeAtX(w.route, x)) { lo = Math.min(lo, z); hi = Math.max(hi, z); }
  for (const p of w.route.plats) if (x >= p.x0 - 40 && x <= p.x1 + 40) { lo = Math.min(lo, p.z0); hi = Math.max(hi, p.z1); }
  if (x < 0 && x > -80) { lo = Math.min(lo, -30); hi = Math.max(hi, 30); }
  if (lo > hi) { lo = 0; hi = 0; }
  return [lo, hi];
}
function lbox(g: Geo, xa: number, za: number, xb: number, zb: number, d0: number, d1: number, y0: number, y1: number): void {
  g.hexa([[xa, y0, za + d0], [xb, y0, zb + d0], [xb, y0, zb + d1], [xa, y0, za + d1], [xa, y1, za + d0], [xb, y1, zb + d0], [xb, y1, zb + d1], [xa, y1, za + d1]]);
}
function person(g: Geo, x: number, z: number, rnd: () => number): void {
  const cols = ["#2b2f3a", "#3d4a5c", "#5a3d3d", "#e8e4dc", "#6b7a52", "#24324a", "#8a6d4b", "#b04a4a", "#d9d2c0", "#33363b"];
  const h = 1.5 + rnd() * 0.3, y0 = 1.1;
  g.set(cols[Math.floor(rnd() * 3)] , 0.1); g.box(x - 0.13, y0, z - 0.1, x - 0.02, y0 + h * 0.47, z + 0.1); g.box(x + 0.02, y0, z - 0.1, x + 0.13, y0 + h * 0.47, z + 0.1);
  g.set(cols[Math.floor(rnd() * cols.length)], 0.15); g.box(x - 0.2, y0 + h * 0.47, z - 0.13, x + 0.2, y0 + h * 0.84, z + 0.13);
  g.set("#e0b896", 0.1); g.box(x - 0.1, y0 + h * 0.85, z - 0.1, x + 0.1, y0 + h, z + 0.1);
  g.set(rnd() < 0.7 ? "#1d1a18" : "#6b4a2e", 0.1); g.box(x - 0.11, y0 + h * 0.95, z - 0.11, x + 0.11, y0 + h + 0.03, z + 0.11);
}
function tree(g: Geo, x: number, z: number, h: number, r: number, rnd: () => number): void {
  g.set("#5b4632", 0.1); g.tube([x, -0.66, z], [x, -0.66 + h, z], 0.16 + r * 0.04, 5, false);
  g.set([0.15 + rnd() * 0.1, 0.3 + rnd() * 0.14, 0.12 + rnd() * 0.06], 0.1);
  const old = g.xf.M; g.xf.M = mmul(old, mT(x, -0.66 + h * 0.75, z));
  g.lathe([[0, -0.1], [r * 0.85, r * 0.35], [r, r * 0.9], [r * 0.7, r * 1.5], [0, r * 1.9]], 7);
  g.xf.M = old;
}
function hill(g: Geo, x: number, z: number, r: number, h: number, c: V3): void {
  const old = g.xf.M; g.xf.M = mmul(old, mT(x, -0.7, z)); g.set(c, 0.02);
  g.lathe([[r, 0], [r * 0.72, h * 0.45], [r * 0.38, h * 0.85], [0, h]], 9); g.xf.M = old;
}

function rigid(s: number, n: number): void { const w = W(s, n); BEND.rig = true; BEND.rs = s; BEND.rn = n; BEND.ax = w[0]; BEND.az = w[1]; BEND.rc = Math.cos(w[2]); BEND.rsn = Math.sin(w[2]); }
function unrigid(): void { BEND.rig = false; }
function limRect(v: number): number[] { const i = Math.max(0, LIMV.indexOf(v)); const r = signRect(12 + Math.floor(i / 4)); return [r[0] + (i % 4) * 256, r[1], 256, 256]; }
function xUnitStatic(g: Geo, u: XUnit): void {
  const s = u.s, n = u.n, away = -u.side;
  g.set("#9b9b95", 0.2); g.box(s - 0.35, -0.7, n - 0.35, s + 0.35, -0.5, n + 0.35);
  for (let y = -0.5, k = 0; y < 4.4; y += 0.4, k++) { g.set(k % 2 ? "#151515" : "#f2c200", 0.3, 0.1); g.box(s - 0.065, y, n - 0.065, s + 0.065, Math.min(4.4, y + 0.4), n + 0.065); }
  // X sign (踏切警標)
  for (const a of [0.62, -0.62]) {
    const ca = Math.cos(a), sa = Math.sin(a);
    for (let k = 0; k < 6; k++) {
      const t0 = -0.66 + k * 0.22, t1 = t0 + 0.22; g.set(k % 2 ? "#141414" : "#f5c400", 0.3);
      const P = (t: number, w: number, dn: number): V3 => [s + t * ca - w * sa, 4.12 + t * sa + w * ca, n + dn];
      g.hexa([P(t0, -0.09, -0.02), P(t1, -0.09, -0.02), P(t1, -0.09, 0.02), P(t0, -0.09, 0.02), P(t0, 0.09, -0.02), P(t1, 0.09, -0.02), P(t1, 0.09, 0.02), P(t0, 0.09, 0.02)]);
    }
  }
  g.set("#2b2b2b", 0.3, 0.2); g.box(s - 0.06, 4.4, n - 0.06, s + 0.06, 4.55, n + 0.06); g.set("#777b80", 0.5, 0.5); g.tube([s, 4.55, n], [s, 4.75, n], 0.09, 10);
  // warning lights (警報灯)
  g.set("#151515", 0.3, 0.2); g.box(s - 0.55, 2.97, n - 0.035, s + 0.55, 3.05, n + 0.035);
  for (const k of [-1, 1]) {
    const cs = s + k * 0.42;
    g.set("#0d0d0d", 0.3); g.box(cs - 0.21, 2.79, n - 0.05, cs + 0.21, 3.21, n + 0.05);
    g.set("#4a0e0b", 0.8, 0.1); g.box(cs - 0.12, 2.88, n - 0.07, cs + 0.12, 3.12, n + 0.07);
    g.set("#0d0d0d", 0.3); for (const sd of [-1, 1]) g.box(cs - 0.15, 3.14, Math.min(n + sd * 0.07, n + sd * 0.32), cs + 0.15, 3.17, Math.max(n + sd * 0.07, n + sd * 0.32));
  }
  // direction indicator (方向指示器)
  g.set("#111", 0.3); g.box(s - 0.26, 2.42, n - 0.06, s + 0.26, 2.72, n + 0.06);
  g.set("#3a3216", 0.5); g.box(s - 0.22, 2.5, n - 0.065, s + 0.22, 2.64, n + 0.065);
  // gate machine (遮断機)
  g.set("#f2c200", 0.3, 0.1); g.box(s - 0.24, -0.5, n + away * 0.12 - 0.2, s + 0.24, 1.2, n + away * 0.12 + 0.2);
  g.set("#151515", 0.3); g.box(s - 0.25, 0.4, n + away * 0.12 - 0.21, s + 0.25, 0.6, n + away * 0.12 + 0.21);
  g.set("#2a2a2a", 0.4, 0.4); g.tube([s, 0.95, n + away * 0.3], [s, 0.95, n + away * 0.5], 0.06, 8);
}
function buildChunk(w: World, ci: number, g: Geo, lab: Geo): void {
  const x0 = ci * CH, x1 = x0 + CH, route = w.route;
  g.xf.M = ident();
  const rnd = rng(ci * 7919 + (route.kind === "main" ? 11 : 23));
  const inT = (s: number, pad: number): boolean => route.tunnels.some((t) => s > t[0] - pad && s < t[1] + pad);
  // roadbed band
  for (let xx = x0; xx < x1; xx += 10) {
    const b0 = bandAt(w, xx), b1 = bandAt(w, xx + 10);
    if (b0[1] - b0[0] > 60 || b1[1] - b1[0] > 60) continue;
    g.set("#8a8478", 0.05); g.quad([xx, -0.69, b0[0] - 4.5], [xx + 10, -0.69, b1[0] - 4.5], [xx + 10, -0.69, b1[1] + 4.5], [xx, -0.69, b0[1] + 4.5]);
  }
  // tracks
  route.edges.forEach((e, ei) => {
    const p = e.pts; if (p[p.length - 1][0] < x0 || p[0][0] > x1) return;
    const q0 = cut(p, Math.max(x0, p[0][0]), Math.min(x1, p[p.length - 1][0]));
    const q: Pt[] = [];
    for (let i = 0; i < q0.length - 1; i++) { const a = q0[i], b = q0[i + 1], nseg = Math.max(1, Math.ceil((b[0] - a[0]) / 10)); for (let k = 0; k < nseg; k++) q.push([a[0] + ((b[0] - a[0]) * k) / nseg, a[1] + ((b[1] - a[1]) * k) / nseg]); }
    if (q0.length) q.push(q0[q0.length - 1]);
    const ey = ei * 0.0015;
    for (let i = 0; i < q.length - 1; i++) {
      const xa = q[i][0], za = q[i][1], xb = q[i + 1][0], zb = q[i + 1][1]; if (xb - xa < 0.01) continue;
      const cb = (k: number): V3 => { const h = hsh(Math.floor(xa) + k, ei); const v = 0.45 + h * 0.12; return [v + 0.02, v, v - 0.03]; };
      g.qc([xa, -0.21 + ey, za - 1.75], [xb, -0.21 + ey, zb - 1.75], [xb, -0.21 + ey, zb + 1.75], [xa, -0.21 + ey, za + 1.75], cb(0), cb(1), cb(2), cb(3));
      g.qc([xa, -0.21 + ey, za + 1.75], [xb, -0.21 + ey, zb + 1.75], [xb, -0.66, zb + 2.9], [xa, -0.66, za + 2.9], cb(4), cb(5), cb(6), cb(7));
      g.qc([xa, -0.21 + ey, za - 1.75], [xb, -0.21 + ey, zb - 1.75], [xb, -0.66, zb - 2.9], [xa, -0.66, za - 2.9], cb(8), cb(9), cb(10), cb(11));
      for (const s of [-0.566, 0.566]) {
        g.set("#5e4c3e", 0.25, 0.3); lbox(g, xa, za, xb, zb, s - 0.065, s + 0.065, -0.15, -0.137); lbox(g, xa, za, xb, zb, s - 0.009, s + 0.009, -0.137, -0.045);
        g.set("#6e5a4a", 0.3, 0.3); lbox(g, xa, za, xb, zb, s - 0.032, s + 0.032, -0.045, -0.004);
        g.set("#d9dcdf", 1.0, 0.95); g.quad([xa, -0.003, za + s - 0.03], [xb, -0.003, zb + s - 0.03], [xb, -0.003, zb + s + 0.03], [xa, -0.003, za + s + 0.03]);
      }
      g.set("#6b5443", 0.6, 0.7); lbox(g, xa, za, xb, zb, -0.007, 0.007, 5.02, 5.034); lbox(g, xa, za, xb, zb, -0.008, 0.008, 5.94, 5.956);
      const t0 = Math.ceil(xa / 0.6) * 0.6;
      for (let x = t0; x < xb; x += 0.6) {
        const z = za + ((zb - za) * (x - xa)) / (xb - xa), j = (hsh(Math.round(x / 0.6), ei) - 0.5) * 0.06;
        g.set([0.62 + j, 0.61 + j, 0.58 + j], 0.15);
        g.quad([x - 0.11, -0.15, z - 1.0], [x + 0.11, -0.15, z - 1.0], [x + 0.11, -0.15, z + 1.0], [x - 0.11, -0.15, z + 1.0]);
        g.quad([x - 0.11, -0.15, z - 1.0], [x - 0.11, -0.15, z + 1.0], [x - 0.11, -0.25, z + 1.0], [x - 0.11, -0.25, z - 1.0]);
        g.quad([x + 0.11, -0.15, z - 1.0], [x + 0.11, -0.15, z + 1.0], [x + 0.11, -0.25, z + 1.0], [x + 0.11, -0.25, z - 1.0]);
      }
    }
  });
  // catenary portals
  for (let x = Math.ceil(x0 / 50) * 50; x < x1; x += 50) {
    if (inT(x, 2)) continue;
    const zs = edgeAtX(route, x); if (!zs.length) continue;
    const lo = Math.min(...zs) - 3.3, hi = Math.max(...zs) + 3.3; if (hi - lo > 60) continue;
    g.set("#9b9b95", 0.2, 0.1); for (const z of [lo, hi]) g.box(x - 0.45, -0.66, z - 0.45, x + 0.45, -0.3, z + 0.45);
    g.set("#7d8288", 0.4, 0.5); for (const z of [lo, hi]) { g.box(x - 0.13, -0.3, z - 0.13, x + 0.13, 7.5, z + 0.13); }
    g.box(x - 0.08, 7.0, lo, x + 0.08, 7.12, hi); g.box(x - 0.08, 7.45, lo, x + 0.08, 7.55, hi);
    for (let z = lo; z < hi; z += 0.9) g.tube([x, 7.06, z], [x, 7.5, z + 0.45], 0.015, 4, false);
    g.set("#8d9298", 0.5, 0.6); for (const z of zs) { g.tube([x, 7.0, z], [x, 5.956, z], 0.012, 4, false); g.set("#7a4b2e", 0.4, 0.1); g.tube([x, 6.9, z], [x, 6.6, z], 0.05, 6); g.set("#8d9298", 0.5, 0.6); }
  }
  // tunnel catenary hangers
  for (let x = Math.ceil(x0 / 50) * 50; x < x1; x += 50) { if (!inT(x, -1)) continue; for (const z of edgeAtX(route, x)) { g.set("#6f7378", 0.4, 0.4); g.box(x - 0.05, 5.9, z - 0.6, x + 0.05, 7.4, z - 0.5); g.box(x - 0.05, 5.95, z - 0.6, x + 0.05, 6.0, z + 0.1); } }
  // platforms
  for (const p of route.plats) {
    if (p.x1 < x0 || p.x0 > x1) continue;
    const a = Math.max(p.x0, x0), b = Math.min(p.x1, x1), xm = (p.x0 + p.x1) / 2;
    const trk0 = edgeAtX(route, xm).some((z) => Math.abs(z - (p.z0 - 1.6)) < 0.45 || Math.abs(z - (p.z0 - 1.8)) < 0.3);
    const trk1 = edgeAtX(route, xm).some((z) => Math.abs(z - (p.z1 + 1.6)) < 0.45 || Math.abs(z - (p.z1 + 1.8)) < 0.3);
    const zc = (p.z0 + p.z1) / 2, cl = p.x0 + 25, cr = p.x1 - 20;
    for (let sa = a; sa < b - 0.01; sa += 10) {
      const sb = Math.min(b, sa + 10);
      g.set("#a9a59c", 0.1); g.box(sa, -0.66, p.z0 + 0.15, sb, 1.05, p.z1 - 0.15);
      g.set("#b8b4aa", 0.12); g.box(sa, 1.05, p.z0, sb, 1.1, p.z1);
      for (const sd of [0, 1]) {
        const z = sd ? p.z1 : p.z0, inw = sd ? -1 : 1, has = sd ? trk1 : trk0;
        if (has) {
          g.set("#5f5c57", 0.1); g.box(sa, -0.66, z - 0.02, sb, 1.05, z + 0.02);
          g.set("#f2f2ee", 0.2); g.box(sa, 1.1, Math.min(z + inw * 0.02, z + inw * 0.1), sb, 1.104, Math.max(z + inw * 0.02, z + inw * 0.1));
          g.set("#e8c21c", 0.2); g.box(sa, 1.1, Math.min(z + inw * 0.8, z + inw * 1.1), sb, 1.106, Math.max(z + inw * 0.8, z + inw * 1.1));
        } else { g.set("#c8ccd0", 0.5, 0.6); g.box(sa, 1.1, z + inw * 0.1 - 0.02, sb, 2.2, z + inw * 0.1 + 0.02); }
      }
      if (p.canopy) {
        const ca = Math.max(sa, cl), cb2 = Math.min(sb, cr);
        if (cb2 > ca) {
          g.set("#5d6670", 0.3, 0.4); g.box(ca, 4.3, p.z0 - 0.3, cb2, 4.45, p.z1 + 0.3);
          g.set("#e8e8e4", 0.1, 0, 4); g.box(ca, 4.22, p.z0 - 0.2, cb2, 4.3, p.z1 + 0.2);
          g.set("#ffffff", 0.1, 0, 4, 0.9); g.box(ca, 4.18, zc - 0.08, cb2, 4.22, zc + 0.08);
        }
      }
    }
    if (p.canopy) for (let x = Math.ceil(Math.max(a, cl) / 10) * 10; x < Math.min(b, cr); x += 10) { g.set("#6f7780", 0.4, 0.5); g.box(x - 0.15, 1.1, zc - 0.15, x + 0.15, 4.25, zc + 0.15); }
    for (let x = Math.ceil(a / 40) * 40 + 15; x < b - 5; x += 40) {
      if (x < p.x0 + 8 || x > p.x1 - 8) continue;
      g.set("#3b3f44", 0.3, 0.3); g.box(x - 1.05, 1.1, zc - 0.05, x - 0.95, 3.3, zc + 0.05); g.box(x + 0.95, 1.1, zc - 0.05, x + 1.05, 3.3, zc + 0.05);
      g.box(x - 1.05, 2.48, zc - 0.04, x + 1.05, 3.3, zc + 0.04);
      const r = signRect(p.st);
      lab.set("#ffffff", 0.2, 0, 0, 0.35);
      lab.quad([x - 1.0, 3.25, zc + 0.045], [x + 1.0, 3.25, zc + 0.045], [x + 1.0, 2.52, zc + 0.045], [x - 1.0, 2.52, zc + 0.045], suv(r, false));
      lab.quad([x - 1.0, 3.25, zc - 0.045], [x + 1.0, 3.25, zc - 0.045], [x + 1.0, 2.52, zc - 0.045], [x - 1.0, 2.52, zc - 0.045], suv(r, true));
      g.set("#7c3b2e", 0.3); g.box(x + 6, 1.1, zc - 0.25, x + 8, 1.55, zc + 0.25);
      g.set(rnd() < 0.5 ? "#c6282b" : "#2b6cc6", 0.4, 0.2); if (p.z1 - p.z0 > 4.5) g.box(x + 12, 1.1, zc - 0.4, x + 13, 2.9, zc + 0.4);
    }
    const n = Math.floor((b - a) / 7);
    for (let i = 0; i < n; i++) { const x = a + rnd() * (b - a); if (x < p.x0 + 8 || x > p.x1 - 6) continue; person(g, x, p.z0 + 1.6 + rnd() * (p.z1 - p.z0 - 3.2), rnd); }
  }
  // buffers
  for (const bf of route.bufs) {
    if (bf.x < x0 || bf.x >= x1) continue;
    const x = bf.x;
    g.set("#c23b2e", 0.4, 0.2); g.box(x - 0.15, -0.15, bf.z - 1.2, x + 0.15, 1.3, bf.z + 1.2);
    g.set("#f2f2ee", 0.3); for (let k = -1; k <= 1; k++) g.box(x - 0.16, 0.7, bf.z + k * 0.75 - 0.15, x + 0.16, 1.0, bf.z + k * 0.75 + 0.15);
    g.set("#ff3020", 1, 0, 0, 1.6); g.box(x - 0.17 * bf.dir, 1.35, bf.z - 0.12, x, 1.6, bf.z + 0.12);
  }
  const term = (bx: number, dir: number, zw: number, st: number): void => {
    if (bx + 60 < x0 || bx - 60 > x1) return;
    const xa = dir < 0 ? bx - 30 : bx, xb = dir < 0 ? bx : bx + 30;
    g.set("#b5b1a8", 0.1); g.box(xa, -0.66, -zw, xb, 1.1, zw); g.set("#c2beb4", 0.1); g.box(xa, 1.1, -zw, xb, 1.12, zw);
    const ba = dir < 0 ? bx - 70 : bx + 30, bb = dir < 0 ? bx - 30 : bx + 70;
    g.set("#d8d4cb", 0.15); g.box(ba, -0.66, -zw - 8, bb, 14, zw + 8);
    g.set("#33414d", 0.8, 0.2); for (let y = 2; y < 13; y += 3.4) { const fx = dir < 0 ? bb + 0.03 : ba - 0.03; g.box(Math.min(fx, dir < 0 ? bb : ba), y, -zw - 6, Math.max(fx, dir < 0 ? bb : ba), y + 2.2, zw + 6); }
    g.set("#5d6670", 0.3, 0.4); g.box(xa, 6.5, -zw, xb, 6.8, zw);
    for (let z = -zw + 2; z < zw; z += 6) { g.set("#6f7780", 0.4, 0.5); g.box((xa + xb) / 2 - 0.2, 1.1, z - 0.2, (xa + xb) / 2 + 0.2, 6.5, z + 0.2); }
    const fx = dir < 0 ? bb + 0.06 : ba - 0.06, r = signRect(st);
    lab.set("#ffffff", 0.2, 0, 0, 0.4);
    if (dir < 0) lab.quad([fx, 13.2, -14], [fx, 13.2, 14], [fx, 6.2, 14], [fx, 6.2, -14], suv(r, true));
    else lab.quad([fx, 13.2, 14], [fx, 13.2, -14], [fx, 6.2, -14], [fx, 6.2, 14], suv(r, true));
  };
  term(-5, -1, 27, 0);
  if (route.kind === "main") term(20503, 1, 10, 9); else term(15003, 1, 8, 11);
  for (const s of w.sigs) {
    if (s.x < x0 || s.x >= x1) continue;
    const x = s.x, z = s.z;
    g.set("#8a8f95", 0.4, 0.5); g.box(x - 0.08, -0.66, z - 0.08, x + 0.08, 4.4, z + 0.08);
    g.set("#1b1c1e", 0.3, 0.2); g.box(x - 0.2, 3.0, z - 0.28, x - 0.08, 4.6, z + 0.28);
    g.set("#0e0e0f", 0.3, 0.1); g.box(x - 0.32, 3.1, z - 0.42, x - 0.2, 4.5, z + 0.42);
    for (let k = 0; k < 3; k++) { g.set("#262626", 0.6, 0.1); g.box(x - 0.34, 3.32 + k * 0.45 - 0.12, z - 0.12, x - 0.32, 3.32 + k * 0.45 + 0.12, z + 0.12); g.set("#111", 0.3); g.box(x - 0.5, 3.32 + k * 0.45 + 0.13, z - 0.15, x - 0.32, 3.32 + k * 0.45 + 0.16, z + 0.15); }
    g.set("#f2f2ee", 0.2); g.box(x - 0.05, 2.2, z - 0.25, x + 0.05, 2.6, z + 0.25);
  }
  // curve speed limit signs (速度制限標識)
  for (const c of route.curves) {
    const sx = c[0] - 60; if (sx < x0 || sx >= x1) continue;
    const zs = edgeAtX(route, sx); if (!zs.length) continue;
    const z = Math.min(...zs) - 2.4, v = curveLim(c[2]);
    g.set("#8a8f95", 0.4, 0.5); g.box(sx - 0.04, -0.66, z - 0.04, sx + 0.04, 2.6, z + 0.04);
    g.set("#222", 0.3); g.box(sx + 0.01, 2.0, z - 0.37, sx + 0.04, 2.76, z + 0.37);
    lab.set("#ffffff", 0.2, 0, 0, 0.25); lab.quad([sx, 2.73, z - 0.34], [sx, 2.73, z + 0.34], [sx, 2.03, z + 0.34], [sx, 2.03, z - 0.34], suv(limRect(v), false));
  }
  // tunnels
  for (const t of route.tunnels) {
    const a = Math.max(t[0], x0), b = Math.min(t[1], x1); const hw = t[2];
    const ring: number[][] = [[-hw, -0.66]]; for (let k = 0; k <= 12; k++) { const th = Math.PI - (k * Math.PI) / 12; ring.push([hw * Math.cos(th), 4.2 + 3.6 * Math.sin(th)]); } ring.push([hw, -0.66]);
    const mp = [[-hw - 55, -0.7], [-hw - 20, 16], [hw + 20, 16], [hw + 55, -0.7]];
    for (let s = a; s < b - 0.01; s += 10) {
      const s2 = Math.min(b, s + 10);
      for (let i = 0; i < ring.length - 1; i++) { const p = ring[i], q = ring[i + 1]; g.set(i === 0 || i === ring.length - 2 ? "#6b6862" : "#7a7770", 0.1); g.quad([s, p[1], p[0]], [s2, p[1], p[0]], [s2, q[1], q[0]], [s, q[1], q[0]]); }
      for (let i = 0; i < 3; i++) { const p = mp[i], q = mp[i + 1]; g.set(i === 1 ? "#4c6a33" : "#587238", 0.05); g.quad([s, p[1], p[0]], [s2, p[1], p[0]], [s2, q[1], q[0]], [s, q[1], q[0]]); }
      g.set("#55534e", 0.05); g.quad([s, -0.675, -hw], [s2, -0.675, -hw], [s2, -0.675, hw], [s, -0.675, hw]);
      g.set("#85827a", 0.1); g.box(s, -0.66, -hw, s2, 0.25, -hw + 0.9); g.box(s, -0.66, hw - 0.9, s2, 0.25, hw);
    }
    for (let s = Math.ceil(a / 25) * 25; s < b; s += 25) for (const sd of [-1, 1]) { g.set("#fff2c8", 0.2, 0, 0, 2.4); g.box(s - 0.5, 4.0, sd * (hw - 0.04) - 0.06, s + 0.5, 4.14, sd * (hw - 0.04) + 0.06); }
    for (const ps of [t[0], t[1]]) {
      if (ps < x0 || ps >= x1) continue;
      const dir = ps === t[0] ? -1 : 1, so = ps + dir * 1.4, sa = Math.min(ps, so), sb = Math.max(ps, so);
      g.set("#b0aca2", 0.15);
      for (let i = 1; i < ring.length - 2; i++) { const p = ring[i], q = ring[i + 1]; g.quad([so, p[1], p[0]], [so, q[1], q[0]], [so, 10.6, q[0]], [so, 10.6, p[0]]); g.quad([ps, p[1], p[0]], [so, p[1], p[0]], [so, q[1], q[0]], [ps, q[1], q[0]]); }
      g.box(sa, -0.66, -hw - 3, sb, 10.6, -hw); g.box(sa, -0.66, hw, sb, 10.6, hw + 3);
      g.set("#98948a", 0.15); g.box(sa - 0.3, 10.6, -hw - 3.6, sb + 0.3, 11.4, hw + 3.6);
      g.set("#4c6a33", 0.05);
      g.quad([ps, -0.7, -hw - 55], [ps, -0.7, -hw - 3], [ps, 16, -hw - 3], [ps, 16, -hw - 20]);
      g.quad([ps, -0.7, hw + 55], [ps, -0.7, hw + 3], [ps, 16, hw + 3], [ps, 16, hw + 20]);
      g.quad([ps, 11.4, -hw - 3], [ps, 11.4, hw + 3], [ps, 16, hw + 3], [ps, 16, -hw - 3]);
    }
  }
  // level crossings (踏切)
  for (const c of route.xings) {
    if (c < x0 || c >= x1) continue;
    const zs = xingZs(route, c); const lo = Math.min(...zs), hi = Math.max(...zs);
    const pr = [[lo - 45, -0.66], [lo - 9, -0.66], [lo - 3.2, -0.035], [hi + 3.2, -0.035], [hi + 9, -0.66], [hi + 45, -0.66]];
    for (let i = 0; i < pr.length - 1; i++) { const p = pr[i], q = pr[i + 1]; g.set("#3b3d40", 0.15); g.quad([c - 3, p[1], p[0]], [c + 3, p[1], p[0]], [c + 3, q[1], q[0]], [c - 3, q[1], q[0]]); }
    for (const z of zs) { g.set("#2a2b2d", 0.25); g.box(c - 3, -0.04, z - 0.5, c + 3, -0.012, z + 0.5); g.box(c - 3, -0.04, z + 0.64, c + 3, -0.012, z + 1.5); g.box(c - 3, -0.04, z - 1.5, c + 3, -0.012, z - 0.64); }
    g.set("#ecebe6", 0.2);
    for (const sd of [-1, 1]) { const za = sd < 0 ? lo - 40 : hi + 9, zb = sd < 0 ? lo - 9 : hi + 40; g.box(c - 2.9, -0.66, za, c - 2.78, -0.645, zb); g.box(c + 2.78, -0.66, za, c + 2.9, -0.645, zb); g.box(c - 0.06, -0.66, za, c + 0.06, -0.645, zb); }
    g.box(c, -0.66, lo - 12.3, c + 2.8, -0.645, lo - 11.9); g.box(c - 2.8, -0.66, hi + 11.9, c, -0.645, hi + 12.3);
    g.set("#d5d8dc", 0.5, 0.5);
    for (const sd of [-1, 1]) for (const n of [lo - 3.4, hi + 3.4]) {
      const a0 = c + sd * 3.2, a1 = c + sd * 9; g.box(Math.min(a0, a1), 0.45, n - 0.025, Math.max(a0, a1), 0.5, n + 0.025); g.box(Math.min(a0, a1), 0.1, n - 0.02, Math.max(a0, a1), 0.14, n + 0.02);
      for (let k = 0; k <= 4; k++) { const sx = a0 + (a1 - a0) * k / 4; g.box(sx - 0.03, -0.66, n - 0.03, sx + 0.03, 0.5, n + 0.03); }
    }
    for (const u of xingUnits(route, c)) xUnitStatic(g, u);
  }
  // scenery (rigid placement)
  const rural = route.kind === "main" ? x0 > 12500 : x0 > 9800;
  const WC = ["#e9e3d5", "#d9d2c4", "#c8c1b3", "#efebe2", "#c3cad0", "#e4d8c6"], RC = ["#4b4f58", "#6b3a2c", "#3e5566", "#5a5f63", "#2f3b45"];
  const blocked = (x: number, z: number): boolean => inT(x, 70) && Math.abs(z) < 80 || route.xings.some((c) => Math.abs(c - x) < 14);
  const nb = rural ? 7 : 22;
  for (let i = 0; i < nb; i++) {
    const x = x0 + rnd() * CH, side = rnd() < 0.5 ? -1 : 1, bd = bandAt(w, x);
    if (bd[1] - bd[0] > 70 && rnd() < 0.7) continue;
    const z = side < 0 ? bd[0] - 14 - rnd() * 110 : bd[1] + 14 + rnd() * 110;
    const ap = !rural && rnd() < 0.25, w1 = 18 + rnd() * 18, fl = 3 + Math.floor(rnd() * (x0 < 3000 ? 9 : 4)), hw2 = 7 + rnd() * 4, hd = 6 + rnd() * 3, hh = rnd() < 0.7 ? 5.6 : 3.4, wc = WC[Math.floor(rnd() * WC.length)], rc = RC[Math.floor(rnd() * RC.length)];
    if (blocked(x, z)) continue;
    rigid(x, z); if (ap) apartment(g, x, z + side * 8, w1, 10, fl, -side); else house(g, x, z, hw2, hd, hh, wc, rc); unrigid();
  }
  const nt = rural ? 30 : 10;
  for (let i = 0; i < nt; i++) {
    const x = x0 + rnd() * CH, side = rnd() < 0.5 ? -1 : 1, bd = bandAt(w, x);
    const z = side < 0 ? bd[0] - 8 - rnd() * 90 : bd[1] + 8 + rnd() * 90;
    const h = 1.8 + rnd() * 2.5, r = 1.3 + rnd() * 1.8;
    if (blocked(x, z)) { rnd(); rnd(); rnd(); continue; }
    rigid(x, z); tree(g, x, z, h, r, rnd); unrigid();
  }
  const hillAt = (x: number, z: number, r: number, h: number, c: V3): void => { const wp = W(x, z); if (projS(wp[0], wp[1])[1] < r + 40) return; rigid(x, z); hill(g, x, z, r, h, c); unrigid(); };
  if (rural) {
    for (let i = 0; i < 3; i++) { const side = rnd() < 0.5 ? -1 : 1; const x = x0 + rnd() * CH, z = side * (260 + rnd() * 260), r = 90 + rnd() * 120, h = 40 + rnd() * 80; hillAt(x, z, r, h, [0.2 + rnd() * 0.06, 0.32 + rnd() * 0.08, 0.18]); }
    for (let i = 0; i < 6; i++) { const x = x0 + rnd() * (CH - 30), side = rnd() < 0.5 ? -1 : 1, bd = bandAt(w, x); const z = side < 0 ? bd[0] - 12 - rnd() * 60 : bd[1] + 12 + rnd() * 60; const col = rnd() < 0.5 ? "#7fa34a" : "#a9b84e";
      if (blocked(x, z)) continue; rigid(x, z); g.set(col, 0.05); g.quad([x, -0.66, z], [x + 30, -0.66, z], [x + 30, -0.66, z + side * 22], [x, -0.66, z + side * 22]); unrigid(); }
  } else if (ci % 3 === 0) {
    const side = rnd() < 0.5 ? -1 : 1; hillAt(x0 + rnd() * CH, side * (500 + rnd() * 200), 160, 60 + rnd() * 50, [0.24, 0.34, 0.22]);
  }
}
