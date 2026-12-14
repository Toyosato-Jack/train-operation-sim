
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

function buildChunk(w: World, ci: number, g: Geo, lab: Geo): void {
  const x0 = ci * CH, x1 = x0 + CH, route = w.route;
  g.xf.M = mT(-x0, 0, 0);
  const rnd = rng(ci * 7919 + (route.kind === "main" ? 11 : 23));
  // ground
  const gc = (x: number, z: number): V3 => { const h = hsh(Math.floor(x / 25) + 5000, Math.floor(z / 25) + 5000); const rural = x > 11000; return rural ? [0.36 + h * 0.08, 0.5 + h * 0.1, 0.24 + h * 0.05] : [0.42 + h * 0.06, 0.5 + h * 0.06, 0.3 + h * 0.04]; };
  for (let zz = -700; zz < 700; zz += 100) for (let xx = x0; xx < x1; xx += 125) g.qc([xx, -0.7, zz], [xx + 125, -0.7, zz], [xx + 125, -0.7, zz + 100], [xx, -0.7, zz + 100], gc(xx, zz), gc(xx + 125, zz), gc(xx + 125, zz + 100), gc(xx, zz + 100));
  // roadbed band
  for (let xx = x0; xx < x1; xx += 25) {
    const b0 = bandAt(w, xx), b1 = bandAt(w, xx + 25);
    if (b0[1] - b0[0] > 60 || b1[1] - b1[0] > 60) continue;
    g.set("#8a8478", 0.05); g.quad([xx, -0.69, b0[0] - 4.5], [xx + 25, -0.69, b1[0] - 4.5], [xx + 25, -0.69, b1[1] + 4.5], [xx, -0.69, b0[1] + 4.5]);
  }
  // tracks
  route.edges.forEach((e, ei) => {
    const p = e.pts; if (p[p.length - 1][0] < x0 || p[0][0] > x1) return;
    const q = cut(p, Math.max(x0, p[0][0]), Math.min(x1, p[p.length - 1][0]));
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
    const zs = edgeAtX(route, x); if (!zs.length) continue;
    const lo = Math.min(...zs) - 3.3, hi = Math.max(...zs) + 3.3; if (hi - lo > 60) continue;
    g.set("#9b9b95", 0.2, 0.1); for (const z of [lo, hi]) g.box(x - 0.45, -0.66, z - 0.45, x + 0.45, -0.3, z + 0.45);
    g.set("#7d8288", 0.4, 0.5); for (const z of [lo, hi]) { g.box(x - 0.13, -0.3, z - 0.13, x + 0.13, 7.5, z + 0.13); }
    g.box(x - 0.08, 7.0, lo, x + 0.08, 7.12, hi); g.box(x - 0.08, 7.45, lo, x + 0.08, 7.55, hi);
    for (let z = lo; z < hi; z += 0.9) g.tube([x, 7.06, z], [x, 7.5, z + 0.45], 0.015, 4, false);
    g.set("#8d9298", 0.5, 0.6); for (const z of zs) { g.tube([x, 7.0, z], [x, 5.956, z], 0.012, 4, false); g.set("#7a4b2e", 0.4, 0.1); g.tube([x, 6.9, z], [x, 6.6, z], 0.05, 6); g.set("#8d9298", 0.5, 0.6); }
  }
  // platforms
  for (const p of route.plats) {
    if (p.x1 < x0 || p.x0 > x1) continue;
    const a = Math.max(p.x0, x0), b = Math.min(p.x1, x1), xm = (p.x0 + p.x1) / 2;
    const trk0 = edgeAtX(route, xm).some((z) => Math.abs(z - (p.z0 - 1.6)) < 0.45 || Math.abs(z - (p.z0 - 1.8)) < 0.3);
    const trk1 = edgeAtX(route, xm).some((z) => Math.abs(z - (p.z1 + 1.6)) < 0.45 || Math.abs(z - (p.z1 + 1.8)) < 0.3);
    g.set("#a9a59c", 0.1); g.box(a, -0.66, p.z0 + 0.15, b, 1.05, p.z1 - 0.15);
    g.set("#b8b4aa", 0.12); g.box(a, 1.05, p.z0, b, 1.1, p.z1);
    for (const sd of [0, 1]) {
      const z = sd ? p.z1 : p.z0, inw = sd ? -1 : 1, has = sd ? trk1 : trk0;
      if (has) {
        g.set("#5f5c57", 0.1); g.box(a, -0.66, z - 0.02, b, 1.05, z + 0.02);
        g.set("#f2f2ee", 0.2); g.box(a, 1.1, z + inw * 0.02 - 0.08 * (sd ? 0 : -1), b, 1.104, z + inw * 0.1);
        g.set("#e8c21c", 0.2); g.box(a, 1.1, z + inw * 0.8, b, 1.106, z + inw * 1.1);
      } else {
        g.set("#c8ccd0", 0.5, 0.6); g.box(a, 1.1, z + inw * 0.1 - 0.02, b, 2.2, z + inw * 0.1 + 0.02);
      }
    }
    const zc = (p.z0 + p.z1) / 2, cl = p.x0 + 25, cr = p.x1 - 20;
    if (p.canopy) {
      const ca = Math.max(a, cl), cb2 = Math.min(b, cr);
      if (cb2 > ca) {
        g.set("#5d6670", 0.3, 0.4); g.box(ca, 4.3, p.z0 - 0.3, cb2, 4.45, p.z1 + 0.3);
        g.set("#e8e8e4", 0.1, 0, 4); g.box(ca, 4.22, p.z0 - 0.2, cb2, 4.3, p.z1 + 0.2);
        g.set("#ffffff", 0.1, 0, 4, 0.9); g.box(ca, 4.18, zc - 0.08, cb2, 4.22, zc + 0.08);
        for (let x = Math.ceil(ca / 10) * 10; x < cb2; x += 10) { g.set("#6f7780", 0.4, 0.5); g.box(x - 0.15, 1.1, zc - 0.15, x + 0.15, 4.25, zc + 0.15); }
      }
    }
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
  // terminal buildings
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
  // signals (player direction)
  for (const s of w.sigs) {
    if (s.x < x0 || s.x >= x1) continue;
    const x = s.x, z = s.z;
    g.set("#8a8f95", 0.4, 0.5); g.box(x - 0.08, -0.66, z - 0.08, x + 0.08, 4.4, z + 0.08);
    g.set("#1b1c1e", 0.3, 0.2); g.box(x - 0.2, 3.0, z - 0.28, x - 0.08, 4.6, z + 0.28);
    g.set("#0e0e0f", 0.3, 0.1); g.box(x - 0.32, 3.1, z - 0.42, x - 0.2, 4.5, z + 0.42);
    for (let k = 0; k < 3; k++) { g.set("#262626", 0.6, 0.1); g.box(x - 0.34, 3.32 + k * 0.45 - 0.12, z - 0.12, x - 0.32, 3.32 + k * 0.45 + 0.12, z + 0.12); g.set("#111", 0.3); g.box(x - 0.5, 3.32 + k * 0.45 + 0.13, z - 0.15, x - 0.32, 3.32 + k * 0.45 + 0.16, z + 0.15); }
    g.set("#f2f2ee", 0.2); g.box(x - 0.05, 2.2, z - 0.25, x + 0.05, 2.6, z + 0.25);
  }
  // scenery
  const rural = route.kind === "main" ? x0 > 12500 : x0 > 9800;
  const WC = ["#e9e3d5", "#d9d2c4", "#c8c1b3", "#efebe2", "#c3cad0", "#e4d8c6"], RC = ["#4b4f58", "#6b3a2c", "#3e5566", "#5a5f63", "#2f3b45"];
  const nb = rural ? 7 : 22;
  for (let i = 0; i < nb; i++) {
    const x = x0 + rnd() * CH, side = rnd() < 0.5 ? -1 : 1, bd = bandAt(w, x);
    if (bd[1] - bd[0] > 70 && rnd() < 0.7) continue;
    const z = side < 0 ? bd[0] - 14 - rnd() * 110 : bd[1] + 14 + rnd() * 110;
    if (!rural && rnd() < 0.25) apartment(g, x, z + side * 8, 18 + rnd() * 18, 10, 3 + Math.floor(rnd() * (x0 < 3000 ? 9 : 4)), -side);
    else house(g, x, z, 7 + rnd() * 4, 6 + rnd() * 3, rnd() < 0.7 ? 5.6 : 3.4, WC[Math.floor(rnd() * WC.length)], RC[Math.floor(rnd() * RC.length)]);
  }
  const nt = rural ? 30 : 10;
  for (let i = 0; i < nt; i++) {
    const x = x0 + rnd() * CH, side = rnd() < 0.5 ? -1 : 1, bd = bandAt(w, x);
    const z = side < 0 ? bd[0] - 8 - rnd() * 90 : bd[1] + 8 + rnd() * 90;
    tree(g, x, z, 1.8 + rnd() * 2.5, 1.3 + rnd() * 1.8, rnd);
  }
  if (rural) {
    for (let i = 0; i < 3; i++) { const side = rnd() < 0.5 ? -1 : 1; hill(g, x0 + rnd() * CH, side * (260 + rnd() * 260), 90 + rnd() * 120, 40 + rnd() * 80, [0.2 + rnd() * 0.06, 0.32 + rnd() * 0.08, 0.18]); }
    for (let i = 0; i < 6; i++) { const x = x0 + rnd() * (CH - 30), side = rnd() < 0.5 ? -1 : 1, bd = bandAt(w, x); const z = side < 0 ? bd[0] - 12 - rnd() * 60 : bd[1] + 12 + rnd() * 60;
      g.set(rnd() < 0.5 ? "#7fa34a" : "#a9b84e", 0.05); g.quad([x, -0.66, z], [x + 30, -0.66, z], [x + 30, -0.66, z + side * 22], [x, -0.66, z + side * 22]); }
  } else if (ci % 3 === 0) {
    const side = rnd() < 0.5 ? -1 : 1; hill(g, x0 + rnd() * CH, side * (500 + rnd() * 200), 160, 60 + rnd() * 50, [0.24, 0.34, 0.22]);
  }
  g.xf.M = ident();
}
