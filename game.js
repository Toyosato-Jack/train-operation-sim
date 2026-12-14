"use strict";
const PRESETS = [
    { name: "ウグイス", line: "ウグイス色の帯（山手線風）", say: "山手線　渋谷・新宿方面", a: "#7fc342", b: "#7fc342", type: "山手線", typeColor: "#a6e36a", dest: "渋谷・新宿方面" },
    { name: "オレンジ", line: "オレンジバーミリオンの帯（中央線快速風）", say: "快速　東京行き", a: "#f15a22", b: "#f15a22", type: "快速", typeColor: "#ff7a22", dest: "東京" },
    { name: "スカイブルー", line: "スカイブルーの帯（京浜東北線風）", say: "各駅停車　大宮行き", a: "#00b2e5", b: "#00b2e5", type: "各駅停車", typeColor: "#47cdfa", dest: "大宮" },
    { name: "カナリア", line: "カナリアイエローの帯（中央・総武線各駅停車風）", say: "各駅停車　千葉行き", a: "#ffd400", b: "#ffd400", type: "各駅停車", typeColor: "#ffe14a", dest: "千葉" },
    { name: "湘南色", line: "オレンジと緑の2色帯（東海道線風の湘南色）", say: "普通　熱海行き", a: "#f68b1e", b: "#1b9e48", type: "普通", typeColor: "#f2f2f2", dest: "熱海" },
];
const FL = 15;
const FOV = 0.7;
function ident() { const m = new Float32Array(16); m[0] = 1; m[5] = 1; m[10] = 1; m[15] = 1; return m; }
function mmul(a, b) {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++)
        for (let r = 0; r < 4; r++) {
            let s = 0;
            for (let k = 0; k < 4; k++)
                s += a[k * 4 + r] * b[c * 4 + k];
            o[c * 4 + r] = s;
        }
    return o;
}
function mT(x, y, z) { const m = ident(); m[12] = x; m[13] = y; m[14] = z; return m; }
function mRX(a) { const m = ident(), c = Math.cos(a), s = Math.sin(a); m[5] = c; m[6] = s; m[9] = -s; m[10] = c; return m; }
function mRY(a) { const m = ident(), c = Math.cos(a), s = Math.sin(a); m[0] = c; m[2] = -s; m[8] = s; m[10] = c; return m; }
function mRZ(a) { const m = ident(), c = Math.cos(a), s = Math.sin(a); m[0] = c; m[1] = s; m[4] = -s; m[5] = c; return m; }
function mPersp(fov, asp, n, f) {
    const t = 1 / Math.tan(fov / 2), m = new Float32Array(16);
    m[0] = t / asp;
    m[5] = t;
    m[10] = (f + n) / (n - f);
    m[11] = -1;
    m[14] = (2 * f * n) / (n - f);
    return m;
}
function mOrtho(l, r, b, t, n, f) {
    const m = ident();
    m[0] = 2 / (r - l);
    m[5] = 2 / (t - b);
    m[10] = -2 / (f - n);
    m[12] = -(r + l) / (r - l);
    m[13] = -(t + b) / (t - b);
    m[14] = -(f + n) / (f - n);
    return m;
}
function mLook(e, c, up) {
    const z = norm3(sub3(e, c));
    const x = norm3(cross3(up, z));
    const y = cross3(z, x);
    const m = ident();
    m[0] = x[0];
    m[4] = x[1];
    m[8] = x[2];
    m[1] = y[0];
    m[5] = y[1];
    m[9] = y[2];
    m[2] = z[0];
    m[6] = z[1];
    m[10] = z[2];
    m[12] = -(x[0] * e[0] + x[1] * e[1] + x[2] * e[2]);
    m[13] = -(y[0] * e[0] + y[1] * e[1] + y[2] * e[2]);
    m[14] = -(z[0] * e[0] + z[1] * e[1] + z[2] * e[2]);
    return m;
}
function hex(h) { const n = parseInt(h.slice(1), 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; }
function sub3(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
function add3(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
function sc3(a, s) { return [a[0] * s, a[1] * s, a[2] * s]; }
function cross3(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
function norm3(a) { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
function hsh(a, b) { let h = (a * 374761393 + b * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967295; }
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
class Geo {
    constructor(xf) {
        this.d = [];
        this.c = [1, 1, 1];
        this.m = [0.2, 0, 0, 0];
        this.xf = xf;
    }
    set(col, spec = 0.25, metal = 0, id = 0, emis = 0) { this.c = typeof col === "string" ? hex(col) : col; this.m = [spec, metal, id, emis]; return this; }
    v(p, n, u = 0, w = 0) {
        const M = this.xf.M, x = p[0], y = p[1], z = p[2];
        let nx = M[0] * n[0] + M[4] * n[1] + M[8] * n[2], ny = M[1] * n[0] + M[5] * n[1] + M[9] * n[2], nz = M[2] * n[0] + M[6] * n[1] + M[10] * n[2];
        const l = Math.hypot(nx, ny, nz);
        if (l < 1e-12) {
            nx = 0;
            ny = 1;
            nz = 0;
        }
        else {
            nx /= l;
            ny /= l;
            nz /= l;
        }
        let px = M[0] * x + M[4] * y + M[8] * z + M[12], py = M[1] * x + M[5] * y + M[9] * z + M[13], pz = M[2] * x + M[6] * y + M[10] * z + M[14], dk = 0;
        if (BEND.on) {
            let wx, wz, c, s;
            if (BEND.rig) {
                const dx = px - BEND.rs, dz = pz - BEND.rn;
                c = BEND.rc;
                s = BEND.rsn;
                wx = BEND.ax + dx * c - dz * s;
                wz = BEND.az + dx * s + dz * c;
            }
            else {
                const a = alAt(px);
                c = Math.cos(a[2]);
                s = Math.sin(a[2]);
                wx = a[0] - pz * s;
                wz = a[1] + pz * c;
                if (darkAt(px, pz, py))
                    dk = 10;
            }
            const tnx = nx * c - nz * s, tnz = nx * s + nz * c;
            nx = tnx;
            nz = tnz;
            px = wx - BEND.ox;
            pz = wz - BEND.oz;
        }
        this.d.push(px, py, pz, nx, ny, nz, this.c[0], this.c[1], this.c[2], this.m[0], this.m[1], this.m[2] + dk, this.m[3], u, w);
    }
    tri(a, b, c) { const n = cross3(sub3(b, a), sub3(c, a)); this.v(a, n); this.v(b, n); this.v(c, n); }
    quad(a, b, c, d, uv) {
        const n = cross3(sub3(c, a), sub3(d, b));
        const t = uv ?? [0, 0, 0, 0, 0, 0, 0, 0];
        this.v(a, n, t[0], t[1]);
        this.v(b, n, t[2], t[3]);
        this.v(c, n, t[4], t[5]);
        this.v(a, n, t[0], t[1]);
        this.v(c, n, t[4], t[5]);
        this.v(d, n, t[6], t[7]);
    }
    qc(a, b, c, d, ca, cb, cc, cd) {
        const n = cross3(sub3(c, a), sub3(d, b));
        const keep = this.c;
        this.c = ca;
        this.v(a, n);
        this.c = cb;
        this.v(b, n);
        this.c = cc;
        this.v(c, n);
        this.c = ca;
        this.v(a, n);
        this.c = cc;
        this.v(c, n);
        this.c = cd;
        this.v(d, n);
        this.c = keep;
    }
    hexa(p) {
        const f = [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]];
        for (const q of f)
            this.quad(p[q[0]], p[q[1]], p[q[2]], p[q[3]]);
    }
    box(x0, y0, z0, x1, y1, z1) {
        this.hexa([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]]);
    }
    tube(a, b, r, seg = 10, caps = true, rb = -1) {
        const r2 = rb < 0 ? r : rb;
        const d = norm3(sub3(b, a));
        const ref = Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
        const u = norm3(cross3(d, ref)), w = cross3(d, u), nd = sc3(d, -1);
        for (let i = 0; i < seg; i++) {
            const t0 = (i / seg) * Math.PI * 2, t1 = ((i + 1) / seg) * Math.PI * 2;
            const n0 = add3(sc3(u, Math.cos(t0)), sc3(w, Math.sin(t0))), n1 = add3(sc3(u, Math.cos(t1)), sc3(w, Math.sin(t1)));
            const p0 = add3(a, sc3(n0, r)), p1 = add3(a, sc3(n1, r)), q0 = add3(b, sc3(n0, r2)), q1 = add3(b, sc3(n1, r2));
            this.v(p0, n0);
            this.v(p1, n1);
            this.v(q1, n1);
            this.v(p0, n0);
            this.v(q1, n1);
            this.v(q0, n0);
            if (caps) {
                this.v(a, nd);
                this.v(p0, nd);
                this.v(p1, nd);
                this.v(b, d);
                this.v(q0, d);
                this.v(q1, d);
            }
        }
    }
    lathe(pr, seg) {
        for (let i = 0; i < pr.length - 1; i++) {
            const r0 = pr[i][0], y0 = pr[i][1], r1 = pr[i + 1][0], y1 = pr[i + 1][1];
            let nr = y1 - y0, ny = -(r1 - r0);
            const l = Math.hypot(nr, ny) || 1;
            nr /= l;
            ny /= l;
            for (let j = 0; j < seg; j++) {
                const a0 = (j / seg) * Math.PI * 2, a1 = ((j + 1) / seg) * Math.PI * 2;
                const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
                const A = [r0 * c0, y0, r0 * s0], B = [r0 * c1, y0, r0 * s1], C = [r1 * c1, y1, r1 * s1], D = [r1 * c0, y1, r1 * s0];
                const nA = [nr * c0, ny, nr * s0], nB = [nr * c1, ny, nr * s1];
                this.v(A, nA);
                this.v(B, nB);
                this.v(C, nB);
                this.v(A, nA);
                this.v(C, nB);
                this.v(D, nA);
            }
        }
    }
    stripX(pts, x0, x1, s) {
        const n = pts.length;
        if (n < 2)
            return;
        const sn = [];
        for (let i = 0; i < n - 1; i++) {
            const dy = pts[i + 1][0] - pts[i][0], dz = pts[i + 1][1] - pts[i][1];
            const l = Math.hypot(dy, dz) || 1;
            sn.push([-dz / l, dy / l]);
        }
        const C = 0.85;
        for (let i = 0; i < n - 1; i++) {
            const cur = sn[i];
            let na = cur, nb = cur;
            if (i > 0) {
                const p = sn[i - 1];
                if (p[0] * cur[0] + p[1] * cur[1] > C)
                    na = [p[0] + cur[0], p[1] + cur[1]];
            }
            if (i < n - 2) {
                const q = sn[i + 1];
                if (q[0] * cur[0] + q[1] * cur[1] > C)
                    nb = [q[0] + cur[0], q[1] + cur[1]];
            }
            const ya = pts[i][0], za = pts[i][1] * s, yb = pts[i + 1][0], zb = pts[i + 1][1] * s;
            const NA = [0, na[0], na[1] * s], NB = [0, nb[0], nb[1] * s];
            this.v([x0, ya, za], NA);
            this.v([x1, ya, za], NA);
            this.v([x1, yb, zb], NB);
            this.v([x0, ya, za], NA);
            this.v([x1, yb, zb], NB);
            this.v([x0, yb, zb], NB);
        }
    }
    fanYZ(pts, x) {
        let cy = 0, cz = 0;
        for (const p of pts) {
            cy += p[0];
            cz += p[1];
        }
        cy /= pts.length;
        cz /= pts.length;
        for (let i = 0; i < pts.length; i++) {
            const a = pts[i], b = pts[(i + 1) % pts.length];
            this.tri([x, cy, cz], [x, a[0], a[1]], [x, b[0], b[1]]);
        }
    }
}
// ---- car body dimensions (m, rail top = 0) ----
const HALF = 9.75, FLOOR = 1.13, DOOR_TOP = 2.98, WIN_B = 2.05, WIN_T = 2.92, GUT = 3.14, ROOF_TOP = 3.65;
const DOORS = [-7.23, -2.41, 2.41, 7.23];
const SIDE = [[1.0, 1.38], [1.13, 1.4], [1.95, 1.475], [3.06, 1.475], [3.14, 1.462], [3.22, 1.43], [3.34, 1.33], [3.46, 1.16], [3.55, 0.92], [3.61, 0.62], [3.64, 0.3], [3.65, 0]];
const CLOSED = SIDE.concat(SIDE.slice(0, -1).reverse().map((p) => [p[0], -p[1]]));
const INNER = [[1.13, 1.33], [3.06, 1.405], [3.36, 1.12], [3.36, -1.12], [3.06, -1.405], [1.13, -1.33]];
const NOSE = [[1.0, 0.24], [1.95, 0.22], [3.2, 0.1], [3.65, 0.0]];
const C_SUS = "#bfc4ca", C_SUSD = "#b3b8be", C_ROOF = "#8f9499", C_RUB = "#1b1c1e", C_GLASS = "#1f2b2c", C_INW = "#e8e5dc", C_UNDER = "#3c3f43", C_BOGIE = "#2b2d30", C_FRP = "#d5d8dc";
const AW = 1024, AH = 1024;
const R_FRONT = [0, 0, 1024, 268], R_SIDE = [0, 300, 480, 200], R_RUN = [0, 540, 300, 105];
const R_NUM = [[500, 300, 524, 64], [500, 380, 524, 64], [500, 460, 524, 64]];
const NUMS = ["クハ5001", "モハ5101", "クハ5051"];
function zAt(y) {
    for (let i = 0; i < SIDE.length - 1; i++) {
        const a = SIDE[i], b = SIDE[i + 1];
        if (y <= b[0]) {
            const t = Math.max(0, Math.min(1, (y - a[0]) / (b[0] - a[0])));
            return a[1] + (b[1] - a[1]) * t;
        }
    }
    return 0;
}
function prof(y0, y1, off = 0) {
    if (y1 - y0 < 1e-5)
        return [];
    const r = [[y0, zAt(y0) + off]];
    for (const p of SIDE)
        if (p[0] > y0 + 1e-4 && p[0] < y1 - 1e-4)
            r.push([p[0], p[1] + off]);
    r.push([y1, zAt(y1) + off]);
    return r;
}
function noseAt(y) {
    if (y <= NOSE[0][0])
        return NOSE[0][1];
    for (let i = 0; i < NOSE.length - 1; i++) {
        const a = NOSE[i], b = NOSE[i + 1];
        if (y <= b[0])
            return a[1] + ((b[1] - a[1]) * (y - a[0])) / (b[0] - a[0]);
    }
    return 0;
}
function FX(y) { return HALF + noseAt(y); }
function wall(g, x0, x1, y0, y1, holes, off, s) {
    const xs = [x0, x1];
    for (const h of holes) {
        if (h.x0 > x0 && h.x0 < x1)
            xs.push(h.x0);
        if (h.x1 > x0 && h.x1 < x1)
            xs.push(h.x1);
    }
    xs.sort((a, b) => a - b);
    for (let i = 0; i < xs.length - 1; i++) {
        const a = xs[i], b = xs[i + 1];
        if (b - a < 1e-5)
            continue;
        const m = (a + b) / 2;
        const h = holes.find((q) => q.x0 <= m && q.x1 >= m);
        if (!h)
            g.stripX(prof(y0, y1, off), a, b, s);
        else {
            if (h.y0 > y0 + 1e-4)
                g.stripX(prof(y0, Math.min(h.y0, y1), off), a, b, s);
            if (h.y1 < y1 - 1e-4)
                g.stripX(prof(Math.max(h.y1, y0), y1, off), a, b, s);
        }
    }
}
function frame(g, h, off, w, s) {
    g.stripX(prof(h.y1, h.y1 + w, off), h.x0 - w, h.x1 + w, s);
    g.stripX(prof(h.y0 - w, h.y0, off), h.x0 - w, h.x1 + w, s);
    g.stripX(prof(h.y0, h.y1, off), h.x0 - w, h.x0, s);
    g.stripX(prof(h.y0, h.y1, off), h.x1, h.x1 + w, s);
}
function reveal(g, h, o, inn, s) {
    for (const y of [h.y0, h.y1]) {
        const z = zAt(y);
        g.quad([h.x0, y, s * (z + o)], [h.x1, y, s * (z + o)], [h.x1, y, s * (z + inn)], [h.x0, y, s * (z + inn)]);
    }
    const p = prof(h.y0, h.y1, 0);
    for (const x of [h.x0, h.x1])
        for (let i = 0; i < p.length - 1; i++) {
            const a = p[i], b = p[i + 1];
            g.quad([x, a[0], s * (a[1] + o)], [x, b[0], s * (b[1] + o)], [x, b[0], s * (b[1] + inn)], [x, a[0], s * (a[1] + inn)]);
        }
}
function uvOf(r) { return [r[0] / AW, (r[0] + r[2]) / AW, r[1] / AH, (r[1] + r[3]) / AH]; }
function labelSide(g, x0, x1, y0, y1, s, r, off) {
    const q = uvOf(r);
    const za = s * (zAt(y0) + off), zb = s * (zAt(y1) + off);
    const ul = s > 0 ? q[0] : q[1], ur = s > 0 ? q[1] : q[0];
    g.quad([x0, y0, za], [x1, y0, za], [x1, y1, zb], [x0, y1, zb], [ul, q[3], ur, q[3], ur, q[2], ul, q[2]]);
}
function extX(g, pts, s, off) {
    for (let i = 0; i < pts.length - 1; i++) {
        const ya = pts[i][0], za = s * (pts[i][1] + off), yb = pts[i + 1][0], zb = s * (pts[i + 1][1] + off);
        g.quad([HALF, ya, za], [FX(ya), ya, za], [FX(yb), yb, zb], [HALF, yb, zb]);
    }
}
function frontFace(g) {
    const ys = Array.from(new Set(SIDE.map((p) => p[0]).concat(NOSE.map((p) => p[0])))).sort((a, b) => a - b);
    for (let i = 0; i < ys.length - 1; i++) {
        const ya = ys[i], yb = ys[i + 1], za = zAt(ya), zb = zAt(yb);
        g.quad([FX(ya), ya, -za], [FX(ya), ya, za], [FX(yb), yb, zb], [FX(yb), yb, -zb]);
    }
}
function frontRect(g, z0, z1, y0, y1, off, r) {
    const ys = [y0];
    for (const p of NOSE)
        if (p[0] > y0 + 1e-4 && p[0] < y1 - 1e-4)
            ys.push(p[0]);
    ys.push(y1);
    const q = r ? uvOf(r) : [0, 0, 0, 0];
    for (let i = 0; i < ys.length - 1; i++) {
        const ya = ys[i], yb = ys[i + 1];
        const va = q[2] + ((y1 - ya) / (y1 - y0)) * (q[3] - q[2]), vb = q[2] + ((y1 - yb) / (y1 - y0)) * (q[3] - q[2]);
        g.quad([FX(ya) + off, ya, z1], [FX(ya) + off, ya, z0], [FX(yb) + off, yb, z0], [FX(yb) + off, yb, z1], [q[0], va, q[1], va, q[1], vb, q[0], vb]);
    }
}
function endFace(g, x, dir) {
    g.set(C_SUS, 0.6, 0.8);
    g.fanYZ(CLOSED, x);
    g.set("#a6abb1", 0.5, 0.7);
    g.box(x, 1.13, -0.42, x + dir * 0.012, 3.0, 0.42);
    g.set(C_GLASS, 1, 0.2);
    g.box(x + dir * 0.012, 2.15, -0.22, x + dir * 0.016, 2.85, 0.22);
    g.set(C_UNDER, 0.2, 0.1);
    g.box(x - dir * 0.25, 0.8, -1.25, x, 0.99, 1.25);
    g.set(C_INW, 0.1, 0, 4);
    g.fanYZ(INNER, x - dir * 0.07);
    g.set("#b6bac0", 0.3, 0.3, 4);
    g.box(x - dir * 0.072, 1.13, -0.42, x - dir * 0.08, 3.0, 0.42);
    g.set("#33414a", 0.6, 0.1, 4);
    g.box(x - dir * 0.08, 2.15, -0.22, x - dir * 0.084, 2.85, 0.22);
}
function cabFront(G, lead) {
    const st = G.st;
    for (const s of [1, -1]) {
        st.set(C_SUS, 0.7, 0.85);
        extX(st, prof(1.0, GUT), s, 0);
        st.set(C_ROOF, 0.2, 0.1);
        extX(st, prof(GUT, ROOF_TOP), s, 0);
        st.set("#ffffff", 0.45, 0.15, 1);
        extX(st, prof(1.9, 1.98), s, 0.003);
        st.set("#ffffff", 0.45, 0.15, 2);
        extX(st, prof(1.82, 1.9), s, 0.003);
    }
    st.set(C_FRP, 0.5, 0.35);
    frontFace(st);
    st.set("#0a0c0f", 1.0, 0.3);
    frontRect(st, -1.3, 1.3, 2.02, 3.3, 0.006);
    st.set("#25282c", 0.4, 0.2);
    frontRect(st, -0.46, -0.4, 2.02, 3.3, 0.011);
    frontRect(st, 0.4, 0.46, 2.02, 3.3, 0.011);
    st.set(C_RUB, 0.3);
    frontRect(st, -0.46, -0.44, 1.16, 2.02, 0.009);
    frontRect(st, 0.44, 0.46, 1.16, 2.02, 0.009);
    frontRect(st, -0.46, 0.46, 1.16, 1.18, 0.009);
    st.set("#ffffff", 0.45, 0.15, 1);
    frontRect(st, -1.46, 1.46, 1.9, 1.98, 0.007);
    frontRect(st, -1.2, 1.2, 3.32, 3.38, 0.007);
    st.set("#ffffff", 0.45, 0.15, 2);
    frontRect(st, -1.46, 1.46, 1.82, 1.9, 0.007);
    st.set("#050505", 0.6, 0.1);
    frontRect(st, -0.44, 0.44, 3.02, 3.28, 0.012);
    G.lab.set("#ffffff", 0.3, 0, 0, 0.9);
    frontRect(G.lab, -0.42, 0.42, 3.04, 3.26, 0.016, R_FRONT);
    frontRect(G.lab, 0.62, 1.02, 3.1, 3.24, 0.016, R_RUN);
    for (const s of [1, -1]) {
        const zz = (a, b) => (s > 0 ? [a, b] : [-b, -a]);
        let q = zz(0.6, 1.24);
        st.set("#111317", 0.8, 0.3);
        frontRect(st, q[0], q[1], 1.36, 1.7, 0.009);
        q = zz(0.92, 1.18);
        if (lead)
            st.set("#fffbe8", 1, 0, 0, 1.8);
        else
            st.set("#cfd4da", 1, 0.6);
        frontRect(st, q[0], q[1], 1.43, 1.63, 0.013);
        q = zz(0.66, 0.88);
        if (lead)
            st.set("#5c1414", 1, 0.2);
        else
            st.set("#ff2a1a", 1, 0, 0, 1.6);
        frontRect(st, q[0], q[1], 1.45, 1.61, 0.013);
        st.set("#15171a", 0.4, 0.3);
        st.tube([FX(2.15) + 0.02, 2.15, s * 0.7], [FX(2.75) + 0.02, 2.75, s * 1.02], 0.011, 6);
    }
    const fb = FX(1.0);
    st.set("#2c2f33", 0.3, 0.3);
    st.box(fb - 0.03, 1.0, -1.05, fb + 0.1, 1.14, 1.05);
    st.set("#4a4e53", 0.4, 0.4);
    for (let k = 0; k < 3; k++)
        st.box(fb + 0.1, 1.015 + k * 0.042, -1.05, fb + 0.108, 1.04 + k * 0.042, 1.05);
    const T = [[HALF + 0.04, 0.99, -1.32], [HALF + 0.24, 0.99, -0.5], [HALF + 0.24, 0.99, 0.5], [HALF + 0.04, 0.99, 1.32]];
    const B = [[HALF + 0.16, 0.22, -1.12], [HALF + 0.44, 0.22, -0.48], [HALF + 0.44, 0.22, 0.48], [HALF + 0.16, 0.22, 1.12]];
    st.set("#3a3d41", 0.35, 0.25);
    for (let i = 0; i < 3; i++)
        st.quad(T[i], T[i + 1], B[i + 1], B[i]);
    st.set("#26282b", 0.3, 0.2);
    for (let i = 0; i < 3; i++)
        st.quad(B[i], B[i + 1], add3(B[i + 1], [-0.04, 0.0, 0]), add3(B[i], [-0.04, 0, 0]));
    st.set("#4b4f54", 0.4, 0.3);
    for (let k = 0; k < 3; k++) {
        const y = 0.42 + k * 0.18;
        st.box(HALF + 0.24 + (0.99 - y) * 0.26 + 0.004, y, -0.46, HALF + 0.24 + (0.99 - y) * 0.26 + 0.02, y + 0.03, 0.46);
    }
    st.set("#1f2124", 0.4, 0.3);
    st.box(HALF, 0.8, -0.09, HALF + 0.62, 0.95, 0.09);
    st.box(HALF + 0.58, 0.7, -0.21, HALF + 0.8, 1.03, 0.17);
    st.set("#34373b", 0.5, 0.4);
    st.box(HALF + 0.8, 0.74, -0.18, HALF + 0.83, 0.99, -0.02);
    st.box(HALF + 0.8, 0.78, 0.02, HALF + 0.9, 0.95, 0.15);
    st.set("#2a2d31", 0.3, 0, 4);
    st.box(9.25, FLOOR, -1.3, HALF, 2.0, 1.3);
    st.set(C_INW, 0.1, 0, 4);
    st.fanYZ(INNER, 8.62);
    st.set("#b6bac0", 0.3, 0.3, 4);
    st.box(8.6, 1.13, -0.42, 8.615, 3.0, 0.42);
}
function interior(st, cab) {
    const xe = cab ? 8.62 : HALF - 0.07, xb = -HALF + 0.07;
    st.set("#7f8792", 0.15, 0, 4);
    st.quad([xb, FLOOR + 0.001, -1.33], [xe, FLOOR + 0.001, -1.33], [xe, FLOOR + 0.001, 1.33], [xb, FLOOR + 0.001, 1.33]);
    st.set("#f3f2ee", 0.1, 0, 4);
    st.quad([xb, 3.36, -1.12], [xe, 3.36, -1.12], [xe, 3.36, 1.12], [xb, 3.36, 1.12]);
    for (const s of [1, -1])
        st.stripX([[3.06, 1.405], [3.36, 1.12]], xb, xe, s);
    st.set("#ffffff", 0.1, 0, 4, 0.9);
    for (const s of [1, -1])
        st.box(xb + 0.3, 3.33, s * 0.42, xe - 0.3, 3.355, s * 0.56);
    const benches = [[-9.62, -7.94, true], [-6.52, -3.12, false], [-1.7, 1.7, false], [3.12, 6.52, false], cab ? [7.94, 8.55, true] : [7.94, 9.62, true]];
    for (const s of [1, -1]) {
        st.set("#e2b72c", 0.1, 0, 4);
        for (const dx of DOORS)
            st.box(dx - 0.65, FLOOR, s * 1.18, dx + 0.65, FLOOR + 0.004, s * 1.36);
        for (const bn of benches) {
            const a = bn[0], b = bn[1], pri = bn[2];
            st.set(pri ? "#7b5aa6" : "#3c4fa3", 0.15, 0, 4);
            st.box(a, 1.5, s * 0.8, b, 1.58, s * 1.33);
            st.box(a, 1.58, s * 1.2, b, 2.02, s * 1.31);
            st.set("#9aa0a8", 0.3, 0.3, 4);
            st.box(a + 0.05, FLOOR, s * 0.95, b - 0.05, 1.5, s * 1.33);
            st.set("#c9ccd0", 0.5, 0.6, 4);
            st.box(a, 2.86, s * 1.0, b, 2.88, s * 1.37);
            st.set("#d8dbde", 0.3, 0.2, 4);
            if (a > -9.5)
                st.box(a - 0.015, FLOOR, s * 0.78, a + 0.015, 2.12, s * 1.33);
            if (b < 9.5 && b < 8.5)
                st.box(b - 0.015, FLOOR, s * 0.78, b + 0.015, 2.12, s * 1.33);
            st.set("#d0d3d6", 0.8, 0.8, 4);
            if (b - a > 3) {
                const px = a + ((b - a) * 3) / 7;
                st.tube([px, FLOOR, s * 0.79], [px, 3.36, s * 0.79], 0.018, 8);
            }
            for (let x = a + 0.15; x < b - 0.1; x += 0.3) {
                st.set("#d8d8d0", 0.2, 0, 4);
                st.box(x - 0.012, 2.92, s * 0.715, x + 0.012, 3.17, s * 0.735);
                st.set(pri ? "#f0c419" : "#f4f4f0", 0.3, 0, 4);
                st.box(x - 0.05, 2.82, s * 0.715, x + 0.05, 2.92, s * 0.735);
            }
        }
        st.set("#c9ccd0", 0.6, 0.7, 4);
        st.tube([xb, 3.18, s * 0.725], [xe, 3.18, s * 0.725], 0.016, 6);
        for (const dx of DOORS) {
            st.set("#16181b", 0.4, 0, 4);
            st.box(dx - 0.56, 3.0, s * 1.33, dx + 0.56, 3.2, s * 1.4);
            st.set("#2a6fd6", 0.6, 0, 4, 0.7);
            st.box(dx - 0.52, 3.02, s * 1.324, dx - 0.03, 3.18, s * 1.33);
            st.set("#e9edf2", 0.6, 0, 4, 0.6);
            st.box(dx + 0.03, 3.02, s * 1.324, dx + 0.52, 3.18, s * 1.33);
        }
    }
}
function underfloor(st, motor, cab) {
    const B = (x0, x1, z0, z1, y0, col) => { st.set(col, 0.35, 0.2); st.box(x0, y0, z0, x1, 0.97, z1); };
    if (motor) {
        B(-4.2, -0.9, -1.25, 0.25, 0.38, "#3e4246");
        st.set("#2d3034", 0.3, 0.2);
        for (let k = 0; k < 26; k++)
            st.box(-4.05 + k * 0.12, 0.45, 0.25, -4.0 + k * 0.12, 0.9, 0.34);
        B(0.4, 1.9, 0.0, 1.2, 0.5, "#474b50");
        B(2.3, 3.4, -1.1, -0.2, 0.55, "#3e4246");
        B(2.4, 4.2, 0.3, 1.2, 0.6, "#44484d");
        B(-5.3, -4.6, 0.4, 1.15, 0.6, "#3a3e42");
    }
    else {
        B(-3.4, -0.8, -0.3, 1.22, 0.42, "#43474b");
        st.set("#2d3034", 0.3, 0.2);
        for (let k = 0; k < 20; k++)
            st.box(-3.25 + k * 0.12, 0.48, 1.22, -3.2 + k * 0.12, 0.9, 1.3);
        B(0.4, 1.6, -1.15, -0.25, 0.5, "#3a3d41");
        st.set("#4a4e52", 0.4, 0.3);
        st.tube([1.9, 0.68, 0.85], [4.6, 0.68, 0.85], 0.2, 14);
        st.tube([1.9, 0.68, -0.72], [4.4, 0.68, -0.72], 0.2, 14);
        st.set("#2b2d30", 0.3, 0.2);
        for (const bx of [2.3, 4.0]) {
            st.box(bx, 0.88, 0.7, bx + 0.08, 0.97, 1.0);
            st.box(bx, 0.88, -0.87, bx + 0.08, 0.97, -0.57);
        }
        B(-5.2, -3.9, -1.2, -0.3, 0.55, "#34373a");
        if (cab)
            B(4.9, 5.4, -0.6, 0.6, 0.7, "#3a3d41");
    }
    st.set("#2a2c2f", 0.3, 0.2);
    for (const s of [1, -1])
        st.box(-HALF + 0.3, 0.9, s * 1.25, HALF - 0.3, 0.96, s * 1.3);
}
function bogie(st, bx, motor, guard) {
    for (const s of [1, -1]) {
        const z0 = s * 0.88, z1 = s * 1.04;
        st.set(C_BOGIE, 0.35, 0.25);
        st.box(bx - 1.42, 0.665, z0, bx - 0.86, 0.84, z1);
        st.box(bx + 0.86, 0.665, z0, bx + 1.42, 0.84, z1);
        st.box(bx - 0.55, 0.47, z0, bx + 0.55, 0.72, z1);
        for (const sg of [-1, 1]) {
            const e = bx + sg * 0.86, c = bx + sg * 0.55;
            st.hexa([[e, 0.665, z0], [c, 0.47, z0], [c, 0.47, z1], [e, 0.665, z1], [e, 0.84, z0], [c, 0.72, z0], [c, 0.72, z1], [e, 0.84, z1]]);
        }
        for (const ax of [bx - 1.05, bx + 1.05]) {
            st.set("#3a3d41", 0.4, 0.3);
            st.box(ax - 0.16, 0.3, s * 0.86, ax + 0.16, 0.56, s * 1.08);
            st.set("#585c61", 0.5, 0.4);
            st.tube([ax, 0.43, s * 1.08], [ax, 0.43, s * 1.115], 0.09, 14);
            st.set("#1d1f22", 0.4, 0.3);
            for (const ox of [-0.1, 0.1])
                for (let k = 0; k < 4; k++)
                    st.tube([ax + ox, 0.562 + k * 0.026, s * 0.97], [ax + ox, 0.576 + k * 0.026, s * 0.97], 0.07, 10);
            const inb = ax < bx ? 1 : -1;
            st.set(C_BOGIE, 0.35, 0.25);
            st.box(ax + inb * 0.16, 0.36, s * 0.9, ax + inb * 0.4, 0.46, s * 1.02);
            const ix = ax + inb * 0.47;
            st.set("#33363a", 0.3, 0.2);
            st.box(ix - 0.07, 0.3, s * 0.48, ix + 0.07, 0.56, s * 0.64);
        }
        st.set("#141414", 0.3, 0.1);
        st.tube([bx, 0.72, s * 0.96], [bx, 0.935, s * 0.96], 0.26, 22);
        st.set("#5a5e63", 0.4, 0.4);
        st.tube([bx, 0.935, s * 0.96], [bx, 0.97, s * 0.96], 0.29, 22);
        st.set("#6b6f74", 0.5, 0.5);
        st.tube([bx - 0.3, 0.74, s * 1.14], [bx - 1.05, 0.9, s * 1.14], 0.04, 8);
        st.set("#9a9ea3", 0.5, 0.5);
        st.tube([bx - 1.05, 0.9, s * 1.14], [bx - 1.25, 0.95, s * 1.14], 0.025, 8);
    }
    st.set(C_BOGIE, 0.35, 0.25);
    for (const cx of [bx - 0.25, bx + 0.25])
        st.tube([cx, 0.58, -0.9], [cx, 0.58, 0.9], 0.085, 12);
    st.box(bx - 0.15, 0.6, -0.25, bx + 0.15, 0.97, 0.25);
    if (motor) {
        for (const ax of [bx - 1.05, bx + 1.05]) {
            const mx = ax < bx ? ax + 0.52 : ax - 0.52;
            st.set("#3b3f44", 0.4, 0.3);
            st.tube([mx, 0.44, -0.42], [mx, 0.44, 0.3], 0.24, 18);
            st.set("#4a4e53", 0.4, 0.3);
            st.tube([mx, 0.44, -0.46], [mx, 0.44, -0.42], 0.18, 18);
            st.set("#33363a", 0.4, 0.3);
            st.box(Math.min(ax, mx) - 0.12, 0.28, 0.31, Math.max(ax, mx) + 0.12, 0.6, 0.44);
        }
    }
    if (guard !== 0) {
        const gx = bx + guard * 1.6;
        st.set("#2a2c2f", 0.3, 0.2);
        for (const s of [1, -1]) {
            st.box(gx - 0.03, 0.07, s * 0.47, gx + 0.03, 0.42, s * 0.66);
            st.box(gx - 0.03, 0.42, s * 0.6, gx + 0.03, 0.7, s * 0.95);
        }
        st.box(gx - 0.2, 0.12, -0.15, gx + 0.05, 0.2, 0.15);
    }
}
function roofEquip(st, cab, motor) {
    const ax = motor ? 1.0 : 0;
    st.set("#c4c8cc", 0.4, 0.3);
    st.box(ax - 2.15, 3.5, -1.0, ax + 2.15, 3.93, 1.0);
    st.set("#b3b7bc", 0.4, 0.3);
    st.box(ax - 2.1, 3.93, -0.95, ax + 2.1, 3.96, 0.95);
    for (const fx of [ax - 1.05, ax + 1.05]) {
        st.set("#2c2f33", 0.4, 0.2);
        st.tube([fx, 3.96, 0], [fx, 3.975, 0], 0.36, 28);
        st.set("#7d8288", 0.5, 0.4);
        for (let k = 0; k < 6; k++) {
            const a = (k * Math.PI) / 3;
            st.box(fx + Math.cos(a) * 0.17 - 0.17, 3.975, Math.sin(a) * 0.17 - 0.012, fx + Math.cos(a) * 0.17 + 0.17, 3.982, Math.sin(a) * 0.17 + 0.012);
        }
        st.set("#9ea3a8", 0.5, 0.4);
        st.tube([fx, 3.975, 0], [fx, 3.99, 0], 0.08, 14);
    }
    st.set("#55595e", 0.3, 0.2);
    for (const s of [1, -1])
        for (let k = 0; k < 14; k++)
            st.box(ax - 2.0 + k * 0.3, 3.6, s * 1.0, ax - 1.85 + k * 0.3, 3.86, s * 1.006);
    const vents = cab ? [-5.5, -7.5, 4.8] : [5.5, 7.5, -2.6];
    st.set("#a9aeb3", 0.4, 0.3);
    for (const vx of vents)
        st.tube([vx, 3.6, 0], [vx, 3.72, 0], 0.2, 16, true, 0.15);
    if (cab) {
        st.set("#2f3236", 0.4, 0.2);
        st.box(7.4, 3.62, -0.03, 7.9, 3.86, 0.03);
        st.set("#e8e8e8", 0.5, 0.1);
        st.tube([8.6, 3.6, 0.35], [8.6, 3.69, 0.35], 0.09, 14, true, 0.05);
    }
}
function panto(st, px) {
    for (const ix of [px - 0.45, px + 0.45])
        for (const iz of [-0.42, 0.42]) {
            st.set("#e4e0d6", 0.6, 0.05);
            st.tube([ix, 3.6, iz], [ix, 3.84, iz], 0.05, 10);
            for (let k = 0; k < 3; k++)
                st.tube([ix, 3.66 + k * 0.06, iz], [ix, 3.675 + k * 0.06, iz], 0.085, 12);
        }
    st.set("#5d6166", 0.5, 0.6);
    st.box(px - 0.62, 3.84, -0.5, px + 0.62, 3.9, 0.5);
    st.box(px + 0.25, 3.9, -0.18, px + 0.62, 4.03, 0.18);
    const K = [px - 0.98, 4.46, 0], H = [px, 4.97, 0];
    st.set("#9ca1a7", 0.7, 0.75);
    st.tube([px + 0.45, 3.96, -0.25], [K[0], K[1], -0.06], 0.035, 10);
    st.tube([px + 0.45, 3.96, 0.25], [K[0], K[1], 0.06], 0.035, 10);
    st.tube([px + 0.08, 4.1, -0.19], [px + 0.08, 4.1, 0.19], 0.02, 8);
    st.tube([px + 0.45, 3.96, -0.32], [px + 0.45, 3.96, 0.32], 0.045, 10);
    st.tube([K[0], K[1], -0.09], [K[0], K[1], 0.09], 0.045, 10);
    st.tube(K, H, 0.032, 10);
    st.tube([px + 0.32, 3.95, 0.12], [px - 0.9, 4.41, 0.05], 0.012, 6);
    st.set("#7f848a", 0.6, 0.7);
    st.tube([px, 4.965, -0.38], [px, 4.965, 0.38], 0.025, 8);
    for (const zz of [-0.35, 0, 0.35])
        st.box(px - 0.16, 4.955, zz - 0.03, px + 0.16, 4.975, zz + 0.03);
    for (const dxh of [-0.13, 0.13]) {
        st.set("#aeb3b8", 0.7, 0.8);
        st.box(px + dxh - 0.035, 4.975, -0.62, px + dxh + 0.035, 4.995, 0.62);
        st.set("#262626", 0.3, 0.1);
        st.box(px + dxh - 0.025, 4.995, -0.58, px + dxh + 0.025, 5.018, 0.58);
    }
    st.set("#aeb3b8", 0.7, 0.8);
    for (const s of [1, -1]) {
        for (const dxh of [-0.13, 0.13])
            st.tube([px + dxh, 4.985, s * 0.6], [px + dxh, 4.92, s * 0.86], 0.016, 6);
        st.tube([px - 0.13, 4.92, s * 0.86], [px + 0.13, 4.92, s * 0.86], 0.016, 6);
    }
    st.set("#2b2d30", 0.3, 0.2);
    st.tube([px + 0.62, 3.88, 0.3], [px + 3.4, 3.88, 0.3], 0.022, 6);
    st.tube([px + 3.4, 3.88, 0.3], [px + 3.4, 3.62, 0.3], 0.022, 6);
    st.set("#e4e0d6", 0.6, 0.05);
    st.tube([px + 1.5, 3.6, -0.5], [px + 1.5, 3.86, -0.5], 0.06, 10);
    st.set("#4a4d50", 0.1, 0);
    st.box(px - 1.5, 3.58, -0.6, px + 1.6, 3.662, 0.6);
}
function buildCar(G, cab, lead, mir, idx, motor) {
    const st = G.st;
    const doorH = DOORS.map((dx) => ({ x0: dx - 0.65, x1: dx + 0.65, y0: FLOOR, y1: DOOR_TOP }));
    const wins = [[-5.82, -4.85], [-4.79, -3.82], [-0.97, -0.03], [0.03, 0.97], [3.82, 4.79], [4.85, 5.82], [-9.5, -8.62]];
    if (!cab)
        wins.push([8.62, 9.5]);
    const win = wins.map((p) => ({ x0: p[0], x1: p[1], y0: WIN_B, y1: WIN_T }));
    if (cab) {
        win.push({ x0: 8.84, x1: 9.24, y0: 2.12, y1: 2.86 });
        win.push({ x0: 9.36, x1: 9.64, y0: WIN_B, y1: WIN_T });
    }
    const all = doorH.concat(win);
    for (const s of [1, -1]) {
        const ws = s * (mir ? -1 : 1);
        st.set(C_SUS, 0.7, 0.85);
        wall(st, -HALF, HALF, 1.0, GUT, all, 0, s);
        st.set(C_INW, 0.1, 0, 4);
        wall(st, -HALF + 0.07, HALF - 0.07, FLOOR, 3.06, all, -0.07, s);
        for (const h of win) {
            st.set(C_RUB, 0.3);
            reveal(st, h, 0, -0.07, s);
            frame(st, h, 0.002, 0.03, s);
            G.gl.set(C_GLASS, 1, 0.2);
            G.gl.stripX(prof(h.y0, h.y1, -0.02), h.x0, h.x1, s);
        }
        st.set("#8e9399", 0.5, 0.7);
        for (const h of doorH)
            reveal(st, h, 0, -0.07, s);
        st.set("#ffffff", 0.45, 0.15, 1);
        wall(st, -HALF, HALF, 1.9, 1.98, doorH, 0.003, s);
        st.set("#ffffff", 0.45, 0.15, 2);
        wall(st, -HALF, HALF, 1.82, 1.9, doorH, 0.003, s);
        for (const dx of DOORS)
            for (const k of [-1, 1]) {
                const wd = k * (mir ? -1 : 1);
                const g = ws > 0 ? (wd < 0 ? G.dL : G.dR) : (wd < 0 ? G.dLn : G.dRn);
                const gg = ws > 0 ? (wd < 0 ? G.gL : G.gR) : (wd < 0 ? G.gLn : G.gRn);
                const lx0 = k < 0 ? dx - 0.66 : dx, lx1 = k < 0 ? dx : dx + 0.66;
                const wh = k < 0 ? { x0: dx - 0.5, x1: dx - 0.1, y0: 2.02, y1: 2.86 } : { x0: dx + 0.1, x1: dx + 0.5, y0: 2.02, y1: 2.86 };
                g.set(C_SUSD, 0.7, 0.85);
                wall(g, lx0, lx1, FLOOR, DOOR_TOP, [wh], -0.035, s);
                g.set(C_RUB, 0.3);
                frame(g, wh, -0.033, 0.025, s);
                g.stripX(prof(FLOOR, DOOR_TOP, -0.031), k < 0 ? dx - 0.014 : dx, k < 0 ? dx : dx + 0.014, s);
                g.set("#ffffff", 0.45, 0.15, 1);
                g.stripX(prof(1.9, 1.98, -0.032), lx0, lx1, s);
                g.set("#ffffff", 0.45, 0.15, 2);
                g.stripX(prof(1.82, 1.9, -0.032), lx0, lx1, s);
                gg.set(C_GLASS, 1, 0.2);
                gg.stripX(prof(wh.y0, wh.y1, -0.045), wh.x0, wh.x1, s);
            }
        st.set(C_RUB, 0.3);
        st.stripX(prof(2.55, 2.87, 0.002), -1.73, -1.05, s);
        G.lab.set("#ffffff", 0.3, 0, 0, 0.9);
        labelSide(G.lab, -1.7, -1.08, 2.58, 2.84, s, R_SIDE, 0.004);
        G.lab.set("#ffffff", 0.2, 0, 0, 0);
        labelSide(G.lab, -9.45, -8.55, 1.47, 1.58, s, R_NUM[idx], 0.004);
        if (cab) {
            st.set(C_RUB, 0.3);
            st.stripX(prof(1.2, 2.98, 0.002), 8.74, 8.755, s);
            st.stripX(prof(1.2, 2.98, 0.002), 9.305, 9.32, s);
            st.stripX(prof(2.965, 2.98, 0.002), 8.74, 9.32, s);
            st.stripX(prof(1.2, 1.215, 0.002), 8.74, 9.32, s);
            st.set("#c9ccd0", 0.8, 0.9);
            st.tube([8.68, 1.45, s * (zAt(1.45) + 0.05)], [8.68, 2.55, s * (zAt(2.55) + 0.05)], 0.016, 8);
            st.set("#33363a", 0.3, 0.2);
            st.box(8.8, 0.72, s * 1.34, 9.28, 0.76, s * 1.5);
            st.box(8.8, 0.76, s * 1.34, 8.83, 1.0, s * 1.5);
            st.box(9.25, 0.76, s * 1.34, 9.28, 1.0, s * 1.5);
        }
    }
    st.set(C_ROOF, 0.2, 0.1);
    for (const s of [1, -1])
        st.stripX(prof(GUT, ROOF_TOP), -HALF, HALF, s);
    st.set(C_SUS, 0.6, 0.8);
    for (const s of [1, -1])
        st.box(-HALF, 3.115, s * 1.462, HALF, 3.16, s * 1.492);
    st.set(C_UNDER, 0.2, 0.1);
    st.box(-HALF, 0.97, -1.37, HALF, 1.0, 1.37);
    endFace(st, -HALF, -1);
    if (cab)
        cabFront(G, lead);
    else
        endFace(st, HALF, 1);
    interior(st, cab);
    underfloor(st, motor, cab);
    bogie(st, -6.9, motor, 0);
    bogie(st, 6.9, motor, cab ? 1 : 0);
    roofEquip(st, cab, motor);
    if (motor)
        panto(st, -6.0);
}
function gangway(st, xm) {
    st.set("#2a2a2c", 0.2, 0.1);
    st.box(xm - 0.26, 1.15, -0.6, xm + 0.26, 3.1, 0.6);
    st.set("#1b1b1d", 0.2, 0.1);
    for (let x = xm - 0.21; x <= xm + 0.22; x += 0.06)
        st.box(x - 0.012, 1.12, -0.63, x + 0.012, 3.13, 0.63);
    st.set("#1f2124", 0.4, 0.3);
    st.box(xm - 0.6, 0.82, -0.09, xm + 0.6, 0.95, 0.09);
    st.box(xm - 0.08, 0.78, -0.13, xm + 0.08, 0.99, 0.13);
    st.set("#151515", 0.3, 0.1);
    for (const s of [1, -1]) {
        st.tube([xm - 0.26, 0.95, s * 0.75], [xm, 0.8, s * 0.75], 0.03, 6);
        st.tube([xm, 0.8, s * 0.75], [xm + 0.26, 0.95, s * 0.75], 0.03, 6);
    }
}
function wheelset(g) {
    g.set("#6d7176", 0.6, 0.7);
    g.tube([0, 0, -1.0], [0, 0, 1.0], 0.085, 16);
    for (const s of [1, -1]) {
        const old = g.xf.M;
        g.xf.M = mmul(old, mRX((s * Math.PI) / 2));
        g.set("#a9adb2", 0.9, 0.85);
        g.lathe([[0.457, 0.495], [0.457, 0.51], [0.432, 0.53], [0.43, 0.535], [0.424, 0.62], [0.405, 0.62]], 40);
        g.set("#3b3631", 0.3, 0.2);
        g.lathe([[0.12, 0.47], [0.39, 0.495], [0.457, 0.495]], 40);
        g.lathe([[0.405, 0.62], [0.39, 0.6], [0.15, 0.61], [0.12, 0.635], [0.085, 0.635]], 40);
        g.set("#f2f2ee", 0.2, 0);
        g.box(0.16, 0.611, -0.014, 0.38, 0.617, 0.014);
        g.set("#8a8e93", 0.6, 0.6);
        for (let k = 0; k < 6; k++) {
            const a = (k * Math.PI) / 3;
            g.box(0.1 * Math.cos(a) - 0.015, 0.635, 0.1 * Math.sin(a) - 0.015, 0.1 * Math.cos(a) + 0.015, 0.65, 0.1 * Math.sin(a) + 0.015);
        }
        g.xf.M = old;
    }
}
function house(g, x, z, w, d, h, wc, rc) {
    const y0 = -0.66, y1 = y0 + h, rh = 1.8, o = 0.4;
    g.set(wc, 0.15);
    g.box(x - w / 2, y0, z - d / 2, x + w / 2, y1, z + d / 2);
    g.tri([x - w / 2, y1, z - d / 2], [x - w / 2, y1, z + d / 2], [x - w / 2, y1 + rh * 0.92, z]);
    g.tri([x + w / 2, y1, z - d / 2], [x + w / 2, y1, z + d / 2], [x + w / 2, y1 + rh * 0.92, z]);
    g.set(rc, 0.3, 0.1);
    const xa = x - w / 2 - o, xb = x + w / 2 + o, za = z - d / 2 - o, zb = z + d / 2 + o;
    g.quad([xa, y1 - 0.15, za], [xb, y1 - 0.15, za], [xb, y1 + rh, z], [xa, y1 + rh, z]);
    g.quad([xa, y1 - 0.15, zb], [xb, y1 - 0.15, zb], [xb, y1 + rh, z], [xa, y1 + rh, z]);
    g.set("#34424e", 0.8, 0.2);
    for (let wx = x - w / 2 + 1.0; wx + 1.1 < x + w / 2 - 0.6; wx += 2.4)
        for (const fy of h > 4.5 ? [0.5, 3.1] : [0.5]) {
            g.box(wx, y0 + fy + 0.4, z + d / 2, wx + 1.1, y0 + fy + 1.5, z + d / 2 + 0.03);
            g.box(wx, y0 + fy + 0.4, z - d / 2 - 0.03, wx + 1.1, y0 + fy + 1.5, z - d / 2);
        }
}
function apartment(g, x, z, w, d, fl, face) {
    const y0 = -0.66, h = fl * 2.9;
    g.set("#e6e3dc", 0.15);
    g.box(x - w / 2, y0, z - d / 2, x + w / 2, y0 + h + 0.4, z + d / 2);
    const zf = z + (face * d) / 2;
    for (let f = 0; f < fl; f++) {
        const y = y0 + f * 2.9;
        g.set("#3a4652", 0.8, 0.2);
        g.box(x - w / 2 + 0.5, y + 0.6, zf, x + w / 2 - 0.5, y + 2.4, zf + face * 0.02);
        if (f > 0) {
            g.set("#d2cfc8", 0.15);
            g.box(x - w / 2, y, zf, x + w / 2, y + 1.1, zf + face * 1.1);
        }
    }
}
const JPF = "'Hiragino Kaku Gothic ProN','Hiragino Sans','Noto Sans JP','Noto Sans CJK JP','Yu Gothic','Meiryo',sans-serif";
function fitText(ctx, t, cx, cy, maxW) {
    const w = ctx.measureText(t).width;
    ctx.save();
    ctx.translate(cx, cy);
    if (w > maxW)
        ctx.scale(maxW / w, 1);
    ctx.fillText(t, 0, 0);
    ctx.restore();
}
function ledGrid(ctx, r, step) {
    ctx.fillStyle = "rgba(0,0,0,0.5)";
    for (let x = r[0]; x < r[0] + r[2]; x += step)
        ctx.fillRect(x, r[1], Math.max(1, step * 0.3), r[3]);
    for (let y = r[1]; y < r[1] + r[3]; y += step)
        ctx.fillRect(r[0], y, r[2], Math.max(1, step * 0.3));
}
function drawAtlas(ctx, p) {
    ctx.clearRect(0, 0, AW, AH);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    let r = R_FRONT;
    ctx.fillStyle = "#050505";
    ctx.fillRect(r[0], r[1], r[2], r[3]);
    ctx.fillStyle = p.typeColor;
    ctx.font = "bold 140px " + JPF;
    fitText(ctx, p.type, 205, 138, 370);
    ctx.fillStyle = "#f6f3ea";
    ctx.font = "bold 165px " + JPF;
    fitText(ctx, p.dest, 710, 138, 560);
    ledGrid(ctx, r, 6);
    r = R_SIDE;
    ctx.fillStyle = "#050505";
    ctx.fillRect(r[0], r[1], r[2], r[3]);
    ctx.fillStyle = p.typeColor;
    ctx.font = "bold 66px " + JPF;
    fitText(ctx, p.type, 240, 352, 420);
    ctx.fillStyle = "#f6f3ea";
    ctx.font = "bold 84px " + JPF;
    fitText(ctx, p.dest, 240, 442, 430);
    ledGrid(ctx, r, 5);
    r = R_RUN;
    ctx.fillStyle = "#050505";
    ctx.fillRect(r[0], r[1], r[2], r[3]);
    ctx.fillStyle = "#ffb020";
    ctx.font = "bold 84px " + JPF;
    fitText(ctx, p.line, 150, 594, 270);
    ledGrid(ctx, r, 5);
    ctx.fillStyle = "#1e2022";
    ctx.font = "bold 50px " + JPF;
    for (let i = 0; i < 3; i++) {
        const q = R_NUM[i];
        fitText(ctx, NUMS[i], q[0] + q[2] / 2, q[1] + q[3] / 2 + 2, q[2] - 24);
    }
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
const STN = [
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
const TYPES = [
    { id: "L", name: "各駅停車", short: "各停", color: "#3fb9f2", band: "#00a0e0", band2: "#00a0e0", main: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], branch: [0, 1, 2, 3, 4, 5, 10, 11], quad: "L" },
    { id: "R", name: "快速", short: "快速", color: "#ff8a2a", band: "#f15a22", band2: "#f15a22", main: [0, 2, 4, 5, 6, 7, 8, 9], branch: [0, 2, 4, 5, 10, 11], quad: "R" },
    { id: "E", name: "急行", short: "急行", color: "#ff4646", band: "#e60033", band2: "#e60033", main: [0, 2, 5, 7, 9], branch: [], quad: "R" },
    { id: "X", name: "特急", short: "特急", color: "#ffd84a", band: "#f68b1e", band2: "#1b9e48", main: [0, 5, 9], branch: [], quad: "R" },
];
const TLEN = 59.7;
function stopFront(st, dir) {
    if (st === 0)
        return dir > 0 ? 62 : 3;
    if (st === 9)
        return dir > 0 ? 20492 : 20428;
    if (st === 11)
        return dir > 0 ? 14992 : 14930;
    return STN[st].x + 30 * dir;
}
function zOn(pts, x) {
    if (x <= pts[0][0])
        return pts[0][1];
    const n = pts.length;
    if (x >= pts[n - 1][0])
        return pts[n - 1][1];
    let lo = 0, hi = n - 1;
    while (hi - lo > 1) {
        const m = (lo + hi) >> 1;
        if (pts[m][0] <= x)
            lo = m;
        else
            hi = m;
    }
    const a = pts[lo], b = pts[hi];
    return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]);
}
function slopeOn(pts, x) {
    const n = pts.length;
    if (x <= pts[0][0] || x >= pts[n - 1][0])
        return 0;
    let lo = 0, hi = n - 1;
    while (hi - lo > 1) {
        const m = (lo + hi) >> 1;
        if (pts[m][0] <= x)
            lo = m;
        else
            hi = m;
    }
    const a = pts[lo], b = pts[hi];
    return (b[1] - a[1]) / (b[0] - a[0]);
}
function cut(pts, xa, xb) {
    const r = [];
    if (xa > pts[0][0])
        r.push([xa, zOn(pts, xa)]);
    for (const p of pts)
        if (p[0] >= xa && p[0] <= xb)
            r.push([p[0], p[1]]);
    if (xb < pts[pts.length - 1][0])
        r.push([xb, zOn(pts, xb)]);
    return r;
}
function joinP(...parts) {
    const r = [];
    for (const p of parts)
        for (const q of p) {
            if (r.length && q[0] <= r[r.length - 1][0] + 1e-6)
                continue;
            r.push([q[0], q[1]]);
        }
    return r;
}
function loopPts(c, s) { return [[c - 350, 0], [c - 200, 2 * s], [c + 200, 2 * s], [c + 350, 0]]; }
const TZ = [-22.8, -14.4, -10.4, -2.0, 2.0, 10.4, 14.4, 22.8], TT = [-6, -6, -2, -2, 2, 2, 6, 6];
const P_TERM = TZ.map((z, i) => [[-5, z], [175, z], [460, TT[i]]]);
const P_DL = [[460, -6], [2850, -6], [3000, -10], [3400, -10], [3550, -6], [5700, -6], [6000, -2]];
const P_DR = [[460, -2], [6000, -2]];
const P_UR = [[460, 2], [6000, 2]];
const P_UL = [[460, 6], [2850, 6], [3000, 10], [3400, 10], [3550, 6], [5700, 6], [6000, 2]];
const P_X = [[9000, -2], [9150, -9]];
function buildRoute(kind) {
    const E = [];
    const add = (pts) => { E.push({ pts }); return pts; };
    P_TERM.forEach((p) => add(p));
    add(P_DL);
    add(P_DR);
    add(P_UR);
    add(P_UL);
    add(P_X);
    const plats = [];
    const pl = (st, x0, x1, zs, canopy = true) => { for (const z of zs)
        plats.push({ x0, x1, z0: z[0], z1: z[1], st, canopy }); };
    pl(0, 0, 175, [[-21.2, -16.0], [-8.8, -3.6], [3.6, 8.8], [16.0, 21.2]]);
    pl(1, 1420, 1580, [[-12, -7.6], [7.6, 12]]);
    pl(2, 3120, 3280, [[-8.4, -3.6], [3.6, 8.4]]);
    pl(3, 4720, 4880, [[-12, -7.6], [7.6, 12]]);
    pl(4, 6920, 7080, [[-8, -3.6], [3.6, 8]]);
    pl(5, 9420, 9580, [[-7.4, -3.6], [3.6, 8]]);
    const bufs = TZ.map((z) => ({ x: -5, z, dir: -1 }));
    const segs = [];
    const base = [[-100, 6000, 110], [6000, 30000, 100]];
    if (kind === "main") {
        add([[6000, -2], [9000, -2], [13200, -2], [13500, 0]]);
        add([[6000, 2], [13200, 2], [13500, 0]]);
        add([[9150, -9], [9700, -9], [10600, -70]]);
        add([[13500, 0], [15150, 0]]);
        add(loopPts(15500, -1));
        add(loopPts(15500, 1));
        add([[15850, 0], [17650, 0]]);
        add(loopPts(18000, -1));
        add(loopPts(18000, 1));
        add([[18350, 0], [20100, 0]]);
        add([[20100, 0], [20250, -2.2], [20503, -2.2]]);
        add([[20100, 0], [20250, 2.2], [20503, 2.2]]);
        pl(6, 11920, 12080, [[-8, -3.6], [3.6, 8]]);
        pl(7, 15420, 15580, [[-8, -3.6], [3.6, 8]]);
        pl(8, 17920, 18080, [[-8, -3.6], [3.6, 8]]);
        pl(9, 20320, 20500, [[-8, -3.8], [3.8, 8]]);
        bufs.push({ x: 20503, z: -2.2, dir: 1 }, { x: 20503, z: 2.2, dir: 1 });
        segs.push({ a: 13500, b: 15150, res: -1 }, { a: 15850, b: 17650, res: -1 }, { a: 18350, b: 20100, res: -1 });
        base.push([13500, 30000, 85]);
        return { kind, edges: E, plats, seq: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], segs, bufs, xMin: -60, xMax: 20560, base, curves: CURVES_C.concat(CURVES_M), tunnels: TUN_M, xings: XING_C.concat(XING_M) };
    }
    add([[6000, -2], [9000, -2], [9700, -2], [10600, 62]]);
    add([[6000, 2], [9700, 2], [10600, 66]]);
    add([[9150, -9], [9700, -9], [10100, 0], [12150, 0]]);
    add(loopPts(12500, -1));
    add(loopPts(12500, 1));
    add([[12850, 0], [15003, 0]]);
    pl(10, 12420, 12580, [[-8, -3.6], [3.6, 8]]);
    pl(11, 14820, 14998, [[-6, -1.6], [1.6, 6]]);
    bufs.push({ x: 15003, z: 0, dir: 1 });
    segs.push({ a: 9600, b: 12150, res: -1 }, { a: 12850, b: 15000, res: -1 });
    base.push([9600, 30000, 75]);
    return { kind, edges: E, plats, seq: [0, 1, 2, 3, 4, 5, 10, 11], segs, bufs, xMin: -60, xMax: 15060, base, curves: CURVES_C.concat(CURVES_B), tunnels: TUN_B, xings: XING_C.concat(XING_B) };
}
function downPath(kind, quad) {
    const t = quad === "L" ? 0 : 2;
    const pre = joinP(P_TERM[t], quad === "L" ? P_DL : P_DR);
    if (kind === "main")
        return joinP(pre, [[6000, -2], [13200, -2], [13500, 0], [15150, 0]], loopPts(15500, -1), [[15850, 0], [17650, 0]], loopPts(18000, -1), [[18350, 0], [20100, 0], [20250, -2.2], [20503, -2.2]]);
    return joinP(pre, [[6000, -2], [9000, -2]], P_X, [[9150, -9], [9700, -9], [10100, 0], [12150, 0]], loopPts(12500, -1), [[12850, 0], [15003, 0]]);
}
function upPath(kind, quad) {
    const t = quad === "L" ? 6 : 4;
    const pre = joinP(P_TERM[t], quad === "L" ? P_UL : P_UR);
    if (kind === "main")
        return joinP(pre, [[6000, 2], [13200, 2], [13500, 0], [15150, 0]], loopPts(15500, 1), [[15850, 0], [17650, 0]], loopPts(18000, 1), [[18350, 0], [20100, 0], [20250, 2.2], [20503, 2.2]]);
    return joinP([[9150, -9], [9700, -9], [10100, 0], [12150, 0]], loopPts(12500, 1), [[12850, 0], [15003, 0]]);
}
function limitAt(route, path, x) {
    let lim = 120;
    for (const b of route.base)
        if (x >= b[0] && x < b[1])
            lim = b[2];
    const s = Math.abs(slopeOn(path, x));
    if (s > 0.03)
        lim = Math.min(lim, 45);
    else if (s > 0.004)
        lim = Math.min(lim, 55);
    if (x < 200)
        lim = Math.min(lim, 45);
    const cr = curveR(route, x);
    if (cr > 0)
        lim = Math.min(lim, curveLim(cr));
    return lim;
}
// ---- alignment (curves), tunnels, level crossings ----
const CURVES_C = [[2000, 2600, 600, 1], [5000, 5500, 800, -1], [7300, 7900, 500, 1]];
const CURVES_M = [[10400, 11300, 600, -1], [13700, 14700, 400, 1], [16200, 17200, 500, -1], [18600, 19200, 600, 1]];
const CURVES_B = [[10300, 11000, 300, -1], [13200, 13900, 400, 1]];
const TUN_M = [[10600, 11200, 7.6], [13900, 14800, 6.2], [16400, 17200, 6.2]];
const TUN_B = [[10700, 11400, 6.2], [13300, 14000, 6.2]];
const XING_C = [6500, 8300], XING_M = [12700, 19500], XING_B = [11800, 14550];
const LIMV = [45, 55, 65, 75, 80, 95];
function curveLim(R) { return R <= 300 ? 55 : R <= 400 ? 65 : R <= 500 ? 75 : R <= 600 ? 80 : 95; }
function curveR(route, s) { for (const c of route.curves)
    if (s >= c[0] && s <= c[1])
        return c[2]; return 0; }
let AL = { s0: -1e6, step: 2e6, X: new Float64Array([-1e6, 1e6]), Z: new Float64Array(2), P: new Float64Array(2) };
let TUNS = [];
const BEND = { on: false, ox: 0, oz: 0, rig: false, rs: 0, rn: 0, ax: 0, az: 0, rc: 1, rsn: 0 };
function setAlign(route) {
    const s0 = -400, s1 = route.xMax + 800, step = 5, n = Math.ceil((s1 - s0) / step) + 1;
    const X = new Float64Array(n), Z = new Float64Array(n), P = new Float64Array(n);
    let x = s0, z = 0, p = 0;
    for (let i = 0; i < n; i++) {
        X[i] = x;
        Z[i] = z;
        P[i] = p;
        const s = s0 + i * step + step / 2;
        let k = 0;
        for (const c of route.curves)
            if (s >= c[0] && s < c[1])
                k = c[3] / c[2];
        const pm = p + (k * step) / 2;
        x += step * Math.cos(pm);
        z += step * Math.sin(pm);
        p += k * step;
    }
    AL = { s0, step, X, Z, P };
    TUNS = route.tunnels;
}
function alAt(s) {
    const a = AL, n = a.X.length, f = (s - a.s0) / a.step;
    if (f <= 0) {
        const p = a.P[0], d = s - a.s0;
        return [a.X[0] + d * Math.cos(p), a.Z[0] + d * Math.sin(p), p];
    }
    if (f >= n - 1) {
        const p = a.P[n - 1], d = s - (a.s0 + (n - 1) * a.step);
        return [a.X[n - 1] + d * Math.cos(p), a.Z[n - 1] + d * Math.sin(p), p];
    }
    const i = Math.floor(f), t = f - i;
    return [a.X[i] + (a.X[i + 1] - a.X[i]) * t, a.Z[i] + (a.Z[i + 1] - a.Z[i]) * t, a.P[i] + (a.P[i + 1] - a.P[i]) * t];
}
function W(s, n) { const a = alAt(s); return [a[0] - n * Math.sin(a[2]), a[1] + n * Math.cos(a[2]), a[2]]; }
function projS(wx, wz) {
    const a = AL;
    let best = 0, bd = 1e18;
    for (let i = 0; i < a.X.length; i += 4) {
        const d = (a.X[i] - wx) ** 2 + (a.Z[i] - wz) ** 2;
        if (d < bd) {
            bd = d;
            best = i;
        }
    }
    for (let i = Math.max(0, best - 4); i <= Math.min(a.X.length - 1, best + 4); i++) {
        const d = (a.X[i] - wx) ** 2 + (a.Z[i] - wz) ** 2;
        if (d < bd) {
            bd = d;
            best = i;
        }
    }
    return [a.s0 + best * a.step, Math.sqrt(bd)];
}
function darkAt(s, n, y) { for (const t of TUNS)
    if (s > t[0] + 0.5 && s < t[1] - 0.5 && Math.abs(n) <= t[2] + 0.6 && y < 12)
        return true; return false; }
function tunAt(s) { for (const t of TUNS)
    if (s > t[0] && s < t[1])
        return t; return null; }
function xingUnits(route, c) {
    const zs = xingZs(route, c);
    const lo = Math.min(...zs), hi = Math.max(...zs);
    return [{ s: c + 4.2, n: lo - 3.0, side: 1 }, { s: c - 4.2, n: hi + 3.0, side: -1 }];
}
function xingZs(route, c) { const z = edgeAtX(route, c).filter((v) => Math.abs(v) < 30); return z.length ? z : [0]; }
// ================= WORLD GEOMETRY (chunks) =================
const CH = 250;
const SIGN_W = 2048, SIGN_H = 2048;
function signRect(i) { return [(i % 2) * 1024, Math.floor(i / 2) * 256, 1024, 256]; }
function suv(r, flip) {
    const u0 = r[0] / SIGN_W + 0.002, u1 = (r[0] + r[2]) / SIGN_W - 0.002, v0 = r[1] / SIGN_H + 0.002, v1 = (r[1] + r[3]) / SIGN_H - 0.002;
    return flip ? [u1, v0, u0, v0, u0, v1, u1, v1] : [u0, v0, u1, v0, u1, v1, u0, v1];
}
function drawSigns(ctx, route) {
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, SIGN_W, SIGN_H);
    const seq = route.seq;
    for (let k = 0; k < seq.length; k++) {
        const st = seq[k], r = signRect(st), s = STN[st];
        ctx.fillStyle = "#fbfbf8";
        ctx.fillRect(r[0], r[1], r[2], r[3]);
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = "#1a1a1a";
        ctx.font = "bold 40px " + JPF;
        fitText(ctx, s.kana, r[0] + 512, r[1] + 34, 700);
        ctx.font = "bold 112px " + JPF;
        fitText(ctx, s.name, r[0] + 512, r[1] + 108, 760);
        ctx.font = "bold 34px " + JPF;
        ctx.fillStyle = "#333";
        fitText(ctx, s.roma, r[0] + 512, r[1] + 170, 700);
        ctx.fillStyle = "#1f8a4c";
        ctx.fillRect(r[0], r[1] + 196, r[2], 60);
        ctx.fillStyle = "#1f8a4c";
        ctx.fillRect(r[0] + 40, r[1] + 20, 120, 44);
        ctx.fillStyle = "#fff";
        ctx.font = "bold 30px " + JPF;
        fitText(ctx, "SK" + String(k + 1).padStart(2, "0"), r[0] + 100, r[1] + 43, 110);
        const prev = k > 0 ? STN[seq[k - 1]].name : "", next = k < seq.length - 1 ? STN[seq[k + 1]].name : "";
        ctx.font = "bold 36px " + JPF;
        ctx.fillStyle = "#fff";
        ctx.textAlign = "left";
        if (prev)
            ctx.fillText("◀ " + prev, r[0] + 24, r[1] + 227);
        ctx.textAlign = "right";
        if (next)
            ctx.fillText(next + " ▶", r[0] + 1000, r[1] + 227);
        if (st === 5 && route.kind === "main") {
            ctx.textAlign = "right";
            ctx.font = "bold 24px " + JPF;
            ctx.fillStyle = "#e8f5ec";
            ctx.fillText("（支線 学園前方面は乗換）", r[0] + 820, r[1] + 227);
        }
    }
    for (let i = 0; i < LIMV.length; i++) {
        const r = limRect(LIMV[i]);
        ctx.fillStyle = "#111";
        ctx.fillRect(r[0], r[1], r[2], r[3]);
        ctx.fillStyle = "#fafafa";
        ctx.fillRect(r[0] + 12, r[1] + 12, r[2] - 24, r[3] - 24);
        ctx.fillStyle = "#111";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.font = "bold 34px " + JPF;
        ctx.fillText("曲線", r[0] + 128, r[1] + 48);
        ctx.font = "bold 130px " + JPF;
        fitText(ctx, String(LIMV[i]), r[0] + 128, r[1] + 148, 210);
    }
    // generic boards
    let r = signRect(14);
    ctx.fillStyle = "#123a6b";
    ctx.fillRect(r[0], r[1], r[2], r[3]);
    ctx.fillStyle = "#fff";
    ctx.textAlign = "center";
    ctx.font = "bold 120px " + JPF;
    fitText(ctx, "桜ヶ丘電鉄", r[0] + 512, r[1] + 128, 900);
    r = signRect(15);
    ctx.fillStyle = "#f5f2e8";
    ctx.fillRect(r[0], r[1], r[2], r[3]);
    ctx.fillStyle = "#c62828";
    ctx.font = "bold 96px " + JPF;
    fitText(ctx, "止まれ　停止位置", r[0] + 512, r[1] + 128, 900);
}
function edgeAtX(route, x) {
    const zs = [];
    for (const e of route.edges) {
        const p = e.pts;
        if (x >= p[0][0] && x <= p[p.length - 1][0])
            zs.push(zOn(p, x));
    }
    return zs;
}
function bandAt(w, x) {
    let lo = 1e9, hi = -1e9;
    for (const z of edgeAtX(w.route, x)) {
        lo = Math.min(lo, z);
        hi = Math.max(hi, z);
    }
    for (const p of w.route.plats)
        if (x >= p.x0 - 40 && x <= p.x1 + 40) {
            lo = Math.min(lo, p.z0);
            hi = Math.max(hi, p.z1);
        }
    if (x < 0 && x > -80) {
        lo = Math.min(lo, -30);
        hi = Math.max(hi, 30);
    }
    if (lo > hi) {
        lo = 0;
        hi = 0;
    }
    return [lo, hi];
}
function lbox(g, xa, za, xb, zb, d0, d1, y0, y1) {
    g.hexa([[xa, y0, za + d0], [xb, y0, zb + d0], [xb, y0, zb + d1], [xa, y0, za + d1], [xa, y1, za + d0], [xb, y1, zb + d0], [xb, y1, zb + d1], [xa, y1, za + d1]]);
}
function person(g, x, z, rnd) {
    const cols = ["#2b2f3a", "#3d4a5c", "#5a3d3d", "#e8e4dc", "#6b7a52", "#24324a", "#8a6d4b", "#b04a4a", "#d9d2c0", "#33363b"];
    const h = 1.5 + rnd() * 0.3, y0 = 1.1;
    g.set(cols[Math.floor(rnd() * 3)], 0.1);
    g.box(x - 0.13, y0, z - 0.1, x - 0.02, y0 + h * 0.47, z + 0.1);
    g.box(x + 0.02, y0, z - 0.1, x + 0.13, y0 + h * 0.47, z + 0.1);
    g.set(cols[Math.floor(rnd() * cols.length)], 0.15);
    g.box(x - 0.2, y0 + h * 0.47, z - 0.13, x + 0.2, y0 + h * 0.84, z + 0.13);
    g.set("#e0b896", 0.1);
    g.box(x - 0.1, y0 + h * 0.85, z - 0.1, x + 0.1, y0 + h, z + 0.1);
    g.set(rnd() < 0.7 ? "#1d1a18" : "#6b4a2e", 0.1);
    g.box(x - 0.11, y0 + h * 0.95, z - 0.11, x + 0.11, y0 + h + 0.03, z + 0.11);
}
function tree(g, x, z, h, r, rnd) {
    g.set("#5b4632", 0.1);
    g.tube([x, -0.66, z], [x, -0.66 + h, z], 0.16 + r * 0.04, 5, false);
    g.set([0.15 + rnd() * 0.1, 0.3 + rnd() * 0.14, 0.12 + rnd() * 0.06], 0.1);
    const old = g.xf.M;
    g.xf.M = mmul(old, mT(x, -0.66 + h * 0.75, z));
    g.lathe([[0, -0.1], [r * 0.85, r * 0.35], [r, r * 0.9], [r * 0.7, r * 1.5], [0, r * 1.9]], 7);
    g.xf.M = old;
}
function hill(g, x, z, r, h, c) {
    const old = g.xf.M;
    g.xf.M = mmul(old, mT(x, -0.7, z));
    g.set(c, 0.02);
    g.lathe([[r, 0], [r * 0.72, h * 0.45], [r * 0.38, h * 0.85], [0, h]], 9);
    g.xf.M = old;
}
function rigid(s, n) { const w = W(s, n); BEND.rig = true; BEND.rs = s; BEND.rn = n; BEND.ax = w[0]; BEND.az = w[1]; BEND.rc = Math.cos(w[2]); BEND.rsn = Math.sin(w[2]); }
function unrigid() { BEND.rig = false; }
function limRect(v) { const i = Math.max(0, LIMV.indexOf(v)); const r = signRect(12 + Math.floor(i / 4)); return [r[0] + (i % 4) * 256, r[1], 256, 256]; }
function xUnitStatic(g, u) {
    const s = u.s, n = u.n, away = -u.side;
    g.set("#9b9b95", 0.2);
    g.box(s - 0.35, -0.7, n - 0.35, s + 0.35, -0.5, n + 0.35);
    for (let y = -0.5, k = 0; y < 4.4; y += 0.4, k++) {
        g.set(k % 2 ? "#151515" : "#f2c200", 0.3, 0.1);
        g.box(s - 0.065, y, n - 0.065, s + 0.065, Math.min(4.4, y + 0.4), n + 0.065);
    }
    // X sign (踏切警標)
    for (const a of [0.62, -0.62]) {
        const ca = Math.cos(a), sa = Math.sin(a);
        for (let k = 0; k < 6; k++) {
            const t0 = -0.66 + k * 0.22, t1 = t0 + 0.22;
            g.set(k % 2 ? "#141414" : "#f5c400", 0.3);
            const P = (t, w, dn) => [s + t * ca - w * sa, 4.12 + t * sa + w * ca, n + dn];
            g.hexa([P(t0, -0.09, -0.02), P(t1, -0.09, -0.02), P(t1, -0.09, 0.02), P(t0, -0.09, 0.02), P(t0, 0.09, -0.02), P(t1, 0.09, -0.02), P(t1, 0.09, 0.02), P(t0, 0.09, 0.02)]);
        }
    }
    g.set("#2b2b2b", 0.3, 0.2);
    g.box(s - 0.06, 4.4, n - 0.06, s + 0.06, 4.55, n + 0.06);
    g.set("#777b80", 0.5, 0.5);
    g.tube([s, 4.55, n], [s, 4.75, n], 0.09, 10);
    // warning lights (警報灯)
    g.set("#151515", 0.3, 0.2);
    g.box(s - 0.55, 2.97, n - 0.035, s + 0.55, 3.05, n + 0.035);
    for (const k of [-1, 1]) {
        const cs = s + k * 0.42;
        g.set("#0d0d0d", 0.3);
        g.box(cs - 0.21, 2.79, n - 0.05, cs + 0.21, 3.21, n + 0.05);
        g.set("#4a0e0b", 0.8, 0.1);
        g.box(cs - 0.12, 2.88, n - 0.07, cs + 0.12, 3.12, n + 0.07);
        g.set("#0d0d0d", 0.3);
        for (const sd of [-1, 1])
            g.box(cs - 0.15, 3.14, Math.min(n + sd * 0.07, n + sd * 0.32), cs + 0.15, 3.17, Math.max(n + sd * 0.07, n + sd * 0.32));
    }
    // direction indicator (方向指示器)
    g.set("#111", 0.3);
    g.box(s - 0.26, 2.42, n - 0.06, s + 0.26, 2.72, n + 0.06);
    g.set("#3a3216", 0.5);
    g.box(s - 0.22, 2.5, n - 0.065, s + 0.22, 2.64, n + 0.065);
    // gate machine (遮断機)
    g.set("#f2c200", 0.3, 0.1);
    g.box(s - 0.24, -0.5, n + away * 0.12 - 0.2, s + 0.24, 1.2, n + away * 0.12 + 0.2);
    g.set("#151515", 0.3);
    g.box(s - 0.25, 0.4, n + away * 0.12 - 0.21, s + 0.25, 0.6, n + away * 0.12 + 0.21);
    g.set("#2a2a2a", 0.4, 0.4);
    g.tube([s, 0.95, n + away * 0.3], [s, 0.95, n + away * 0.5], 0.06, 8);
}
function buildChunk(w, ci, g, lab) {
    const x0 = ci * CH, x1 = x0 + CH, route = w.route;
    g.xf.M = ident();
    const rnd = rng(ci * 7919 + (route.kind === "main" ? 11 : 23));
    const inT = (s, pad) => route.tunnels.some((t) => s > t[0] - pad && s < t[1] + pad);
    // roadbed band
    for (let xx = x0; xx < x1; xx += 10) {
        const b0 = bandAt(w, xx), b1 = bandAt(w, xx + 10);
        if (b0[1] - b0[0] > 60 || b1[1] - b1[0] > 60)
            continue;
        g.set("#8a8478", 0.05);
        g.quad([xx, -0.69, b0[0] - 4.5], [xx + 10, -0.69, b1[0] - 4.5], [xx + 10, -0.69, b1[1] + 4.5], [xx, -0.69, b0[1] + 4.5]);
    }
    // tracks
    route.edges.forEach((e, ei) => {
        const p = e.pts;
        if (p[p.length - 1][0] < x0 || p[0][0] > x1)
            return;
        const q0 = cut(p, Math.max(x0, p[0][0]), Math.min(x1, p[p.length - 1][0]));
        const q = [];
        for (let i = 0; i < q0.length - 1; i++) {
            const a = q0[i], b = q0[i + 1], nseg = Math.max(1, Math.ceil((b[0] - a[0]) / 10));
            for (let k = 0; k < nseg; k++)
                q.push([a[0] + ((b[0] - a[0]) * k) / nseg, a[1] + ((b[1] - a[1]) * k) / nseg]);
        }
        if (q0.length)
            q.push(q0[q0.length - 1]);
        const ey = ei * 0.0015;
        for (let i = 0; i < q.length - 1; i++) {
            const xa = q[i][0], za = q[i][1], xb = q[i + 1][0], zb = q[i + 1][1];
            if (xb - xa < 0.01)
                continue;
            const cb = (k) => { const h = hsh(Math.floor(xa) + k, ei); const v = 0.45 + h * 0.12; return [v + 0.02, v, v - 0.03]; };
            g.qc([xa, -0.21 + ey, za - 1.75], [xb, -0.21 + ey, zb - 1.75], [xb, -0.21 + ey, zb + 1.75], [xa, -0.21 + ey, za + 1.75], cb(0), cb(1), cb(2), cb(3));
            g.qc([xa, -0.21 + ey, za + 1.75], [xb, -0.21 + ey, zb + 1.75], [xb, -0.66, zb + 2.9], [xa, -0.66, za + 2.9], cb(4), cb(5), cb(6), cb(7));
            g.qc([xa, -0.21 + ey, za - 1.75], [xb, -0.21 + ey, zb - 1.75], [xb, -0.66, zb - 2.9], [xa, -0.66, za - 2.9], cb(8), cb(9), cb(10), cb(11));
            for (const s of [-0.566, 0.566]) {
                g.set("#5e4c3e", 0.25, 0.3);
                lbox(g, xa, za, xb, zb, s - 0.065, s + 0.065, -0.15, -0.137);
                lbox(g, xa, za, xb, zb, s - 0.009, s + 0.009, -0.137, -0.045);
                g.set("#6e5a4a", 0.3, 0.3);
                lbox(g, xa, za, xb, zb, s - 0.032, s + 0.032, -0.045, -0.004);
                g.set("#d9dcdf", 1.0, 0.95);
                g.quad([xa, -0.003, za + s - 0.03], [xb, -0.003, zb + s - 0.03], [xb, -0.003, zb + s + 0.03], [xa, -0.003, za + s + 0.03]);
            }
            g.set("#6b5443", 0.6, 0.7);
            lbox(g, xa, za, xb, zb, -0.007, 0.007, 5.02, 5.034);
            lbox(g, xa, za, xb, zb, -0.008, 0.008, 5.94, 5.956);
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
        if (inT(x, 2))
            continue;
        const zs = edgeAtX(route, x);
        if (!zs.length)
            continue;
        const lo = Math.min(...zs) - 3.3, hi = Math.max(...zs) + 3.3;
        if (hi - lo > 60)
            continue;
        g.set("#9b9b95", 0.2, 0.1);
        for (const z of [lo, hi])
            g.box(x - 0.45, -0.66, z - 0.45, x + 0.45, -0.3, z + 0.45);
        g.set("#7d8288", 0.4, 0.5);
        for (const z of [lo, hi]) {
            g.box(x - 0.13, -0.3, z - 0.13, x + 0.13, 7.5, z + 0.13);
        }
        g.box(x - 0.08, 7.0, lo, x + 0.08, 7.12, hi);
        g.box(x - 0.08, 7.45, lo, x + 0.08, 7.55, hi);
        for (let z = lo; z < hi; z += 0.9)
            g.tube([x, 7.06, z], [x, 7.5, z + 0.45], 0.015, 4, false);
        g.set("#8d9298", 0.5, 0.6);
        for (const z of zs) {
            g.tube([x, 7.0, z], [x, 5.956, z], 0.012, 4, false);
            g.set("#7a4b2e", 0.4, 0.1);
            g.tube([x, 6.9, z], [x, 6.6, z], 0.05, 6);
            g.set("#8d9298", 0.5, 0.6);
        }
    }
    // tunnel catenary hangers
    for (let x = Math.ceil(x0 / 50) * 50; x < x1; x += 50) {
        if (!inT(x, -1))
            continue;
        for (const z of edgeAtX(route, x)) {
            g.set("#6f7378", 0.4, 0.4);
            g.box(x - 0.05, 5.9, z - 0.6, x + 0.05, 7.4, z - 0.5);
            g.box(x - 0.05, 5.95, z - 0.6, x + 0.05, 6.0, z + 0.1);
        }
    }
    // platforms
    for (const p of route.plats) {
        if (p.x1 < x0 || p.x0 > x1)
            continue;
        const a = Math.max(p.x0, x0), b = Math.min(p.x1, x1), xm = (p.x0 + p.x1) / 2;
        const trk0 = edgeAtX(route, xm).some((z) => Math.abs(z - (p.z0 - 1.6)) < 0.45 || Math.abs(z - (p.z0 - 1.8)) < 0.3);
        const trk1 = edgeAtX(route, xm).some((z) => Math.abs(z - (p.z1 + 1.6)) < 0.45 || Math.abs(z - (p.z1 + 1.8)) < 0.3);
        const zc = (p.z0 + p.z1) / 2, cl = p.x0 + 25, cr = p.x1 - 20;
        for (let sa = a; sa < b - 0.01; sa += 10) {
            const sb = Math.min(b, sa + 10);
            g.set("#a9a59c", 0.1);
            g.box(sa, -0.66, p.z0 + 0.15, sb, 1.05, p.z1 - 0.15);
            g.set("#b8b4aa", 0.12);
            g.box(sa, 1.05, p.z0, sb, 1.1, p.z1);
            for (const sd of [0, 1]) {
                const z = sd ? p.z1 : p.z0, inw = sd ? -1 : 1, has = sd ? trk1 : trk0;
                if (has) {
                    g.set("#5f5c57", 0.1);
                    g.box(sa, -0.66, z - 0.02, sb, 1.05, z + 0.02);
                    g.set("#f2f2ee", 0.2);
                    g.box(sa, 1.1, Math.min(z + inw * 0.02, z + inw * 0.1), sb, 1.104, Math.max(z + inw * 0.02, z + inw * 0.1));
                    g.set("#e8c21c", 0.2);
                    g.box(sa, 1.1, Math.min(z + inw * 0.8, z + inw * 1.1), sb, 1.106, Math.max(z + inw * 0.8, z + inw * 1.1));
                }
                else {
                    g.set("#c8ccd0", 0.5, 0.6);
                    g.box(sa, 1.1, z + inw * 0.1 - 0.02, sb, 2.2, z + inw * 0.1 + 0.02);
                }
            }
            if (p.canopy) {
                const ca = Math.max(sa, cl), cb2 = Math.min(sb, cr);
                if (cb2 > ca) {
                    g.set("#5d6670", 0.3, 0.4);
                    g.box(ca, 4.3, p.z0 - 0.3, cb2, 4.45, p.z1 + 0.3);
                    g.set("#e8e8e4", 0.1, 0, 4);
                    g.box(ca, 4.22, p.z0 - 0.2, cb2, 4.3, p.z1 + 0.2);
                    g.set("#ffffff", 0.1, 0, 4, 0.9);
                    g.box(ca, 4.18, zc - 0.08, cb2, 4.22, zc + 0.08);
                }
            }
        }
        if (p.canopy)
            for (let x = Math.ceil(Math.max(a, cl) / 10) * 10; x < Math.min(b, cr); x += 10) {
                g.set("#6f7780", 0.4, 0.5);
                g.box(x - 0.15, 1.1, zc - 0.15, x + 0.15, 4.25, zc + 0.15);
            }
        for (let x = Math.ceil(a / 40) * 40 + 15; x < b - 5; x += 40) {
            if (x < p.x0 + 8 || x > p.x1 - 8)
                continue;
            g.set("#3b3f44", 0.3, 0.3);
            g.box(x - 1.05, 1.1, zc - 0.05, x - 0.95, 3.3, zc + 0.05);
            g.box(x + 0.95, 1.1, zc - 0.05, x + 1.05, 3.3, zc + 0.05);
            g.box(x - 1.05, 2.48, zc - 0.04, x + 1.05, 3.3, zc + 0.04);
            const r = signRect(p.st);
            lab.set("#ffffff", 0.2, 0, 0, 0.35);
            lab.quad([x - 1.0, 3.25, zc + 0.045], [x + 1.0, 3.25, zc + 0.045], [x + 1.0, 2.52, zc + 0.045], [x - 1.0, 2.52, zc + 0.045], suv(r, false));
            lab.quad([x - 1.0, 3.25, zc - 0.045], [x + 1.0, 3.25, zc - 0.045], [x + 1.0, 2.52, zc - 0.045], [x - 1.0, 2.52, zc - 0.045], suv(r, true));
            g.set("#7c3b2e", 0.3);
            g.box(x + 6, 1.1, zc - 0.25, x + 8, 1.55, zc + 0.25);
            g.set(rnd() < 0.5 ? "#c6282b" : "#2b6cc6", 0.4, 0.2);
            if (p.z1 - p.z0 > 4.5)
                g.box(x + 12, 1.1, zc - 0.4, x + 13, 2.9, zc + 0.4);
        }
        const n = Math.floor((b - a) / 7);
        for (let i = 0; i < n; i++) {
            const x = a + rnd() * (b - a);
            if (x < p.x0 + 8 || x > p.x1 - 6)
                continue;
            person(g, x, p.z0 + 1.6 + rnd() * (p.z1 - p.z0 - 3.2), rnd);
        }
    }
    // buffers
    for (const bf of route.bufs) {
        if (bf.x < x0 || bf.x >= x1)
            continue;
        const x = bf.x;
        g.set("#c23b2e", 0.4, 0.2);
        g.box(x - 0.15, -0.15, bf.z - 1.2, x + 0.15, 1.3, bf.z + 1.2);
        g.set("#f2f2ee", 0.3);
        for (let k = -1; k <= 1; k++)
            g.box(x - 0.16, 0.7, bf.z + k * 0.75 - 0.15, x + 0.16, 1.0, bf.z + k * 0.75 + 0.15);
        g.set("#ff3020", 1, 0, 0, 1.6);
        g.box(x - 0.17 * bf.dir, 1.35, bf.z - 0.12, x, 1.6, bf.z + 0.12);
    }
    const term = (bx, dir, zw, st) => {
        if (bx + 60 < x0 || bx - 60 > x1)
            return;
        const xa = dir < 0 ? bx - 30 : bx, xb = dir < 0 ? bx : bx + 30;
        g.set("#b5b1a8", 0.1);
        g.box(xa, -0.66, -zw, xb, 1.1, zw);
        g.set("#c2beb4", 0.1);
        g.box(xa, 1.1, -zw, xb, 1.12, zw);
        const ba = dir < 0 ? bx - 70 : bx + 30, bb = dir < 0 ? bx - 30 : bx + 70;
        g.set("#d8d4cb", 0.15);
        g.box(ba, -0.66, -zw - 8, bb, 14, zw + 8);
        g.set("#33414d", 0.8, 0.2);
        for (let y = 2; y < 13; y += 3.4) {
            const fx = dir < 0 ? bb + 0.03 : ba - 0.03;
            g.box(Math.min(fx, dir < 0 ? bb : ba), y, -zw - 6, Math.max(fx, dir < 0 ? bb : ba), y + 2.2, zw + 6);
        }
        g.set("#5d6670", 0.3, 0.4);
        g.box(xa, 6.5, -zw, xb, 6.8, zw);
        for (let z = -zw + 2; z < zw; z += 6) {
            g.set("#6f7780", 0.4, 0.5);
            g.box((xa + xb) / 2 - 0.2, 1.1, z - 0.2, (xa + xb) / 2 + 0.2, 6.5, z + 0.2);
        }
        const fx = dir < 0 ? bb + 0.06 : ba - 0.06, r = signRect(st);
        lab.set("#ffffff", 0.2, 0, 0, 0.4);
        if (dir < 0)
            lab.quad([fx, 13.2, -14], [fx, 13.2, 14], [fx, 6.2, 14], [fx, 6.2, -14], suv(r, true));
        else
            lab.quad([fx, 13.2, 14], [fx, 13.2, -14], [fx, 6.2, -14], [fx, 6.2, 14], suv(r, true));
    };
    term(-5, -1, 27, 0);
    if (route.kind === "main")
        term(20503, 1, 10, 9);
    else
        term(15003, 1, 8, 11);
    for (const s of w.sigs) {
        if (s.x < x0 || s.x >= x1)
            continue;
        const x = s.x, z = s.z;
        g.set("#8a8f95", 0.4, 0.5);
        g.box(x - 0.08, -0.66, z - 0.08, x + 0.08, 4.4, z + 0.08);
        g.set("#1b1c1e", 0.3, 0.2);
        g.box(x - 0.2, 3.0, z - 0.28, x - 0.08, 4.6, z + 0.28);
        g.set("#0e0e0f", 0.3, 0.1);
        g.box(x - 0.32, 3.1, z - 0.42, x - 0.2, 4.5, z + 0.42);
        for (let k = 0; k < 3; k++) {
            g.set("#262626", 0.6, 0.1);
            g.box(x - 0.34, 3.32 + k * 0.45 - 0.12, z - 0.12, x - 0.32, 3.32 + k * 0.45 + 0.12, z + 0.12);
            g.set("#111", 0.3);
            g.box(x - 0.5, 3.32 + k * 0.45 + 0.13, z - 0.15, x - 0.32, 3.32 + k * 0.45 + 0.16, z + 0.15);
        }
        g.set("#f2f2ee", 0.2);
        g.box(x - 0.05, 2.2, z - 0.25, x + 0.05, 2.6, z + 0.25);
    }
    // curve speed limit signs (速度制限標識)
    for (const c of route.curves) {
        const sx = c[0] - 60;
        if (sx < x0 || sx >= x1)
            continue;
        const zs = edgeAtX(route, sx);
        if (!zs.length)
            continue;
        const z = Math.min(...zs) - 2.4, v = curveLim(c[2]);
        g.set("#8a8f95", 0.4, 0.5);
        g.box(sx - 0.04, -0.66, z - 0.04, sx + 0.04, 2.6, z + 0.04);
        g.set("#222", 0.3);
        g.box(sx + 0.01, 2.0, z - 0.37, sx + 0.04, 2.76, z + 0.37);
        lab.set("#ffffff", 0.2, 0, 0, 0.25);
        lab.quad([sx, 2.73, z - 0.34], [sx, 2.73, z + 0.34], [sx, 2.03, z + 0.34], [sx, 2.03, z - 0.34], suv(limRect(v), false));
    }
    // tunnels
    for (const t of route.tunnels) {
        const a = Math.max(t[0], x0), b = Math.min(t[1], x1);
        const hw = t[2];
        const ring = [[-hw, -0.66]];
        for (let k = 0; k <= 12; k++) {
            const th = Math.PI - (k * Math.PI) / 12;
            ring.push([hw * Math.cos(th), 4.2 + 3.6 * Math.sin(th)]);
        }
        ring.push([hw, -0.66]);
        const mp = [[-hw - 55, -0.7], [-hw - 20, 16], [hw + 20, 16], [hw + 55, -0.7]];
        for (let s = a; s < b - 0.01; s += 10) {
            const s2 = Math.min(b, s + 10);
            for (let i = 0; i < ring.length - 1; i++) {
                const p = ring[i], q = ring[i + 1];
                g.set(i === 0 || i === ring.length - 2 ? "#6b6862" : "#7a7770", 0.1);
                g.quad([s, p[1], p[0]], [s2, p[1], p[0]], [s2, q[1], q[0]], [s, q[1], q[0]]);
            }
            for (let i = 0; i < 3; i++) {
                const p = mp[i], q = mp[i + 1];
                g.set(i === 1 ? "#4c6a33" : "#587238", 0.05);
                g.quad([s, p[1], p[0]], [s2, p[1], p[0]], [s2, q[1], q[0]], [s, q[1], q[0]]);
            }
            g.set("#55534e", 0.05);
            g.quad([s, -0.675, -hw], [s2, -0.675, -hw], [s2, -0.675, hw], [s, -0.675, hw]);
            g.set("#85827a", 0.1);
            g.box(s, -0.66, -hw, s2, 0.25, -hw + 0.9);
            g.box(s, -0.66, hw - 0.9, s2, 0.25, hw);
        }
        for (let s = Math.ceil(a / 25) * 25; s < b; s += 25)
            for (const sd of [-1, 1]) {
                g.set("#fff2c8", 0.2, 0, 0, 2.4);
                g.box(s - 0.5, 4.0, sd * (hw - 0.04) - 0.06, s + 0.5, 4.14, sd * (hw - 0.04) + 0.06);
            }
        for (const ps of [t[0], t[1]]) {
            if (ps < x0 || ps >= x1)
                continue;
            const dir = ps === t[0] ? -1 : 1, so = ps + dir * 1.4, sa = Math.min(ps, so), sb = Math.max(ps, so);
            g.set("#b0aca2", 0.15);
            for (let i = 1; i < ring.length - 2; i++) {
                const p = ring[i], q = ring[i + 1];
                g.quad([so, p[1], p[0]], [so, q[1], q[0]], [so, 10.6, q[0]], [so, 10.6, p[0]]);
                g.quad([ps, p[1], p[0]], [so, p[1], p[0]], [so, q[1], q[0]], [ps, q[1], q[0]]);
            }
            g.box(sa, -0.66, -hw - 3, sb, 10.6, -hw);
            g.box(sa, -0.66, hw, sb, 10.6, hw + 3);
            g.set("#98948a", 0.15);
            g.box(sa - 0.3, 10.6, -hw - 3.6, sb + 0.3, 11.4, hw + 3.6);
            g.set("#4c6a33", 0.05);
            g.quad([ps, -0.7, -hw - 55], [ps, -0.7, -hw - 3], [ps, 16, -hw - 3], [ps, 16, -hw - 20]);
            g.quad([ps, -0.7, hw + 55], [ps, -0.7, hw + 3], [ps, 16, hw + 3], [ps, 16, hw + 20]);
            g.quad([ps, 11.4, -hw - 3], [ps, 11.4, hw + 3], [ps, 16, hw + 3], [ps, 16, -hw - 3]);
        }
    }
    // level crossings (踏切)
    for (const c of route.xings) {
        if (c < x0 || c >= x1)
            continue;
        const zs = xingZs(route, c);
        const lo = Math.min(...zs), hi = Math.max(...zs);
        const pr = [[lo - 45, -0.66], [lo - 9, -0.66], [lo - 3.2, -0.035], [hi + 3.2, -0.035], [hi + 9, -0.66], [hi + 45, -0.66]];
        for (let i = 0; i < pr.length - 1; i++) {
            const p = pr[i], q = pr[i + 1];
            g.set("#3b3d40", 0.15);
            g.quad([c - 3, p[1], p[0]], [c + 3, p[1], p[0]], [c + 3, q[1], q[0]], [c - 3, q[1], q[0]]);
        }
        for (const z of zs) {
            g.set("#2a2b2d", 0.25);
            g.box(c - 3, -0.04, z - 0.5, c + 3, -0.012, z + 0.5);
            g.box(c - 3, -0.04, z + 0.64, c + 3, -0.012, z + 1.5);
            g.box(c - 3, -0.04, z - 1.5, c + 3, -0.012, z - 0.64);
        }
        g.set("#ecebe6", 0.2);
        for (const sd of [-1, 1]) {
            const za = sd < 0 ? lo - 40 : hi + 9, zb = sd < 0 ? lo - 9 : hi + 40;
            g.box(c - 2.9, -0.66, za, c - 2.78, -0.645, zb);
            g.box(c + 2.78, -0.66, za, c + 2.9, -0.645, zb);
            g.box(c - 0.06, -0.66, za, c + 0.06, -0.645, zb);
        }
        g.box(c, -0.66, lo - 12.3, c + 2.8, -0.645, lo - 11.9);
        g.box(c - 2.8, -0.66, hi + 11.9, c, -0.645, hi + 12.3);
        g.set("#d5d8dc", 0.5, 0.5);
        for (const sd of [-1, 1])
            for (const n of [lo - 3.4, hi + 3.4]) {
                const a0 = c + sd * 3.2, a1 = c + sd * 9;
                g.box(Math.min(a0, a1), 0.45, n - 0.025, Math.max(a0, a1), 0.5, n + 0.025);
                g.box(Math.min(a0, a1), 0.1, n - 0.02, Math.max(a0, a1), 0.14, n + 0.02);
                for (let k = 0; k <= 4; k++) {
                    const sx = a0 + (a1 - a0) * k / 4;
                    g.box(sx - 0.03, -0.66, n - 0.03, sx + 0.03, 0.5, n + 0.03);
                }
            }
        for (const u of xingUnits(route, c))
            xUnitStatic(g, u);
    }
    // scenery (rigid placement)
    const rural = route.kind === "main" ? x0 > 12500 : x0 > 9800;
    const WC = ["#e9e3d5", "#d9d2c4", "#c8c1b3", "#efebe2", "#c3cad0", "#e4d8c6"], RC = ["#4b4f58", "#6b3a2c", "#3e5566", "#5a5f63", "#2f3b45"];
    const blocked = (x, z) => inT(x, 70) && Math.abs(z) < 80 || route.xings.some((c) => Math.abs(c - x) < 14);
    const nb = rural ? 7 : 22;
    for (let i = 0; i < nb; i++) {
        const x = x0 + rnd() * CH, side = rnd() < 0.5 ? -1 : 1, bd = bandAt(w, x);
        if (bd[1] - bd[0] > 70 && rnd() < 0.7)
            continue;
        const z = side < 0 ? bd[0] - 14 - rnd() * 110 : bd[1] + 14 + rnd() * 110;
        const ap = !rural && rnd() < 0.25, w1 = 18 + rnd() * 18, fl = 3 + Math.floor(rnd() * (x0 < 3000 ? 9 : 4)), hw2 = 7 + rnd() * 4, hd = 6 + rnd() * 3, hh = rnd() < 0.7 ? 5.6 : 3.4, wc = WC[Math.floor(rnd() * WC.length)], rc = RC[Math.floor(rnd() * RC.length)];
        if (blocked(x, z))
            continue;
        rigid(x, z);
        if (ap)
            apartment(g, x, z + side * 8, w1, 10, fl, -side);
        else
            house(g, x, z, hw2, hd, hh, wc, rc);
        unrigid();
    }
    const nt = rural ? 30 : 10;
    for (let i = 0; i < nt; i++) {
        const x = x0 + rnd() * CH, side = rnd() < 0.5 ? -1 : 1, bd = bandAt(w, x);
        const z = side < 0 ? bd[0] - 8 - rnd() * 90 : bd[1] + 8 + rnd() * 90;
        const h = 1.8 + rnd() * 2.5, r = 1.3 + rnd() * 1.8;
        if (blocked(x, z)) {
            rnd();
            rnd();
            rnd();
            continue;
        }
        rigid(x, z);
        tree(g, x, z, h, r, rnd);
        unrigid();
    }
    const hillAt = (x, z, r, h, c) => { const wp = W(x, z); if (projS(wp[0], wp[1])[1] < r + 40)
        return; rigid(x, z); hill(g, x, z, r, h, c); unrigid(); };
    if (rural) {
        for (let i = 0; i < 3; i++) {
            const side = rnd() < 0.5 ? -1 : 1;
            const x = x0 + rnd() * CH, z = side * (260 + rnd() * 260), r = 90 + rnd() * 120, h = 40 + rnd() * 80;
            hillAt(x, z, r, h, [0.2 + rnd() * 0.06, 0.32 + rnd() * 0.08, 0.18]);
        }
        for (let i = 0; i < 6; i++) {
            const x = x0 + rnd() * (CH - 30), side = rnd() < 0.5 ? -1 : 1, bd = bandAt(w, x);
            const z = side < 0 ? bd[0] - 12 - rnd() * 60 : bd[1] + 12 + rnd() * 60;
            const col = rnd() < 0.5 ? "#7fa34a" : "#a9b84e";
            if (blocked(x, z))
                continue;
            rigid(x, z);
            g.set(col, 0.05);
            g.quad([x, -0.66, z], [x + 30, -0.66, z], [x + 30, -0.66, z + side * 22], [x, -0.66, z + side * 22]);
            unrigid();
        }
    }
    else if (ci % 3 === 0) {
        const side = rnd() < 0.5 ? -1 : 1;
        hillAt(x0 + rnd() * CH, side * (500 + rnd() * 200), 160, 60 + rnd() * 50, [0.24, 0.34, 0.22]);
    }
}
function toW(p, ox) { const o = W(ox, 0), w = W(ox + p[0], p[2]); return [w[0] - o[0], p[1], w[1] - o[1]]; }
const FRONT_OFF = 29.9;
const AR_S = new Float32Array([0.7, 0, 0, 0, 0, 0.5, 0, 0, 0, 0, 0.5, 0, 0, 0, 0, 1]);
function carPose(t, k, ox) {
    const off = [20, 0, -20][k];
    const xc = t.x - t.dir * FRONT_OFF + t.dir * off;
    const o = W(ox, 0), wf = W(xc + 6.9, zOn(t.path, xc + 6.9)), wr = W(xc - 6.9, zOn(t.path, xc - 6.9));
    let a = -Math.atan2(wf[1] - wr[1], wf[0] - wr[0]);
    if (t.dir < 0)
        a += Math.PI;
    return mmul(mT((wf[0] + wr[0]) / 2 - o[0], 0, (wf[1] + wr[1]) / 2 - o[1]), mRY(a));
}
class Renderer {
    constructor(cv) {
        this.cars = [];
        this.u = {};
        this.ud = {};
        this.us = {};
        this.signTex = null;
        this.chunks = new Map();
        this.world = null;
        this.atlases = new Map();
        this.shadows = true;
        this.frameN = 0;
        this.cv = cv;
        const opts = { antialias: true, alpha: false, powerPreference: "high-performance" };
        const gl0 = (cv.getContext("webgl", opts) ?? cv.getContext("experimental-webgl", opts));
        if (!gl0)
            throw new Error("このブラウザではWebGLを利用できません");
        const gl = gl0;
        this.gl = gl;
        const xf = { M: ident() };
        const defs = [{ cab: true, lead: true, mir: false, motor: false }, { cab: false, lead: false, mir: false, motor: true }, { cab: true, lead: false, mir: true, motor: false }];
        defs.forEach((c, i) => {
            const G = { st: new Geo(xf), gl: new Geo(xf), dL: new Geo(xf), dR: new Geo(xf), gL: new Geo(xf), gR: new Geo(xf), dLn: new Geo(xf), dRn: new Geo(xf), gLn: new Geo(xf), gRn: new Geo(xf), lab: new Geo(xf) };
            xf.M = c.mir ? mRY(Math.PI) : ident();
            buildCar(G, c.cab, c.lead, c.mir, i, c.motor);
            xf.M = ident();
            if (i === 1) {
                gangway(G.st, 10);
                gangway(G.st, -10);
            }
            this.cars.push({ st: this.mk(G.st.d), gl: this.mk(G.gl.d), dL: this.mk(G.dL.d), dR: this.mk(G.dR.d), gL: this.mk(G.gL.d), gR: this.mk(G.gR.d), dLn: this.mk(G.dLn.d), dRn: this.mk(G.dRn.d), gLn: this.mk(G.gLn.d), gRn: this.mk(G.gRn.d), lab: this.mk(G.lab.d) });
        });
        const wg = new Geo(xf);
        wheelset(wg);
        this.wheel = this.mk(wg.d);
        const lg = new Geo(xf);
        lg.set("#ffffff", 0.2, 0, 1, 3.0);
        lg.box(-0.37, -0.115, -0.115, -0.335, 0.115, 0.115);
        this.lamp = this.mk(lg.d);
        const gg = new Geo(xf);
        const gc = (x, z) => { const h = hsh(Math.floor(x / 25) + 5000, Math.floor(z / 25) + 5000); return [0.4 + h * 0.07, 0.5 + h * 0.08, 0.28 + h * 0.05]; };
        for (let zz = -3200; zz < 3200; zz += 100)
            for (let xx = -3200; xx < 3200; xx += 100)
                gg.qc([xx, -0.7, zz], [xx + 100, -0.7, zz], [xx + 100, -0.7, zz + 100], [xx, -0.7, zz + 100], gc(xx, zz), gc(xx + 100, zz), gc(xx + 100, zz + 100), gc(xx, zz + 100));
        this.ground = this.mk(gg.d);
        const ag = new Geo(xf);
        for (let k = 0; k < 14; k++) {
            ag.set(k % 2 ? "#141414" : "#f3c300", 0.35, 0.1);
            const x0 = 0.2 + k * 0.48;
            ag.box(x0, -0.045, -0.035, x0 + 0.48, 0.045, 0.035);
        }
        ag.set("#ff3b2a", 0.3, 0.1, 0, 0.5);
        ag.box(3.0, -0.05, -0.04, 3.12, 0.05, 0.04);
        ag.box(6.0, -0.05, -0.04, 6.12, 0.05, 0.04);
        ag.set("#2a2a2a", 0.4, 0.4);
        ag.box(-0.75, -0.11, -0.07, -0.25, 0.11, 0.07);
        ag.box(-0.25, -0.06, -0.05, 0.25, 0.06, 0.05);
        this.arm = this.mk(ag.d);
        const og = new Geo(xf);
        og.set("#ffffff", 0.2, 0, 1, 3.5);
        og.box(-0.105, -0.105, -0.075, 0.105, 0.105, 0.075);
        this.glow = this.mk(og.d);
        this.skyBuf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, this.skyBuf);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
        const shd = (type, s) => { const o = gl.createShader(type); if (!o)
            throw new Error("shader"); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS))
            throw new Error("shader: " + gl.getShaderInfoLog(o)); return o; };
        const prg = (vs, fs, at) => {
            const p = gl.createProgram();
            if (!p)
                throw new Error("program");
            gl.attachShader(p, shd(gl.VERTEX_SHADER, vs));
            gl.attachShader(p, shd(gl.FRAGMENT_SHADER, fs));
            at.forEach((a, i) => gl.bindAttribLocation(p, i, a));
            gl.linkProgram(p);
            if (!gl.getProgramParameter(p, gl.LINK_STATUS))
                throw new Error("link: " + gl.getProgramInfoLog(p));
            return p;
        };
        this.pMain = prg(VS_MAIN, FS_MAIN, ["aP", "aN", "aC", "aM", "aU"]);
        this.pDepth = prg(VS_DEPTH, FS_DEPTH, ["aP"]);
        this.pSky = prg(VS_SKY, FS_SKY, ["aP"]);
        for (const n of ["uVP", "uModel", "uCam", "uSun", "uSA", "uSB", "uLVP", "uSh", "uTex", "uUseTex", "uAlpha", "uShRes", "uFogD", "uDark", "uFogC"])
            this.u[n] = gl.getUniformLocation(this.pMain, n);
        for (const n of ["uVP", "uModel"])
            this.ud[n] = gl.getUniformLocation(this.pDepth, n);
        for (const n of ["uF", "uR", "uU", "uTx", "uTy", "uSun"])
            this.us[n] = gl.getUniformLocation(this.pSky, n);
        const maxT = Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE), gl.getParameter(gl.MAX_RENDERBUFFER_SIZE));
        this.SR = maxT >= 2048 ? 2048 : 1024;
        this.shTex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, this.shTex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, this.SR, this.SR, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        this.fbo = gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.shTex, 0);
        const rbo = gl.createRenderbuffer();
        gl.bindRenderbuffer(gl.RENDERBUFFER, rbo);
        gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, this.SR, this.SR);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rbo);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        for (let i = 0; i < 5; i++)
            gl.enableVertexAttribArray(i);
    }
    mk(d) {
        const gl = this.gl;
        const a = d instanceof Float32Array ? d : new Float32Array(d);
        const b = gl.createBuffer();
        if (!b)
            throw new Error("buffer");
        gl.bindBuffer(gl.ARRAY_BUFFER, b);
        gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW);
        return { buf: b, n: a.length / FL };
    }
    free(m) { this.gl.deleteBuffer(m.buf); }
    texFrom(c, old) {
        const gl = this.gl;
        const t = old ?? gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        return t;
    }
    setWorld(w) {
        for (const c of this.chunks.values()) {
            this.free(c.op);
            this.free(c.lab);
        }
        this.chunks.clear();
        this.world = w;
        const c = document.createElement("canvas");
        c.width = SIGN_W;
        c.height = SIGN_H;
        const ctx = c.getContext("2d");
        if (!ctx)
            throw new Error("2d");
        drawSigns(ctx, w.route);
        this.signTex = this.texFrom(c, this.signTex);
    }
    atlasFor(key, p) {
        const ex = this.atlases.get(key);
        if (ex)
            return ex;
        const c = document.createElement("canvas");
        c.width = AW;
        c.height = AH;
        const ctx = c.getContext("2d");
        if (!ctx)
            return null;
        drawAtlas(ctx, p);
        const t = this.texFrom(c, null);
        if (t)
            this.atlases.set(key, t);
        return t;
    }
    ensureChunks(cx, budget) {
        const w = this.world;
        if (!w)
            return 0;
        const lo = Math.floor((Math.max(w.route.xMin, cx - 450)) / CH), hi = Math.floor(Math.min(w.route.xMax + 200, cx + 1500) / CH);
        let made = 0;
        const want = [];
        for (let i = lo; i <= hi; i++)
            if (!this.chunks.has(i))
                want.push(i);
        want.sort((a, b) => Math.abs(a * CH + CH / 2 - cx) - Math.abs(b * CH + CH / 2 - cx));
        for (const ci of want) {
            if (made >= budget)
                break;
            const xf = { M: ident() };
            const g = new Geo(xf), lab = new Geo(xf);
            const wo = W(ci * CH, 0);
            BEND.on = true;
            BEND.rig = false;
            BEND.ox = wo[0];
            BEND.oz = wo[1];
            try {
                buildChunk(w, ci, g, lab);
            }
            finally {
                BEND.on = false;
                BEND.rig = false;
            }
            this.chunks.set(ci, { ci, op: this.mk(g.d), lab: this.mk(lab.d), wx: wo[0], wz: wo[1] });
            made++;
        }
        for (const [ci, c] of this.chunks)
            if (ci < lo - 2 || ci > hi + 2) {
                this.free(c.op);
                this.free(c.lab);
                this.chunks.delete(ci);
            }
        return want.length - made;
    }
    bindMesh(m) {
        const gl = this.gl;
        gl.bindBuffer(gl.ARRAY_BUFFER, m.buf);
        const S = FL * 4;
        gl.vertexAttribPointer(0, 3, gl.FLOAT, false, S, 0);
        gl.vertexAttribPointer(1, 3, gl.FLOAT, false, S, 12);
        gl.vertexAttribPointer(2, 3, gl.FLOAT, false, S, 24);
        gl.vertexAttribPointer(3, 4, gl.FLOAT, false, S, 36);
        gl.vertexAttribPointer(4, 2, gl.FLOAT, false, S, 52);
    }
    render(cam, ox, trains, lamps, focus, xings = []) {
        const gl = this.gl, cv = this.cv, u = this.u;
        const w = cv.width, h = cv.height;
        if (w < 2 || h < 2)
            return;
        const asp = w / h;
        this.frameN++;
        const sun = norm3([0.45, 0.78, 0.5]);
        const fc = [Math.round(focus[0] / 4) * 4, 0, Math.round(focus[2] / 4) * 4];
        const lightVP = mmul(mOrtho(-48, 48, -48, 48, 10, 320), mLook(add3(fc, sc3(sun, 160)), fc, [0, 1, 0]));
        const O = W(ox, 0);
        const items = [];
        for (const t of trains) {
            const tw = W(t.x, zOn(t.path, t.x));
            const camd = Math.hypot(tw[0] - O[0] - cam.eye[0], tw[1] - O[1] - cam.eye[2]);
            if (camd > 1700)
                continue;
            for (let k = 0; k < 3; k++) {
                const cm = this.cars[k], M = carPose(t, k, ox);
                const xk = t.x - t.dir * FRONT_OFF + t.dir * [20, 0, -20][k], dk = darkAt(xk, 0, 1) ? 1 : 0;
                if (k === 0 && t.hideLead)
                    continue;
                const e = t.doorT * t.doorT * (3 - 2 * t.doorT);
                const pOpen = t.doorSide === 2 || t.doorSide * t.dir > 0, nOpen = t.doorSide === 2 || t.doorSide * t.dir < 0;
                const mL = mmul(M, mT(-e * 0.64, 0, 0)), mR = mmul(M, mT(e * 0.64, 0, 0));
                items.push({ m: cm.st, M, sa: t.band, sb: t.band2, tex: null, glass: false, dk });
                items.push({ m: cm.dL, M: pOpen ? mL : M, sa: t.band, sb: t.band2, tex: null, glass: false, dk }, { m: cm.dR, M: pOpen ? mR : M, sa: t.band, sb: t.band2, tex: null, glass: false, dk });
                items.push({ m: cm.dLn, M: nOpen ? mL : M, sa: t.band, sb: t.band2, tex: null, glass: false, dk }, { m: cm.dRn, M: nOpen ? mR : M, sa: t.band, sb: t.band2, tex: null, glass: false, dk });
                items.push({ m: cm.lab, M, sa: t.band, sb: t.band2, tex: t.atlas, glass: false, dk });
                items.push({ m: cm.gl, M, sa: t.band, sb: t.band2, tex: null, glass: true, dk });
                items.push({ m: cm.gL, M: pOpen ? mL : M, sa: t.band, sb: t.band2, tex: null, glass: true, dk }, { m: cm.gR, M: pOpen ? mR : M, sa: t.band, sb: t.band2, tex: null, glass: true, dk });
                items.push({ m: cm.gLn, M: nOpen ? mL : M, sa: t.band, sb: t.band2, tex: null, glass: true, dk }, { m: cm.gRn, M: nOpen ? mR : M, sa: t.band, sb: t.band2, tex: null, glass: true, dk });
                if (camd < 400) {
                    const ang = -t.dist / 0.43 * t.dir;
                    for (const bx of [-6.9, 6.9])
                        for (const o of [-1.05, 1.05])
                            items.push({ m: this.wheel, M: mmul(M, mmul(mT(bx + o, 0.43, 0), mRZ(ang))), sa: t.band, sb: t.band2, tex: null, glass: false, dk });
                }
            }
        }
        gl.enable(gl.DEPTH_TEST);
        gl.disable(gl.CULL_FACE);
        const chunkList = Array.from(this.chunks.values());
        if (this.shadows) {
            gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
            gl.viewport(0, 0, this.SR, this.SR);
            gl.clearColor(1, 1, 1, 1);
            gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
            gl.useProgram(this.pDepth);
            gl.uniformMatrix4fv(this.ud.uVP, false, lightVP);
            for (const it of items) {
                if (it.glass || it.tex)
                    continue;
                if (Math.abs(it.M[12] - fc[0]) > 70)
                    continue;
                gl.uniformMatrix4fv(this.ud.uModel, false, it.M);
                this.bindMesh(it.m);
                gl.drawArrays(gl.TRIANGLES, 0, it.m.n);
            }
            const fs = projS(fc[0] + O[0], fc[2] + O[1])[0];
            for (const c of chunkList) {
                const cx = c.ci * CH;
                if (cx > fs + 70 || cx + CH < fs - 70)
                    continue;
                gl.uniformMatrix4fv(this.ud.uModel, false, mT(c.wx - O[0], 0, c.wz - O[1]));
                this.bindMesh(c.op);
                gl.drawArrays(gl.TRIANGLES, 0, c.op.n);
            }
            gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        }
        gl.viewport(0, 0, w, h);
        gl.clearColor(0.8, 0.86, 0.93, 1);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        const pos = cam.eye;
        const near = 0.08;
        const vp = mmul(mPersp(cam.fov, asp, near, 3000), mLook(pos, cam.at, [0, 1, 0]));
        const f = norm3(sub3(cam.at, pos)), rt = norm3(cross3(f, [0, 1, 0])), up = cross3(rt, f);
        gl.disable(gl.DEPTH_TEST);
        gl.depthMask(false);
        gl.useProgram(this.pSky);
        gl.uniform3fv(this.us.uF, f);
        gl.uniform3fv(this.us.uR, rt);
        gl.uniform3fv(this.us.uU, up);
        gl.uniform1f(this.us.uTx, Math.tan(cam.fov / 2) * asp);
        gl.uniform1f(this.us.uTy, Math.tan(cam.fov / 2));
        gl.uniform3fv(this.us.uSun, sun);
        for (let i = 1; i < 5; i++)
            gl.disableVertexAttribArray(i);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.skyBuf);
        gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        for (let i = 1; i < 5; i++)
            gl.enableVertexAttribArray(i);
        gl.enable(gl.DEPTH_TEST);
        gl.depthMask(true);
        gl.useProgram(this.pMain);
        gl.uniformMatrix4fv(u.uVP, false, vp);
        gl.uniform3fv(u.uCam, pos);
        gl.uniform3fv(u.uSun, sun);
        gl.uniformMatrix4fv(u.uLVP, false, this.shadows ? lightVP : mOrtho(-0.001, 0.001, -0.001, 0.001, 0, 0.001));
        gl.uniform1f(u.uShRes, this.SR);
        gl.uniform1f(u.uFogD, 0.0016);
        const cp = projS(pos[0] + O[0], pos[2] + O[1]), ct = tunAt(cp[0]), camDark = ct !== null && cp[1] < ct[2] + 0.5 && pos[1] < 8;
        gl.uniform3fv(u.uFogC, camDark ? [0.03, 0.03, 0.035] : [0.78, 0.85, 0.93]);
        gl.uniform1f(u.uDark, 0);
        if (camDark)
            gl.uniform1f(u.uFogD, 0.004);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.shTex);
        gl.uniform1i(u.uSh, 0);
        gl.activeTexture(gl.TEXTURE1);
        gl.uniform1i(u.uTex, 1);
        gl.uniform1f(u.uUseTex, 0);
        gl.uniform1f(u.uAlpha, 1);
        const draw = (m, M) => { if (m.n === 0)
            return; gl.uniformMatrix4fv(u.uModel, false, M); this.bindMesh(m); gl.drawArrays(gl.TRIANGLES, 0, m.n); };
        gl.uniform3fv(u.uSA, [1, 1, 1]);
        gl.uniform3fv(u.uSB, [1, 1, 1]);
        const ga = W(projS(pos[0] + O[0], pos[2] + O[1])[0], 0);
        const gx = Math.round(ga[0] / 800) * 800, gz = Math.round(ga[1] / 800) * 800;
        draw(this.ground, mT(gx - O[0], 0, gz - O[1]));
        for (const c of chunkList)
            draw(c.op, mT(c.wx - O[0], 0, c.wz - O[1]));
        const at = (s, y, n) => { const q = W(s, n); return mmul(mT(q[0] - O[0], y, q[1] - O[1]), mRY(-q[2])); };
        for (const l of lamps) {
            gl.uniform3fv(u.uSA, hex(l.col));
            draw(this.lamp, mmul(at(l.x, 3.32 + l.k * 0.45, l.z), mT(0, 0, 0)));
        }
        gl.uniform3fv(u.uSA, [1, 1, 1]);
        for (const x of xings)
            for (const un of x.units) {
                const ang = 1.4 * (1 - x.arm), awayN = un.n - un.side * 0.5;
                draw(this.arm, mmul(at(un.s, 0.95, awayN), mmul(un.side > 0 ? mRY(Math.PI) : ident(), mRZ(ang))));
            }
        gl.uniform3fv(u.uSA, hex("#ff2414"));
        for (const x of xings)
            if (x.flash >= 0)
                for (const un of x.units) {
                    const k = x.flash === 0 ? -1 : 1;
                    draw(this.glow, at(un.s + k * 0.42, 3.0, un.n));
                }
        gl.uniform3fv(u.uSA, hex("#ffb020"));
        for (const x of xings)
            for (const un of x.units) {
                if (x.dirUp)
                    draw(this.glow, mmul(at(un.s - 0.12, 2.57, un.n), AR_S));
                if (x.dirDn)
                    draw(this.glow, mmul(at(un.s + 0.12, 2.57, un.n), AR_S));
            }
        gl.uniform3fv(u.uSA, [1, 1, 1]);
        let lastSA = "", lastSB = "";
        let lastDk = 0;
        const setDk = (d) => { if (d !== lastDk) {
            gl.uniform1f(u.uDark, d);
            lastDk = d;
        } };
        for (const it of items) {
            if (it.glass || it.tex)
                continue;
            setDk(it.dk);
            if (it.sa !== lastSA) {
                gl.uniform3fv(u.uSA, hex(it.sa));
                lastSA = it.sa;
            }
            if (it.sb !== lastSB) {
                gl.uniform3fv(u.uSB, hex(it.sb));
                lastSB = it.sb;
            }
            draw(it.m, it.M);
        }
        setDk(0);
        gl.uniform1f(u.uUseTex, 1);
        gl.bindTexture(gl.TEXTURE_2D, this.signTex);
        for (const c of chunkList)
            draw(c.lab, mT(c.wx - O[0], 0, c.wz - O[1]));
        for (const it of items) {
            if (!it.tex)
                continue;
            setDk(it.dk);
            gl.bindTexture(gl.TEXTURE_2D, it.tex);
            draw(it.m, it.M);
        }
        setDk(0);
        gl.uniform1f(u.uUseTex, 0);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.depthMask(false);
        gl.uniform1f(u.uAlpha, 0.42);
        for (const it of items)
            if (it.glass) {
                setDk(it.dk);
                draw(it.m, it.M);
            }
        setDk(0);
        gl.depthMask(true);
        gl.disable(gl.BLEND);
        gl.uniform1f(u.uAlpha, 1);
    }
    dispose() { const ext = this.gl.getExtension("WEBGL_lose_context"); if (ext)
        ext.loseContext(); }
}
const B_PLAN = 0.62, A_MAX0 = 0.833;
function aMax(v) { const k = v * 3.6; return k < 40 ? A_MAX0 : A_MAX0 * 40 / k; }
function resist(v) { const k = v * 3.6; return (0.02 + 0.00003 * k * k) * 0.2778; }
function makeLim(route, path) {
    const x0 = path[0][0] - 100, x1 = path[path.length - 1][0] + 100, n = Math.ceil((x1 - x0) / 10) + 1;
    const lim = new Float32Array(n);
    for (let i = 0; i < n; i++)
        lim[i] = limitAt(route, path, x0 + i * 10) / 3.6;
    return { lim, x0 };
}
function limAt(t, x) { const i = Math.max(0, Math.min(t.lim.length - 1, Math.round((x - t.lx0) / 10))); return t.lim[i]; }
function limNow(t) { let m = 1e9; for (let k = 0; k <= 6; k++)
    m = Math.min(m, limAt(t, t.x - t.dir * k * 10)); return m; }
function atoCore(v, lim, cons) {
    let vA = lim, stopD = 1e9;
    for (const c of cons) {
        if (c.v <= 0.01)
            stopD = Math.min(stopD, c.d);
        else
            vA = Math.min(vA, Math.sqrt(c.v * c.v + 2 * B_PLAN * Math.max(0, c.d - 10)));
    }
    if (stopD < 1e8) {
        vA = Math.min(vA, Math.sqrt(2 * B_PLAN * Math.max(0, stopD - 0.2)));
        if (stopD < 400) {
            if (v < 0.05)
                return stopD > 0.6 ? 0.35 : -0.5;
            const req = (v * v) / (2 * Math.max(0.02, stopD));
            if (req > B_PLAN * 0.9 || stopD < 4)
                return -Math.min(1.15, req);
            if (v < 2.5 && stopD < 30)
                return v < 1.6 ? 0.2 : 0;
        }
    }
    if (v > vA + 0.25)
        return -Math.min(1.0, 0.35 + (v - vA) * 0.5);
    if (v < vA - 1.2)
        return Math.min(aMax(v), 0.3 + (vA - v) * 0.25);
    return 0;
}
function physStep(t, dt) {
    let cmd = t.aCmd;
    if (t.doorT > 0 || t.doorOpen)
        cmd = Math.min(cmd, -0.4);
    if (cmd > 0)
        cmd = Math.min(cmd, aMax(t.v));
    t.aAct += (cmd - t.aAct) * Math.min(1, dt / 0.4);
    let a = t.aAct;
    if (t.v > 0)
        a -= resist(t.v);
    t.v += a * dt;
    if (t.v < 0)
        t.v = 0;
    if (t.v === 0 && t.aAct < 0)
        t.aAct = Math.max(t.aAct, -0.05);
    t.x += t.dir * t.v * dt;
    t.dist += t.v * dt;
}
function baseCons(t, stopIdx) {
    const cons = [];
    if (stopIdx < t.stops.length)
        cons.push({ d: (stopFront(t.stops[stopIdx], t.dir) - t.x) * t.dir, v: 0 });
    const p = t.path;
    const end = t.dir > 0 ? p[p.length - 1][0] - 9 - t.x : t.x - (p[0][0] + 9);
    cons.push({ d: end, v: 0 });
    for (let i = 1; i <= 90; i++) {
        const d = i * 10;
        const l = limAt(t, t.x + t.dir * d);
        cons.push({ d: d - 5, v: l });
    }
    return cons;
}
function simRunTimes(route, path, stops) {
    const L = makeLim(route, path);
    const t = { id: -1, dir: 1, path, lim: L.lim, lx0: L.x0, x: stopFront(stops[0], 1), v: 0, aAct: 0, aCmd: 0, type: TYPES[0], dest: 0, stops, si: 1, state: "run", dwellT: 0, doorT: 0, doorOpen: false, doorSide: 0, atlas: null, atlasKey: "", band: "#fff", band2: "#fff", player: false, trig: 0, dist: 0, hideLead: false, ai: "", arrT: 0 };
    const out = [];
    let tm = 0;
    const dt = 0.1;
    while (t.si < stops.length && tm < 7200) {
        t.aCmd = atoCore(t.v, limNow(t), baseCons(t, t.si));
        physStep(t, dt);
        tm += dt;
        const d = stopFront(stops[t.si], 1) - t.x;
        if (t.v < 0.02 && Math.abs(d) < 1.5) {
            out.push(tm);
            tm = 0;
            t.si++;
            t.v = 0;
            t.aAct = 0;
        }
    }
    return out;
}
const VIEWS = ["運転台", "後方追従", "側面", "沿線", "俯瞰", "フリー"];
const NOTCH_L = ["EB", "B7", "B6", "B5", "B4", "B3", "B2", "B1", "N", "P1", "P2", "P3", "P4", "P5"];
function hms(s) { s = Math.max(0, Math.floor(s)); const h = Math.floor(s / 3600) % 24, m = Math.floor(s / 60) % 60, x = s % 60; return String(h).padStart(2, "0") + ":" + String(m).padStart(2, "0") + ":" + String(x).padStart(2, "0"); }
function hm(s) { return hms(s).slice(0, 5) + "'" + hms(s).slice(6, 8); }
function clearEl(e) { while (e.firstChild)
    e.removeChild(e.firstChild); }
function el(tag, css, txt, parent) { const e = document.createElement(tag); e.style.cssText = css; if (txt !== undefined)
    e.textContent = txt; if (parent)
    parent.appendChild(e); return e; }
class Snd {
    constructor() {
        this.ctx = null;
        this.mg = null;
        this.o1 = null;
        this.o2 = null;
        this.ng = null;
        this.nf = null;
        this.on = true;
        this.bellT = 0;
        this.bellOn = true;
    }
    init() {
        if (this.ctx)
            return;
        try {
            const AC = window.AudioContext ?? window.webkitAudioContext;
            if (!AC)
                return;
            const c = new AC();
            this.ctx = c;
            const mg = c.createGain();
            mg.gain.value = 0;
            const lp = c.createBiquadFilter();
            lp.type = "lowpass";
            lp.frequency.value = 1800;
            mg.connect(lp);
            lp.connect(c.destination);
            this.mg = mg;
            this.o1 = c.createOscillator();
            this.o1.type = "sawtooth";
            this.o1.connect(mg);
            this.o1.start();
            this.o2 = c.createOscillator();
            this.o2.type = "triangle";
            this.o2.connect(mg);
            this.o2.start();
            const len = c.sampleRate * 2, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
            for (let i = 0; i < len; i++)
                d[i] = Math.random() * 2 - 1;
            const ns = c.createBufferSource();
            ns.buffer = buf;
            ns.loop = true;
            const nf = c.createBiquadFilter();
            nf.type = "lowpass";
            nf.frequency.value = 400;
            const ng = c.createGain();
            ng.gain.value = 0;
            ns.connect(nf);
            nf.connect(ng);
            ng.connect(c.destination);
            ns.start();
            this.ng = ng;
            this.nf = nf;
        }
        catch (_e) {
            this.ctx = null;
        }
    }
    update(v, a) {
        const c = this.ctx;
        if (!c || !this.mg || !this.o1 || !this.o2 || !this.ng || !this.nf)
            return;
        const k = v * 3.6, t = c.currentTime;
        const f = k < 1 ? 0 : k < 12 ? 260 + k * 30 : k < 45 ? 280 + (k - 12) * 24 : 400 + (k - 45) * 14;
        this.o1.frequency.setTargetAtTime(Math.max(40, f), t, 0.05);
        this.o2.frequency.setTargetAtTime(Math.max(40, f * 1.5), t, 0.05);
        const g = this.on && k > 0.5 ? Math.min(0.05, Math.abs(a) * 0.06) : 0;
        this.mg.gain.setTargetAtTime(g, t, 0.1);
        this.ng.gain.setTargetAtTime(this.on ? Math.min(0.12, k / 900) : 0, t, 0.2);
        this.nf.frequency.setTargetAtTime(250 + k * 6, t, 0.2);
    }
    tone(freqs, dur, type, vol) {
        const c = this.ctx;
        if (!c || !this.on)
            return;
        let t = c.currentTime + 0.01;
        for (const f of freqs) {
            const o = c.createOscillator(), g = c.createGain();
            o.type = type;
            o.frequency.value = f;
            g.gain.setValueAtTime(0, t);
            g.gain.linearRampToValueAtTime(vol, t + 0.02);
            g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
            o.connect(g);
            g.connect(c.destination);
            o.start(t);
            o.stop(t + dur + 0.05);
            t += dur * 0.62;
        }
    }
    click() { const c = this.ctx; if (!c || !this.on)
        return; const o = c.createOscillator(), g = c.createGain(); o.type = "square"; o.frequency.value = 90; const t = c.currentTime; g.gain.setValueAtTime(0.07, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.06); o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + 0.08); }
    horn() { this.tone([440, 440], 0.7, "square", 0.05); }
    chime() { this.tone([988, 784], 0.6, "sine", 0.12); }
    doorChime() { this.tone([1175, 880, 1175, 880], 0.32, "sine", 0.09); }
    bell(level, dt) {
        const c = this.ctx;
        if (!c || !this.on || !this.bellOn || level <= 0.01) {
            this.bellT = 0;
            return;
        }
        this.bellT -= dt;
        if (this.bellT > 0)
            return;
        this.bellT = 0.42;
        const t = c.currentTime + 0.005, v = Math.min(0.06, 0.06 * level);
        for (const f of [740, 1480]) {
            const o = c.createOscillator(), g = c.createGain();
            o.type = f > 1000 ? "sine" : "square";
            o.frequency.value = f;
            g.gain.setValueAtTime(0, t);
            g.gain.linearRampToValueAtTime(f > 1000 ? v * 0.5 : v, t + 0.004);
            g.gain.exponentialRampToValueAtTime(0.0005, t + 0.3);
            o.connect(g);
            g.connect(c.destination);
            o.start(t);
            o.stop(t + 0.33);
        }
    }
}
function startGame(root, opt) {
    const test = !!(opt && opt.test);
    clearEl(root);
    root.style.cssText = "position:relative;width:100%;height:100%;overflow:hidden;background:#0d1117;font-family:" + JPF + ";user-select:none;-webkit-user-select:none;touch-action:none;outline:none;color:#f2f2f2";
    root.tabIndex = 0;
    const cv = el("canvas", "position:absolute;inset:0;width:100%;height:100%;display:block", undefined, root);
    const hud = el("canvas", "position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none", undefined, root);
    const hctx0 = hud.getContext("2d");
    if (!hctx0)
        throw new Error("2d");
    const hctx = hctx0;
    let R;
    try {
        R = new Renderer(cv);
    }
    catch (e) {
        el("div", "position:absolute;inset:0;display:flex;align-items:center;justify-content:center;padding:24px;text-align:center", String(e), root);
        return { dispose() { clearEl(root); }, debug: { freeCam() { }, freeStep() { }, start() { }, fast() { }, state() { return { error: String(e) }; }, view() { }, scale() { } } };
    }
    const snd = new Snd();
    // ---- state ----
    let route = buildRoute("main");
    setAlign(route);
    let world = { route, sigs: [], player: [] };
    let xst = [];
    const fcam = { x: 0, y: 2, z: 0, az: 0.9, el: 0.32, d: 70, follow: true, init: false };
    const keysDown = new Set();
    let trains = [];
    let player = null;
    let recs = [];
    let clock = 8 * 3600 + 30 * 60, phase = "menu", mode = "auto", autoCrew = true, timeScale = 1, viewI = 1, paused = false, showMap = true, speech = true, nextId = 1;
    let selType = "R", selDest = "main", selMode = "auto";
    let notch = 0, ats = false, atsReason = "", yLim = 999, lastSigIdx = -1, overArm = true;
    let jerkPen = 0, lastA = 0, stopImpulse = 0, annNext = false, annSoon = false, annCloseT = -999, annXfer = false;
    let penalties = [];
    const log = [];
    let toasts = [];
    let depAnn = false, subtitle = "", subT = 0, crossWait = false, crossWaitSt = -1, crossings = 0, spawnT = 60, finished = false, menuAz = 0;
    const passSign = new Map();
    const meet = new Map();
    const cam = { az: -Math.PI / 2 + 0.35, el: 0.25, d: 40, yaw: 0, pitch: 0, tsX: 0 };
    const L = (s) => { log.push(hms(clock) + " " + s); if (log.length > 400)
        log.shift(); };
    const toast = (text, col = "#ffffff") => { toasts.push({ text, t: 5, col }); if (toasts.length > 5)
        toasts.shift(); };
    const penal = (text, pts) => { penalties.push({ t: clock, text, pts }); toast(text + "  " + pts + "点", "#ff8a80"); L("減点 " + text); };
    const preset = (t) => ({ name: "", line: (t.player ? "1" : "2") + String(100 + t.id).slice(-2) + t.type.id, say: "", a: t.band, b: t.band2, type: t.type.name, typeColor: t.type.color, dest: STN[t.dest].name });
    function mkTrain(dir, path, type, stops, x, dest, ai) {
        const Lm = makeLim(route, path);
        const t = { id: nextId++, dir, path, lim: Lm.lim, lx0: Lm.x0, x, v: 0, aAct: 0, aCmd: 0, type, dest, stops, si: 0, state: "run", dwellT: 0, doorT: 0, doorOpen: false, doorSide: 0, atlas: null, atlasKey: "", band: type.band, band2: type.band2, player: false, trig: 0, dist: 0, hideLead: false, ai, arrT: 0 };
        t.atlasKey = type.id + ":" + dest + ":" + t.id % 3;
        t.atlas = R.atlasFor(t.atlasKey, preset(t));
        return t;
    }
    function platSide(t, st) {
        const xc = t.x - t.dir * 30, zt = zOn(t.path, xc);
        let s = 0;
        for (const p of route.plats) {
            if (p.st !== st || xc < p.x0 - 10 || xc > p.x1 + 10)
                continue;
            if (Math.abs(p.z1 - (zt - 1.6)) < 0.5 || Math.abs(p.z1 - (zt - 1.8)) < 0.3)
                s = s === 1 ? 2 : -1;
            if (Math.abs(p.z0 - (zt + 1.6)) < 0.5 || Math.abs(p.z0 - (zt + 1.8)) < 0.3)
                s = s === -1 ? 2 : 1;
        }
        return s;
    }
    function sideName(ws, dir) { if (ws === 2)
        return "両"; return ws * dir < 0 ? "左" : "右"; }
    function setup() {
        const type = TYPES.find((t) => t.id === selType) ?? TYPES[0];
        route = buildRoute(selDest);
        setAlign(route);
        xst = route.xings.map((c) => ({ c, units: xingUnits(route, c), arm: 0, warn: 0, active: false, flashT: 0, dirUp: false, dirDn: false, downCount: 0 }));
        fcam.init = false;
        fcam.follow = true;
        const stops = selDest === "main" ? type.main : type.branch;
        const ppath = downPath(selDest, type.quad);
        const sigs = [];
        const pend = (st) => { let m = 0; for (const p of route.plats)
            if (p.st === st && Math.abs(zOn(ppath, (p.x0 + p.x1) / 2) - (p.z0 + p.z1) / 2) < 12)
                m = Math.max(m, p.x1); return m; };
        for (let i = 0; i < route.seq.length - 1; i++) {
            const st = route.seq[i];
            sigs.push({ x: pend(st) + 8, z: 0, kind: "出発", st, seg: -1, aspect: 2 });
        }
        const homes = selDest === "main" ? [9220, 13300, 15050, 17550, 20000] : [8900, 12050, 14700];
        for (const hx of homes)
            sigs.push({ x: hx, z: 0, kind: hx === 13300 ? "閉塞" : "場内", st: -1, seg: -1, aspect: 2 });
        sigs.sort((a, b) => a.x - b.x);
        const all = [];
        for (let i = 0; i < sigs.length; i++) {
            all.push(sigs[i]);
            if (i < sigs.length - 1) {
                const gap = sigs[i + 1].x - sigs[i].x;
                if (gap > 1500) {
                    const n = Math.ceil(gap / 1200);
                    for (let k = 1; k < n; k++)
                        all.push({ x: Math.round(sigs[i].x + (gap * k) / n), z: 0, kind: "閉塞", st: -1, seg: -1, aspect: 2 });
                }
            }
        }
        for (const s of all)
            s.z = zOn(ppath, s.x) - 2.15;
        route.segs.forEach((sg, k) => { let best = -1; all.forEach((s, i) => { if (s.x < sg.a)
            best = i; }); if (best >= 0)
            all[best].seg = k; });
        world = { route, sigs: all, player: ppath };
        R.setWorld(world);
        trains = [];
        nextId = 1;
        meet.clear();
        const p = mkTrain(1, ppath, type, stops, stopFront(0, 1), stops[stops.length - 1], "player");
        p.player = true;
        p.si = 0;
        trains.push(p);
        player = p;
        // timetable
        const rt = simRunTimes(route, ppath, stops);
        const loops = selDest === "main" ? [7, 8] : [10];
        recs = [];
        let tm = clock + 50;
        stops.forEach((st, i) => {
            if (i > 0) {
                let run = rt[i - 1] * 1.0 + 2;
                for (const lp of loops) {
                    const lx = STN[lp].x;
                    if (!stops.includes(lp) && lx > STN[stops[i - 1]].x && lx < STN[st].x)
                        run += 35;
                }
                tm += run;
                tm = Math.ceil(tm / 5) * 5;
            }
            const dw = i === 0 ? 0 : loops.includes(st) ? 40 : st === 5 || st === 2 ? 35 : 25;
            const r = { st, arrS: tm, depS: tm + dw, arrived: i === 0, arr: clock, departed: false, dep: 0, err: 0, stopPts: 0, punct: 0, comfort: 0, ann: 0, opened: i === 0, closed: false, board: 0, boarding: i === 0, pass: false, notes: [] };
            if (i === 0) {
                r.arrS = clock;
                r.depS = tm;
            }
            tm = r.depS;
            recs.push(r);
        });
        p.doorSide = platSide(p, 0);
        p.doorOpen = true;
        p.doorT = 1;
        // parked trains at origin
        const parkT = type.quad === "L" ? [1, 3, 6] : [1, 5, 7];
        parkT.forEach((ti, k) => { const ty = TYPES[(k + 1) % 4]; const pt = mkTrain(1, P_TERM[ti], ty, [], stopFront(0, 1), selDest === "main" ? 9 : 11, "parked"); pt.state = "parked"; trains.push(pt); });
        // parallel quad train
        const oq = type.quad === "L" ? "R" : "L";
        const oty = TYPES.find((t) => t.quad === oq && t.id !== "X") ?? TYPES[0];
        const op = mkTrain(1, downPath(selDest, oq), oty, (selDest === "main" ? oty.main : oty.branch).filter((s) => s <= 3), stopFront(0, 1) + (oq === "L" ? 0 : -4), 4, "para");
        op.si = 1;
        op.state = "dwell";
        op.dwellT = 20 - (recs[0].depS - clock) - (oq === "R" ? 20 : 0);
        op.doorOpen = true;
        op.doorT = 1;
        op.doorSide = platSide(op, 0);
        trains.push(op);
        // scripted opposing trains for single-track crossings
        if (selDest === "main") {
            const u1 = mkTrain(-1, upPath("main", "L"), TYPES[0], [8, 7, 6, 5, 4], stopFront(8, -1), 0, "cross1");
            u1.state = "hold";
            u1.trig = 12300;
            u1.si = 1;
            u1.dest = 0;
            meet.set(u1.id, 7);
            trains.push(u1);
            const u2 = mkTrain(-1, upPath("main", "L"), TYPES[1], [9, 8, 7, 6, 5], stopFront(9, -1), 0, "cross2");
            u2.state = "hold";
            u2.trig = 15700;
            u2.si = 1;
            meet.set(u2.id, 8);
            trains.push(u2);
        }
        else {
            const b1 = mkTrain(-1, upPath("branch", "L"), TYPES[0], [11, 10, 5], stopFront(11, -1), 5, "crossB");
            b1.state = "hold";
            b1.trig = 9300;
            b1.si = 1;
            meet.set(b1.id, 10);
            trains.push(b1);
        }
        notch = -5;
        ats = false;
        yLim = 999;
        passSign.clear();
        lastSigIdx = -1;
        jerkPen = 0;
        stopImpulse = 0;
        penalties = [];
        toasts = [];
        crossings = 0;
        crossWait = false;
        finished = false;
        annNext = false;
        annSoon = false;
        annCloseT = -999;
        annXfer = false;
        spawnT = 40;
        log.length = 0;
        depAnn = false;
        mode = selMode;
        autoCrew = selMode === "auto";
        cam.tsX = 0;
        L("運転開始 " + type.name + " " + STN[p.dest].name + "行き (" + (mode === "auto" ? "自動" : "手動") + ")");
    }
    // ---- announcements ----
    const voiceOK = typeof window !== "undefined" && "speechSynthesis" in window;
    function say(text, key) {
        subtitle = text;
        subT = Math.max(6, text.length * 0.16);
        snd.chime();
        L("放送[" + key + "] " + text);
        if (speech && voiceOK && !test) {
            try {
                const ss = window.speechSynthesis;
                ss.cancel();
                const u = new SpeechSynthesisUtterance(text);
                u.lang = "ja-JP";
                u.rate = 1.0;
                u.pitch = 1.05;
                const vs = ss.getVoices().filter((v) => v.lang && v.lang.toLowerCase().startsWith("ja"));
                if (vs.length)
                    u.voice = vs[0];
                setTimeout(() => { try {
                    ss.speak(u);
                }
                catch (_e) { /* */ } }, 700);
            }
            catch (_e) { /* */ }
        }
    }
    function playerTimeAt(st) {
        const r0 = recs.find((r) => r.st === st);
        if (r0)
            return r0.depS;
        const x = STN[st].x;
        for (let i = 0; i < recs.length - 1; i++) {
            const a = STN[recs[i].st].x, b = STN[recs[i + 1].st].x;
            if (x > a && x < b)
                return recs[i].depS + (recs[i + 1].arrS - recs[i].depS) * (x - a) / (b - a);
        }
        return clock;
    }
    function curRec() { if (!player)
        return null; return recs[Math.min(player.si, recs.length - 1)] ?? null; }
    function announce(key) {
        const p = player;
        if (!p)
            return;
        const r = curRec();
        if (!r)
            return;
        const st = STN[r.st], last = player !== null && r.st === p.dest, typ = p.type.name, dest = STN[p.dest].name;
        const atStation = r.arrived && !r.departed;
        const nxt = atStation ? recs[p.si + 1] : r;
        const ns = nxt ? STN[nxt.st] : st;
        let text = "";
        if (key === "dep") {
            const list = p.stops.slice(1).map((s) => STN[s].name).join("、");
            text = "ご案内いたします。この電車は、" + typ + "、" + dest + "行きです。" + (p.type.id !== "L" ? "停車駅は、" + list + "です。" : "各駅に停まります。");
        }
        else if (key === "next") {
            const lastN = nxt ? nxt.st === p.dest : false;
            const ws = platSideAt(nxt ? nxt.st : r.st);
            text = (lastN ? "次は、終点、" + ns.name + "です。" : "次は、" + ns.name + "、" + ns.name + "です。") + (ws !== 0 ? "お出口は" + (ws === 2 ? "両側" : sideName(ws, 1) + "側") + "です。" : "") + (ns.xfer ? ns.name + "では、" + ns.xfer + "。" : "");
            if (!atStation && !annNext) {
                annNext = true;
                r.ann += 5;
            }
        }
        else if (key === "soon") {
            text = "まもなく、" + (last ? "終点、" : "") + st.name + "です。" + (last ? "お忘れ物のないよう、ご注意ください。" : "");
            if (!atStation && !annSoon) {
                const d = stopFront(r.st, 1) - p.x;
                if (d < 1200) {
                    annSoon = true;
                    r.ann += 5;
                }
            }
        }
        else if (key === "close") {
            text = "ドアが閉まります。ご注意ください。";
            annCloseT = clock;
        }
        else if (key === "xfer") {
            const tgt = atStation ? st : ns;
            text = tgt.xfer ? tgt.name + "では、" + tgt.xfer + "。" : "この先の駅では、乗り換えのご案内はありません。";
            if (tgt.xfer && !annXfer) {
                annXfer = true;
                r.ann += 3;
            }
        }
        else if (key === "cross")
            text = "ただいま、対向列車との行き違いのため、停車しております。発車まで、しばらくお待ちください。";
        else if (key === "term")
            text = "ご乗車ありがとうございました。" + (last ? "終点、" : "") + st.name + "です。お忘れ物のないよう、ご注意ください。";
        else if (key === "delay")
            text = "電車が遅れまして、大変ご迷惑をおかけしております。";
        say(text, key);
    }
    function platSideAt(st) {
        if (!player)
            return 0;
        const sx = stopFront(st, 1) - 30, zt = zOn(player.path, sx);
        let s = 0;
        for (const p of route.plats) {
            if (p.st !== st)
                continue;
            if (Math.abs(p.z1 - (zt - 1.6)) < 0.5 || Math.abs(p.z1 - (zt - 1.8)) < 0.3)
                s = s === 1 ? 2 : -1;
            if (Math.abs(p.z0 - (zt + 1.6)) < 0.5 || Math.abs(p.z0 - (zt + 1.8)) < 0.3)
                s = s === -1 ? 2 : 1;
        }
        return s;
    }
    // ---- doors (player) ----
    function doorOpen(side) {
        const p = player;
        if (!p || phase !== "run")
            return;
        const r = curRec();
        if (!r)
            return;
        if (p.v > 0.01) {
            toast("走行中はドアを開けられません", "#ffcc80");
            return;
        }
        const sx = stopFront(r.st, 1), err = p.x - sx;
        if (!r.arrived || r.departed) {
            toast("ここは停車駅のホームではありません", "#ffcc80");
            return;
        }
        if (err < -5) {
            toast("停止位置の手前です。停止位置まで進めてください（あと" + (-err).toFixed(1) + "m）", "#ffcc80");
            return;
        }
        const ws = platSide(p, r.st), want = side < 0 ? -1 : 1;
        if (!(ws === 2 || ws === want)) {
            penal("反対側のドアを扱いました（ホームなし）", -50);
            return;
        }
        if (p.doorOpen && (p.doorSide === want || p.doorSide === 2))
            return;
        p.doorSide = p.doorOpen && p.doorSide !== want ? 2 : want;
        p.doorOpen = true;
        r.opened = true;
        r.boarding = true;
        snd.doorChime();
        L("ドア開 " + (want < 0 ? "左" : "右") + " @" + STN[r.st].name);
    }
    function doorClose() {
        const p = player;
        if (!p || !p.doorOpen)
            return;
        const r = curRec();
        if (r && r.board < 1 && !r.notes.includes("未完了")) {
            r.notes.push("未完了");
            penal("乗降が終わる前にドアを閉めました", -5);
        }
        if (r && clock - annCloseT < 25 && clock - annCloseT >= 0 && !r.notes.includes("閉放送")) {
            r.notes.push("閉放送");
            r.ann += 5;
        }
        p.doorOpen = false;
        snd.doorChime();
        L("ドア閉");
    }
    function departReady(r) { const p = player; if (!p)
        return false; return r.arrived && !p.doorOpen && p.doorT <= 0 && (r.opened || r.pass) && clock >= r.depS - 1; }
    // ---- signals ----
    function sigOcc(s, next) {
        const p = player;
        if (!p)
            return false;
        const x1 = next ? next.x + 40 : s.x + 1500;
        for (const t of trains) {
            if (t === p || t.state === "parked" && t.x > 400)
                continue;
            const rear = t.x - t.dir * TLEN;
            const lo = Math.min(t.x, rear), hi = Math.max(t.x, rear);
            if (hi < s.x || lo > x1)
                continue;
            const xm = Math.max(lo, s.x + 1);
            if (Math.abs(zOn(p.path, xm) - zOn(t.path, xm)) < 0.8)
                return true;
        }
        return false;
    }
    function updateSignals() {
        const p = player;
        if (!p)
            return;
        const S = world.sigs;
        const r = curRec();
        for (let i = S.length - 1; i >= 0; i--) {
            const s = S[i], next = i < S.length - 1 ? S[i + 1] : null;
            let red = false;
            if (s.st >= 0 && r && r.st === s.st && r.arrived && !r.departed && !departReady(r))
                red = true;
            if (s.seg >= 0) {
                const sg = route.segs[s.seg];
                if (sg.res !== -1 && sg.res !== p.id)
                    red = true;
            }
            if (!red && sigOcc(s, next))
                red = true;
            s.aspect = red ? 0 : !next ? 1 : next.aspect === 0 ? 1 : 2;
        }
    }
    function updateSegs() {
        const p = player;
        for (const sg of route.segs) {
            if (sg.res !== -1) {
                const t = trains.find((q) => q.id === sg.res);
                if (!t)
                    sg.res = -1;
                else {
                    const rear = t.x - t.dir * TLEN;
                    if ((t.dir > 0 && rear > sg.b + 5) || (t.dir < 0 && rear < sg.a - 5)) {
                        sg.res = -1;
                        L("単線区間 解放 " + sg.a + "-" + sg.b + " by #" + t.id + (t.player ? "(自列車)" : ""));
                    }
                }
            }
            if (sg.res === -1 && p && p.x > sg.a - 2100 && p.x < sg.a) {
                sg.res = p.id;
                L("単線区間 確保(自列車) " + sg.a + "-" + sg.b);
            }
        }
    }
    // ---- AI ----
    function aiStep(t, dt) {
        if (t.state === "parked" || t.state === "done") {
            if (t.doorOpen) {
                t.dwellT += dt;
                if (t.dwellT > 20)
                    t.doorOpen = false;
            }
            return;
        }
        if (t.state === "hold") {
            if (player && player.x >= t.trig) {
                const ms = meet.get(t.id) ?? 7;
                t.arrT = playerTimeAt(ms) + 15 - 160;
                t.state = "wait";
                const k = route.segs.findIndex((sg) => sg.a < t.x - 50 && sg.b > t.x - 700);
                if (k >= 0 && route.segs[k].res === -1) {
                    route.segs[k].res = t.id;
                    L("単線区間 確保 #" + t.id + " " + route.segs[k].a + "-" + route.segs[k].b);
                }
                L("対向列車 #" + t.id + " (" + STN[t.stops[0]].name + ") 発車予定 " + hms(t.arrT) + "（" + STN[ms].name + "で交換）");
            }
            return;
        }
        if (t.state === "wait") {
            if (clock >= t.arrT) {
                t.state = "dwell";
                t.dwellT = 18;
            }
            return;
        }
        if (t.state === "dwell") {
            t.dwellT += dt;
            if (t.dwellT > 1 && t.dwellT < 20 && !t.doorOpen && t.doorT === 0 && t.dwellT < 2) {
                const st = t.stops[Math.max(0, t.si - 1)];
                const ws = platSide(t, st);
                if (ws !== 0) {
                    t.doorSide = ws;
                    t.doorOpen = true;
                }
            }
            if (t.dwellT > 20)
                t.doorOpen = false;
            if (t.dwellT > 20 && t.doorT === 0) {
                if (t.si >= t.stops.length) {
                    t.state = "done";
                    return;
                }
                if (t.dir < 0) {
                    const k = route.segs.findIndex((sg) => sg.a < t.x - 50 && sg.b > t.x - 700);
                    if (k >= 0) {
                        const sg = route.segs[k];
                        if (sg.res === -1) {
                            sg.res = t.id;
                            L("単線区間 確保 #" + t.id + " " + sg.a + "-" + sg.b);
                        }
                        if (sg.res !== t.id) {
                            t.aCmd = -0.5;
                            physStep(t, dt);
                            return;
                        }
                    }
                }
                t.state = "run";
            }
            else {
                t.aCmd = -0.5;
                physStep(t, dt);
                return;
            }
        }
        const cons = baseCons(t, t.si);
        for (const o of trains) {
            if (o === t || o.state === "hold" && o.dir !== t.dir)
                continue;
            const orear = o.x - o.dir * TLEN;
            const ahead = (orear - t.x) * t.dir;
            if (o.dir === t.dir && ahead > 0 && ahead < 900 && Math.abs(zOn(t.path, orear) - zOn(o.path, orear)) < 0.8)
                cons.push({ d: ahead - 60, v: 0 });
        }
        t.aCmd = atoCore(t.v, limNow(t), cons);
        physStep(t, dt);
        if (t.si < t.stops.length) {
            const d = (stopFront(t.stops[t.si], t.dir) - t.x) * t.dir;
            if (t.v < 0.03 && Math.abs(d) < 2.5) {
                t.v = 0;
                t.aAct = 0;
                t.state = "dwell";
                t.dwellT = 0;
                t.si++;
                if (t.ai.startsWith("cross"))
                    L("対向列車 #" + t.id + " " + STN[t.stops[t.si - 1]].name + " 到着");
            }
        }
    }
    // ---- player ----
    function playerStep(dt) {
        const p = player;
        if (!p)
            return;
        const r = curRec();
        if (!r)
            return;
        const sx = stopFront(r.st, 1), dStop = sx - p.x;
        const S = world.sigs;
        let nsI = S.findIndex((s) => s.x > p.x + 0.5);
        const lim = Math.min(limNow(p), yLim / 3.6);
        if (mode === "auto") {
            const holding = r.arrived && !r.departed && (!departReady(r) || (nsI >= 0 && S[nsI].aspect === 0 && S[nsI].x - p.x < 120));
            if (holding)
                p.aCmd = -0.45;
            else {
                const cons = baseCons(p, r.arrived && !r.departed ? p.si + 1 : p.si);
                for (let i = nsI; i >= 0 && i < S.length && S[i].x - p.x < 1600; i++) {
                    const s = S[i];
                    if (s.aspect === 0) {
                        cons.push({ d: s.x - 10 - p.x, v: 0 });
                        break;
                    }
                    if (s.aspect === 1)
                        cons.push({ d: s.x - p.x, v: 44 / 3.6 });
                }
                p.aCmd = atoCore(p.v, lim, cons);
            }
            notch = p.aCmd > 0.02 ? Math.min(5, Math.max(1, Math.round((p.aCmd / aMax(p.v)) * 5))) : p.aCmd < -0.02 ? -Math.min(8, Math.max(1, Math.round((-p.aCmd / 1.0) * 7))) : 0;
        }
        else {
            p.aCmd = notch > 0 ? (notch / 5) * aMax(p.v) : notch < 0 ? (notch === -8 ? -1.25 : (notch / 7) * 1.0) : 0;
        }
        if (ats) {
            p.aCmd = Math.min(p.aCmd, atsReason === "冒進" ? -1.25 : -1.0);
            if (p.v < 0.01 || (atsReason === "速度" && p.v < lim)) {
                ats = false;
                toast("ATS 解除", "#a5d6a7");
            }
        }
        const vk = p.v * 3.6, lk = lim * 3.6;
        if (vk > lk + 5 && overArm) {
            overArm = false;
            penal("速度制限超過（制限" + Math.round(lk) + "km/h）", -10);
        }
        if (vk < lk)
            overArm = true;
        if (vk > lk + 10 && !ats) {
            ats = true;
            atsReason = "速度";
            toast("ATS ブレーキ動作（速度超過）", "#ff8a80");
            L("ATS 速度超過");
        }
        const x0 = p.x, v0 = p.v;
        physStep(p, dt);
        // signals passed
        for (let i = 0; i < S.length; i++) {
            const s = S[i];
            if (s.x > x0 && s.x <= p.x) {
                if (s.aspect === 0) {
                    ats = true;
                    atsReason = "冒進";
                    penal("赤信号を冒進しました（ATS非常ブレーキ）", -100);
                }
                yLim = s.aspect === 1 ? 45 : 999;
                if (s.aspect === 1 && p.v * 3.6 > 50) {
                    ats = true;
                    atsReason = "速度";
                    penal("注意信号の速度超過（ATS）", -20);
                }
                lastSigIdx = i;
            }
        }
        // comfort
        const a = p.aAct - (p.v > 0 ? resist(p.v) : 0);
        const j = Math.abs(a - lastA) / dt;
        lastA = a;
        if (p.v > 0.1 && j > 1.6)
            jerkPen += (j - 1.6) * dt * 6;
        if (v0 > 0 && p.v === 0) {
            const dec = -p.aAct;
            if (dec > 0.45) {
                stopImpulse += (dec - 0.45) * 40;
                toast("停止時の衝動が大きいです", "#ffcc80");
            }
        }
        nsI = S.findIndex((s) => s.x > p.x + 0.5);
        // station logic
        if (!r.arrived && p.v === 0 && dStop > -40 && dStop < 40) {
            const inPlat = route.plats.some((q) => q.st === r.st && p.x - 30 > q.x0 - 5 && p.x - 30 < q.x1 + 5);
            if (inPlat && dStop < 5) {
                r.arrived = true;
                r.arr = clock;
                r.err = -dStop;
                const ae = Math.abs(r.err);
                r.stopPts = Math.max(0, Math.round(ae <= 0.3 ? 100 : 100 - (ae - 0.3) * 16));
                const dl = clock - r.arrS;
                r.punct = Math.max(0, Math.round(100 - Math.max(0, Math.abs(dl) - 10) * 1.2));
                r.comfort = Math.max(0, Math.round(100 - jerkPen - stopImpulse));
                jerkPen = 0;
                stopImpulse = 0;
                if (r.err > 5)
                    penal("オーバーラン " + r.err.toFixed(1) + "m", -30);
                toast(STN[r.st].name + " 到着  停止位置 " + (r.err >= 0 ? "+" : "") + r.err.toFixed(2) + "m / " + (dl >= 0 ? "+" : "") + Math.round(dl) + "秒", "#80d8ff");
                L("到着 " + STN[r.st].name + " 誤差" + r.err.toFixed(2) + "m 遅れ" + Math.round(dl) + "s");
                r.board = 0;
                if (r.st === p.dest) {
                    if (mode === "auto" || autoCrew)
                        setTimeout(() => announce("term"), 10);
                }
            }
        }
        if (r.arrived && !r.departed && r.boarding && p.doorT >= 1)
            r.board = Math.min(1, r.board + dt / (r.st === 0 ? 10 : 12));
        if (r.arrived && !r.departed && p.x - (sx + Math.max(0, r.err)) > 8) {
            r.departed = true;
            r.dep = clock;
            if (!r.opened)
                penal(STN[r.st].name + "でドアを開けずに発車しました", -50);
            if (clock < r.depS - 5)
                penal("早発（" + Math.round(r.depS - clock) + "秒早い）", -30);
            L("発車 " + STN[r.st].name);
            p.si++;
            annNext = false;
            annSoon = false;
            annXfer = false;
            crossWait = false;
        }
        if (!r.arrived && p.x > sx + 40) {
            r.pass = true;
            r.arrived = true;
            r.departed = true;
            penal(STN[r.st].name + "を通過してしまいました（停車駅）", -100);
            p.si++;
            annNext = false;
            annSoon = false;
        }
        // crossing wait detection
        const ns = nsI >= 0 ? S[nsI] : null;
        if (ns && ns.aspect === 0 && ns.seg >= 0 && p.v === 0 && ns.x - p.x < 200 && (!r.arrived || r.departed || departReady(r))) {
            if (!crossWait) {
                crossWait = true;
                crossWaitSt = ns.seg;
                toast("単線区間：対向列車の到着を待っています（交換待ち）", "#ffe082");
                L("交換待ち開始 seg" + ns.seg);
                if (mode === "auto" || autoCrew)
                    announce("cross");
            }
        }
        else if (crossWait && ns && ns.aspect !== 0) {
            crossWait = false;
            toast("対向列車が到着しました。出発信号 進行！", "#a5d6a7");
            L("交換完了 seg" + crossWaitSt);
        }
        // auto crew
        if (autoCrew && phase === "run") {
            if (r.arrived && !r.departed && !r.pass) {
                if (!r.opened && clock - r.arr > 1.5 && p.v === 0) {
                    const ws = platSide(p, r.st);
                    if (ws !== 0) {
                        p.doorSide = ws;
                        p.doorOpen = true;
                        r.opened = true;
                        r.boarding = true;
                        snd.doorChime();
                        L("ドア開(自動) " + sideName(ws, 1));
                    }
                }
                if (r.st !== p.dest && p.doorOpen && r.board >= 1 && clock >= r.depS - 12 && annCloseT < r.arr)
                    announce("close");
                if (r.st !== p.dest && p.doorOpen && annCloseT > r.arr && clock - annCloseT > 3.5)
                    doorClose();
                if (r.st === 0 && p.si === 0) { /* */ }
            }
            else if (!r.arrived) {
                if (!annNext && p.v * 3.6 > 25)
                    announce("next");
                if (!annSoon && dStop < 450 && dStop > 50)
                    announce("soon");
            }
        }
        if (autoCrew && !depAnn && p.si === 0 && clock - recs[0].arr > 6) {
            depAnn = true;
            announce("dep");
        }
        // finish
        const lastR = recs[recs.length - 1];
        if (lastR.arrived && !finished && (lastR.opened || clock - lastR.arr > 25)) {
            finished = true;
            setTimeout(showResult, test ? 0 : 4000);
            L("終点到着 運転終了");
        }
    }
    function xingStep(dt) {
        for (const x of xst) {
            let act = false, up = false, dn = false;
            for (const t of trains) {
                if (t.state === "parked")
                    continue;
                if (Math.abs(zOn(t.path, x.c)) > 30)
                    continue;
                const ahead = (x.c - t.x) * t.dir, rearAhead = (x.c - (t.x - t.dir * 60)) * t.dir;
                const near = (ahead > -2 && ahead < Math.max(200, t.v * 28)) || (ahead <= -2 && rearAhead > -6);
                if (near) {
                    act = true;
                    if (t.dir > 0)
                        dn = true;
                    else
                        up = true;
                }
            }
            if (act && !x.active)
                x.warn = 0;
            x.active = act;
            x.dirUp = up;
            x.dirDn = dn;
            if (act) {
                x.warn += dt;
                x.flashT += dt;
                if (x.warn > 4) {
                    const was = x.arm;
                    x.arm = Math.min(1, x.arm + dt / 6);
                    if (was < 1 && x.arm >= 1)
                        x.downCount++;
                }
            }
            else {
                x.flashT = 0;
                x.arm = Math.max(0, x.arm - dt / 5);
            }
        }
    }
    function simStep(dt) {
        clock += dt;
        xingStep(dt);
        updateSegs();
        updateSignals();
        if (player && phase === "run")
            playerStep(dt);
        for (const t of trains) {
            if (!t.player)
                aiStep(t, dt);
            const tgt = t.doorOpen ? 1 : 0;
            if (t.doorT !== tgt)
                t.doorT = tgt > t.doorT ? Math.min(1, t.doorT + dt / 2.4) : Math.max(0, t.doorT - dt / 2.4);
        }
        if (player)
            for (const t of trains) {
                if (!meet.has(t.id))
                    continue;
                const sg = Math.sign(t.x - player.x);
                const pv = passSign.get(t.id);
                if (pv !== undefined && pv > 0 && sg < 0) {
                    crossings++;
                    let best = 0;
                    for (const s of route.seq)
                        if (Math.abs(STN[s].x - player.x) < Math.abs(STN[best].x - player.x))
                            best = s;
                    L("単線交換 成立 @" + STN[best].name + "（対向列車 #" + t.id + "）");
                    toast("単線交換：" + STN[best].name + "で対向列車と行き違いました", "#a5d6a7");
                }
                passSign.set(t.id, sg);
            }
        // random opposing traffic on double/quad
        spawnT -= dt;
        if (spawnT <= 0 && player && phase === "run") {
            spawnT = 110 + Math.random() * 60;
            const maxX = selDest === "main" ? 13000 : 9300;
            const x = Math.min(player.x + 2400, maxX);
            if (x > player.x + 900) {
                const ty = TYPES[Math.floor(Math.random() * 3)];
                const path = upPath("main", ty.quad);
                if (!trains.some((t) => t.dir < 0 && Math.abs(t.x - x) < 900 && Math.abs(zOn(t.path, x) - zOn(path, x)) < 0.8)) {
                    const st = (selDest === "main" ? ty.main : ty.branch.filter((s) => s <= 5)).filter((s) => STN[s].x < x - 100 && s <= 6).reverse();
                    if (st.length) {
                        const t = mkTrain(-1, path, ty, st, x, 0, "rand");
                        t.v = Math.min(limAt(t, x) * 0.9, 25);
                        trains.push(t);
                        L("対向列車出現 #" + t.id + " " + ty.name);
                    }
                }
            }
        }
        if (player) {
            const px = player.x;
            trains = trains.filter((t) => t.player || t.state === "parked" || t.ai.startsWith("cross") && t.state !== "done" || (t.dir < 0 ? t.x > px - 1500 && t.x > 300 : t.x < px + 1800 && t.x > px - 1500));
        }
        for (const tt of toasts)
            tt.t -= dt / Math.max(1, timeScale);
        toasts = toasts.filter((x) => x.t > 0);
        if (subT > 0)
            subT -= dt / Math.max(1, timeScale);
    }
    function showResult() {
        if (phase !== "run")
            return;
        phase = "result";
        const st = recs.slice(1).filter((r) => !r.pass);
        const avg = (f) => st.length ? Math.round(st.reduce((s, r) => s + f(r), 0) / st.length) : 0;
        const sp = avg((r) => r.stopPts), pu = avg((r) => r.punct), co = avg((r) => r.comfort), an = st.reduce((s, r) => s + r.ann, 0);
        const pen = penalties.reduce((s, x) => s + x.pts, 0);
        const total = Math.max(0, Math.round((sp + pu + co) / 3 * 10 + an + pen));
        const rank = total >= 950 ? "S" : total >= 850 ? "A" : total >= 700 ? "B" : total >= 500 ? "C" : "D";
        L("RESULT total=" + total + " rank=" + rank + " crossings=" + crossings);
        clearEl(resultBox);
        el("div", "font-size:22px;font-weight:800;margin-bottom:4px", "運転終了 — " + STN[player ? player.dest : 0].name + " 到着", resultBox);
        el("div", "font-size:13px;opacity:.8;margin-bottom:10px", (mode === "auto" ? "自動運転（参考記録）" : "手動運転") + "　単線交換 " + crossings + "回", resultBox);
        el("div", "font-size:44px;font-weight:900;color:#ffd54f", rank + "  " + total + "点", resultBox);
        const tb = el("table", "border-collapse:collapse;margin:10px 0;font-size:12.5px;width:100%", undefined, resultBox);
        const tr0 = el("tr", "", undefined, tb);
        for (const h of ["駅", "停止位置", "定時性", "乗り心地", "放送"])
            el("th", "text-align:left;padding:3px 6px;border-bottom:1px solid #555", h, tr0);
        for (const r of st) {
            const tr = el("tr", "", undefined, tb);
            const dl = Math.round(r.arr - r.arrS);
            for (const c of [STN[r.st].name, (r.err >= 0 ? "+" : "") + r.err.toFixed(2) + "m (" + r.stopPts + ")", (dl >= 0 ? "+" : "") + dl + "秒 (" + r.punct + ")", String(r.comfort), "+" + r.ann])
                el("td", "padding:3px 6px;border-bottom:1px solid #333", c, tr);
        }
        el("div", "font-size:13px;margin:4px 0", "平均：停止位置 " + sp + " / 定時性 " + pu + " / 乗り心地 " + co + "　放送ボーナス +" + an + "　減点 " + pen, resultBox);
        if (penalties.length)
            el("div", "font-size:12px;opacity:.85;max-height:80px;overflow:auto", penalties.map((x) => "・" + x.text + " " + x.pts).join("\n"), resultBox).style.whiteSpace = "pre-line";
        const bb = el("div", "display:flex;gap:8px;margin-top:12px;flex-wrap:wrap", undefined, resultBox);
        btn("もう一度", () => { resultWrap.style.display = "none"; begin(); }, bb, "#1e88e5");
        btn("列車を選び直す", () => { resultWrap.style.display = "none"; toMenu(); }, bb);
        resultWrap.style.display = "flex";
    }
    // ---- camera ----
    function camera(ox) {
        const p = player;
        if (!p)
            return { eye: [0, 10, 30], at: [0, 0, 0], fov: 0.8 };
        const xc = p.x - p.dir * FRONT_OFF, zc = zOn(p.path, xc);
        const tgtL = [xc - ox, 2.0, zc], tgt = toW(tgtL, ox);
        if (phase === "menu") {
            menuAz += 0.0016;
            const d = 70;
            return { eye: toW([tgtL[0] + d * Math.cos(0.35) * Math.sin(menuAz - 1.2), 2 + d * Math.sin(0.35), tgtL[2] + d * Math.cos(0.35) * Math.cos(menuAz - 1.2)], ox), at: tgt, fov: 0.8 };
        }
        const v = VIEWS[viewI];
        if (v === "フリー") {
            const O = W(ox, 0);
            if (fcam.follow || !fcam.init) {
                const tw = W(xc, zc);
                fcam.x = tw[0];
                fcam.z = tw[1];
                fcam.y = 2;
                fcam.init = true;
            }
            const ce = Math.cos(fcam.el), tx = fcam.x - O[0], tz = fcam.z - O[1];
            return { eye: [tx + fcam.d * ce * Math.sin(fcam.az), Math.max(0.3, fcam.y + fcam.d * Math.sin(fcam.el)), tz + fcam.d * ce * Math.cos(fcam.az)], at: [tx, fcam.y, tz], fov: 0.85 };
        }
        if (v === "運転台") {
            const M = carPose({ x: p.x, dir: p.dir, path: p.path, doorT: 0, doorSide: 0, band: "", band2: "", atlas: null, dist: 0, hideLead: true }, 0, ox);
            const tp = (q) => [M[0] * q[0] + M[4] * q[1] + M[8] * q[2] + M[12], M[1] * q[0] + M[5] * q[1] + M[9] * q[2] + M[13], M[2] * q[0] + M[6] * q[1] + M[10] * q[2] + M[14]];
            const ey = 2.55, fz = -0.45;
            const lx = 80 * Math.cos(cam.yaw), lz = 80 * Math.sin(cam.yaw);
            return { eye: tp([10.0, ey, fz]), at: tp([10.0 + lx, ey - 0.9 + cam.pitch * 80, fz + lz]), fov: 0.95 };
        }
        if (v === "沿線") {
            if (cam.tsX === 0 || (p.x - cam.tsX) * p.dir > 90)
                cam.tsX = p.x + p.dir * (p.v < 3 ? 140 : 320);
            const zt = zOn(p.path, cam.tsX);
            const bd = bandAt(world, cam.tsX);
            return { eye: toW(tunClamp([cam.tsX - ox, 1.6, Math.min(zt - 7, bd[0] - 4)], ox, zt), ox), at: toW([p.x - ox - p.dir * 25, 2.2, zOn(p.path, p.x - 25)], ox), fov: 0.7 };
        }
        let az = cam.az, elv = cam.el, d = cam.d;
        if (v === "側面") {
            az = cam.az + Math.PI / 2 - 0.35 + Math.PI;
            elv = cam.el - 0.08;
            d = cam.d * 1.05;
        }
        if (v === "俯瞰") {
            elv = Math.min(1.45, cam.el + 0.75);
            d = cam.d * 2.6;
        }
        const ce = Math.cos(elv);
        const eye = [tgtL[0] + d * ce * Math.sin(az), Math.max(0.5, tgtL[1] + d * Math.sin(elv)), tgtL[2] + d * ce * Math.cos(az)];
        return { eye: toW(tunClamp(eye, ox, zc), ox), at: tgt, fov: 0.8 };
    }
    function tunClamp(e, ox, zc) {
        const tn = tunAt(e[0] + ox);
        if (!tn)
            return e;
        const hw = tn[2] - 1.0;
        return [e[0], Math.min(e[1], 5.6), Math.max(-hw, Math.min(hw, e[2])) + 0 * zc];
    }
    function freeMove(dt) {
        if (VIEWS[viewI] !== "フリー" || keysDown.size === 0)
            return;
        const sp = Math.max(12, fcam.d * 0.9) * (keysDown.has("shift") ? 4 : 1) * dt;
        const fx = -Math.sin(fcam.az), fz = -Math.cos(fcam.az), rx = Math.cos(fcam.az), rz = -Math.sin(fcam.az);
        let mx = 0, mz = 0, my = 0;
        if (keysDown.has("w")) {
            mx += fx;
            mz += fz;
        }
        if (keysDown.has("s")) {
            mx -= fx;
            mz -= fz;
        }
        if (keysDown.has("d")) {
            mx += rx;
            mz += rz;
        }
        if (keysDown.has("a")) {
            mx -= rx;
            mz -= rz;
        }
        if (keysDown.has("e"))
            my += 1;
        if (keysDown.has("q"))
            my -= 1;
        if (mx || mz || my) {
            fcam.follow = false;
            fcam.x += mx * sp;
            fcam.z += mz * sp;
            fcam.y = Math.max(-0.5, Math.min(400, fcam.y + my * sp * 0.6));
        }
    }
    function freePan(dx, dy) {
        const k = fcam.d * 0.0018;
        const fx = -Math.sin(fcam.az), fz = -Math.cos(fcam.az), rx = Math.cos(fcam.az), rz = -Math.sin(fcam.az);
        fcam.follow = false;
        fcam.x += -dx * k * rx + dy * k * fx;
        fcam.z += -dx * k * rz + dy * k * fz;
    }
    // ---- HUD ----
    function rr(x, y, w, h, r, fill) { hctx.fillStyle = fill; hctx.beginPath(); hctx.moveTo(x + r, y); hctx.arcTo(x + w, y, x + w, y + h, r); hctx.arcTo(x + w, y + h, x, y + h, r); hctx.arcTo(x, y + h, x, y, r); hctx.arcTo(x, y, x + w, y, r); hctx.closePath(); hctx.fill(); }
    function txt(s, x, y, size, col, align = "left", bold = true) { hctx.font = (bold ? "bold " : "") + size + "px " + JPF; hctx.fillStyle = col; hctx.textAlign = align; hctx.textBaseline = "middle"; hctx.fillText(s, x, y); }
    function mapX(x, mx, mw) { return mx + 12 + (x / 20500) * (mw - 24); }
    function drawMap(x0, y0, w, h) {
        rr(x0, y0, w, h, 10, "rgba(10,14,20,0.78)");
        txt("路線図（架空）", x0 + 10, y0 + 13, 11, "#9fb3c8");
        const yM = y0 + 52, mx = x0;
        hctx.lineCap = "round";
        const line = (xa, xb, n) => { for (let i = 0; i < n; i++) {
            const off = (i - (n - 1) / 2) * 3;
            hctx.strokeStyle = "#cfd8dc";
            hctx.lineWidth = 1.4;
            hctx.beginPath();
            hctx.moveTo(mapX(xa, mx, w), yM + off);
            hctx.lineTo(mapX(xb, mx, w), yM + off);
            hctx.stroke();
        } };
        line(0, 6000, 4);
        line(6000, 13500, 2);
        line(13500, 20500, 1);
        for (const lx of [15500, 18000]) {
            hctx.strokeStyle = "#cfd8dc";
            hctx.beginPath();
            hctx.ellipse(mapX(lx, mx, w), yM, 9, 3, 0, 0, Math.PI * 2);
            hctx.stroke();
        }
        const bx0 = mapX(9500, mx, w), by0 = yM, bx1 = mapX(15000, mx, w), by1 = yM + 40;
        const bpt = (x) => { const k = Math.max(0, Math.min(1, (x - 9500) / 5500)); return [bx0 + (bx1 - bx0) * k, by0 + (by1 - by0) * Math.min(1, k * 2.2)]; };
        hctx.strokeStyle = "#cfd8dc";
        hctx.lineWidth = 1.4;
        hctx.beginPath();
        for (let x = 9500; x <= 15000; x += 100) {
            const q = bpt(x);
            if (x === 9500)
                hctx.moveTo(q[0], q[1]);
            else
                hctx.lineTo(q[0], q[1]);
        }
        hctx.stroke();
        {
            const q = bpt(12500);
            hctx.beginPath();
            hctx.ellipse(q[0], q[1], 9, 3, 0, 0, Math.PI * 2);
            hctx.stroke();
        }
        hctx.lineWidth = 5;
        hctx.strokeStyle = "rgba(90,70,50,0.95)";
        for (const tn of TUN_M) {
            hctx.beginPath();
            hctx.moveTo(mapX(tn[0], mx, w), yM);
            hctx.lineTo(mapX(tn[1], mx, w), yM);
            hctx.stroke();
        }
        for (const tn of TUN_B) {
            const a = bpt(tn[0]), b = bpt(tn[1]);
            hctx.beginPath();
            hctx.moveTo(a[0], a[1]);
            hctx.lineTo(b[0], b[1]);
            hctx.stroke();
        }
        hctx.lineWidth = 1.4;
        const xmark = (q, c) => { const xs2 = xst.find((s) => s.c === c); hctx.strokeStyle = xs2 && xs2.active ? "#ff5252" : "#ffd54f"; hctx.lineWidth = 1.6; hctx.beginPath(); hctx.moveTo(q[0] - 3, q[1] - 3); hctx.lineTo(q[0] + 3, q[1] + 3); hctx.moveTo(q[0] + 3, q[1] - 3); hctx.lineTo(q[0] - 3, q[1] + 3); hctx.stroke(); };
        for (const c of XING_C.concat(XING_M))
            xmark([mapX(c, mx, w), yM], c);
        for (const c of XING_B)
            xmark(bpt(c), c);
        hctx.lineWidth = 1.4;
        const myStops = player ? player.stops : [];
        const stDot = (q, st, below) => {
            const stop = myStops.includes(st);
            hctx.fillStyle = stop ? "#ffffff" : "#62727b";
            hctx.beginPath();
            hctx.arc(q[0], q[1], stop ? 3.6 : 2.6, 0, Math.PI * 2);
            hctx.fill();
            hctx.save();
            hctx.translate(q[0], q[1] + (below ? 10 : -10));
            hctx.rotate(below ? 0.5 : -0.5);
            txt(STN[st].name, 0, 0, 9.5, stop ? "#eceff1" : "#78909c", below ? "left" : "left", stop);
            hctx.restore();
        };
        for (let s = 0; s <= 9; s++)
            stDot([mapX(STN[s].x, mx, w), yM], s, false);
        stDot(bpt(12500), 10, true);
        stDot(bpt(15000), 11, true);
        txt("複々線", mapX(3000, mx, w), yM + 14, 9, "#90a4ae", "center", false);
        txt("複線", mapX(9800, mx, w) + 12, yM + 12, 9, "#90a4ae", "left", false);
        txt("単線", mapX(17000, mx, w), yM + 14, 9, "#90a4ae", "center", false);
        txt("支線（単線）", bpt(13600)[0], bpt(13600)[1] + 12, 9, "#90a4ae", "center", false);
        for (const t of trains) {
            if (t.state === "parked")
                continue;
            const onBranch = route.kind === "branch" && t.x > 9650 && Math.abs(zOn(t.path, Math.max(9800, t.x)) - zOn(world.player, Math.max(9800, t.x))) < 30;
            if (route.kind === "branch" && t.x > 9700 && !onBranch)
                continue;
            const q = onBranch ? bpt(t.x) : [mapX(t.x, mx, w), yM + (t.dir > 0 ? -5 : 5)];
            const s = t.player ? 7 : 5;
            hctx.fillStyle = t.player ? "#ffeb3b" : t.type.color;
            hctx.beginPath();
            hctx.moveTo(q[0] + t.dir * s, q[1]);
            hctx.lineTo(q[0] - t.dir * s * 0.7, q[1] - s * 0.7);
            hctx.lineTo(q[0] - t.dir * s * 0.7, q[1] + s * 0.7);
            hctx.closePath();
            hctx.fill();
            if (t.player) {
                hctx.strokeStyle = "#000";
                hctx.lineWidth = 1;
                hctx.stroke();
                txt("自列車", q[0], q[1] - 14, 10, "#ffeb3b", "center");
            }
        }
        txt("▶ 自列車　▲ 他列車　✕ 踏切　━ トンネル", x0 + 10, y0 + h - 10, 9.5, "#90a4ae", "left", false);
    }
    function drawGauge(cx, cy, r, v, lim) {
        hctx.fillStyle = "rgba(8,10,14,0.85)";
        hctx.beginPath();
        hctx.arc(cx, cy, r + 8, 0, Math.PI * 2);
        hctx.fill();
        const a0 = Math.PI * 0.75, span = Math.PI * 1.5, vmax = 130;
        const ang = (k) => a0 + (Math.min(vmax, k) / vmax) * span;
        hctx.strokeStyle = "#e53935";
        hctx.lineWidth = 5;
        hctx.beginPath();
        hctx.arc(cx, cy, r - 3, ang(lim), ang(vmax));
        hctx.stroke();
        for (let k = 0; k <= vmax; k += 5) {
            const a = ang(k), big = k % 10 === 0;
            hctx.strokeStyle = "#eceff1";
            hctx.lineWidth = big ? 2 : 1;
            hctx.beginPath();
            hctx.moveTo(cx + Math.cos(a) * (r - (big ? 12 : 7)), cy + Math.sin(a) * (r - (big ? 12 : 7)));
            hctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
            hctx.stroke();
            if (k % 20 === 0)
                txt(String(k), cx + Math.cos(a) * (r - 24), cy + Math.sin(a) * (r - 24), 10, "#cfd8dc", "center");
        }
        const a = ang(v);
        hctx.strokeStyle = "#ffffff";
        hctx.lineWidth = 3;
        hctx.beginPath();
        hctx.moveTo(cx, cy);
        hctx.lineTo(cx + Math.cos(a) * (r - 10), cy + Math.sin(a) * (r - 10));
        hctx.stroke();
        hctx.fillStyle = "#ff7043";
        hctx.beginPath();
        hctx.arc(cx, cy, 5, 0, Math.PI * 2);
        hctx.fill();
        txt(String(Math.round(v)), cx, cy + r * 0.45, 22, "#ffffff", "center");
        txt("km/h", cx, cy + r * 0.45 + 16, 9, "#b0bec5", "center");
    }
    function drawHUD() {
        const dpr = Math.min(window.devicePixelRatio || 1, 2), W = hud.clientWidth, H = hud.clientHeight;
        if (hud.width !== Math.round(W * dpr) || hud.height !== Math.round(H * dpr)) {
            hud.width = Math.round(W * dpr);
            hud.height = Math.round(H * dpr);
        }
        hctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        hctx.clearRect(0, 0, W, H);
        const p = player;
        if (!p || phase === "menu")
            return;
        const r = curRec();
        const lim = Math.min(limNow(p), yLim / 3.6) * 3.6;
        const vk = p.v * 3.6;
        const small = W < 640;
        if (VIEWS[viewI] === "運転台") {
            hctx.fillStyle = "#16181b";
            hctx.beginPath();
            hctx.moveTo(0, H);
            hctx.lineTo(0, H * 0.74);
            hctx.lineTo(W * 0.18, H * 0.7);
            hctx.lineTo(W * 0.82, H * 0.7);
            hctx.lineTo(W, H * 0.74);
            hctx.lineTo(W, H);
            hctx.closePath();
            hctx.fill();
            hctx.fillStyle = "#24272b";
            hctx.fillRect(0, H * 0.7 - 6, W, 6);
            hctx.fillStyle = "#121315";
            hctx.fillRect(0, 0, W, H * 0.06);
            hctx.beginPath();
            hctx.moveTo(W * 0.035, 0);
            hctx.lineTo(W * 0.075, 0);
            hctx.lineTo(W * 0.06, H * 0.7);
            hctx.lineTo(W * 0.0, H * 0.72);
            hctx.lineTo(0, 0);
            hctx.closePath();
            hctx.fill();
            hctx.beginPath();
            hctx.moveTo(W * 0.965, 0);
            hctx.lineTo(W * 0.925, 0);
            hctx.lineTo(W * 0.94, H * 0.7);
            hctx.lineTo(W, H * 0.72);
            hctx.lineTo(W, 0);
            hctx.closePath();
            hctx.fill();
        }
        // info panel
        const ix = 10, iy = 10, iw = small ? 220 : 270;
        rr(ix, iy, iw, 112, 10, "rgba(10,14,20,0.78)");
        rr(ix + 8, iy + 8, 64, 24, 4, p.type.color);
        txt(p.type.name, ix + 40, iy + 20, p.type.name.length > 2 ? 12 : 14, "#111", "center");
        txt(STN[p.dest].name + " 行", ix + 80, iy + 20, 16, "#fff");
        txt(hms(clock), ix + iw - 10, iy + 20, 13, "#b2ff59", "right");
        if (r) {
            const at = r.arrived && !r.departed;
            const sx = stopFront(r.st, 1), d = sx - p.x;
            txt(at ? "停車中：" + STN[r.st].name : "次は " + STN[r.st].name, ix + 10, iy + 46, 15, "#fff");
            txt(at ? "発 " + hms(r.depS) : "着 " + hms(r.arrS) + "　" + (d > 1000 ? (d / 1000).toFixed(2) + "km" : Math.max(0, d).toFixed(0) + "m"), ix + 10, iy + 68, 12.5, "#cfd8dc");
            const delay = at ? clock - r.depS : clock - r.arrS;
            const dly = at ? Math.max(0, clock - r.depS) : Math.max(0, clock - r.arrS);
            txt(dly > 15 ? "遅れ " + Math.floor(dly / 60) + "分" + Math.floor(dly % 60) + "秒" : "定時", ix + iw - 10, iy + 68, 12.5, dly > 15 ? "#ffab91" : "#a5d6a7", "right");
            void delay;
            const ws = platSideAt(r.st);
            txt("ホーム：" + (ws === 2 ? "両側" : ws ? sideName(ws, 1) + "側" : "－") + "　" + (mode === "auto" ? "自動運転" : "手動運転") + (autoCrew ? "・車掌自動" : ""), ix + 10, iy + 90, 11.5, "#b0bec5");
            if (at && r.boarding && r.board < 1) {
                rr(ix + 10, iy + 100, (iw - 20), 5, 2, "rgba(255,255,255,0.15)");
                rr(ix + 10, iy + 100, (iw - 20) * r.board, 5, 2, "#4fc3f7");
            }
            if (at && r.board >= 1 && p.doorOpen)
                txt("乗降完了 → ドア閉", ix + iw - 10, iy + 90, 11.5, "#ffe082", "right");
            // stop guide
            if (!at && d < 350 && d > -15) {
                const gw = Math.min(360, W * 0.5), gx = W / 2 - gw / 2, gy = small ? 132 : 14;
                rr(gx, gy, gw, 46, 8, "rgba(10,14,20,0.8)");
                txt("停止位置まで " + d.toFixed(d < 20 ? 2 : 0) + " m", W / 2, gy + 14, 14, d < 0 ? "#ff8a80" : "#fff", "center");
                const sc = d > 50 ? 300 : d > 10 ? 50 : 10, k = Math.max(-1, Math.min(1, -d / sc));
                hctx.fillStyle = "rgba(255,255,255,0.25)";
                hctx.fillRect(gx + 14, gy + 32, gw - 28, 4);
                hctx.fillStyle = "#ffeb3b";
                hctx.fillRect(W / 2 - 1, gy + 26, 2, 16);
                hctx.fillStyle = "#4fc3f7";
                hctx.beginPath();
                const nx = W / 2 + k * (gw / 2 - 14);
                hctx.moveTo(nx, gy + 30);
                hctx.lineTo(nx - 6, gy + 42);
                hctx.lineTo(nx + 6, gy + 42);
                hctx.fill();
                txt("±" + sc + "m", gx + gw - 12, gy + 14, 10, "#90a4ae", "right", false);
            }
        }
        if (showMap && !small) {
            const mw = Math.min(470, W * 0.42);
            drawMap(W - mw - 10, 10, mw, 128);
        }
        // gauge
        const gr = small ? 52 : 66, gcx = 18 + gr, gcy = H - 64 - gr - (small ? 40 : 6);
        drawGauge(gcx, gcy, gr, vk, lim);
        // notch ladder
        const nx = gcx + gr + 18, nh = small ? 10 : 12.5, ny = gcy - nh * 7;
        rr(nx - 6, ny - 10, 46, nh * 14 + 12, 6, "rgba(8,10,14,0.82)");
        NOTCH_L.forEach((lb, i) => { const val = i === 0 ? -8 : i <= 7 ? -(8 - i) : i - 8; const on = val === notch; const y = ny + i * nh; if (on)
            rr(nx - 3, y - nh / 2 + 1, 40, nh - 1, 3, val < 0 ? "#e53935" : val > 0 ? "#1e88e5" : "#546e7a"); txt(lb, nx + 17, y + 1, small ? 8.5 : 10, on ? "#fff" : "#90a4ae", "center", on); });
        // signal & limit
        const S = world.sigs;
        const ni = S.findIndex((s) => s.x > p.x + 0.5);
        const sx0 = nx + 52, sy0 = gcy - 58;
        rr(sx0, sy0, 112, 118, 8, "rgba(8,10,14,0.82)");
        if (ni >= 0) {
            const s = S[ni];
            txt(s.kind + "信号", sx0 + 56, sy0 + 13, 11, "#cfd8dc", "center");
            rr(sx0 + 14, sy0 + 24, 26, 64, 6, "#000");
            const cols = ["#ff3b30", "#ffcc00", "#33dd66"];
            for (let k = 0; k < 3; k++) {
                const on = (2 - k) === s.aspect;
                hctx.fillStyle = on ? cols[2 - k] : "#262a2e";
                hctx.beginPath();
                hctx.arc(sx0 + 27, sy0 + 34 + k * 22, 8, 0, Math.PI * 2);
                hctx.fill();
            }
            txt(["停止", "注意", "進行"][s.aspect], sx0 + 76, sy0 + 42, 15, cols[s.aspect], "center");
            txt(Math.round(s.x - p.x) + "m", sx0 + 76, sy0 + 64, 12, "#fff", "center");
        }
        rr(sx0 + 10, sy0 + 94, 92, 18, 4, "#fff");
        txt((curveR(route, p.x) > 0 ? "曲線 制限 " : "制限 ") + Math.round(lim), sx0 + 56, sy0 + 103, 12, "#c62828", "center");
        // next limit
        let nl = -1, nd = 0;
        for (let dd = 10; dd < 1200; dd += 10) {
            const l = limAt(p, p.x + dd) * 3.6;
            if (l < lim - 1) {
                nl = l;
                nd = dd;
                break;
            }
        }
        if (nl > 0)
            txt("→ " + (curveR(route, p.x + nd) > 0 ? "曲線" : "") + Math.round(nl) + " (" + nd + "m先)", sx0 + 56, sy0 + 126, 10.5, "#ffcc80", "center");
        // lamps
        const lx = sx0 + 124, ly = sy0 + 4;
        const lamp = (label, on, col, y) => { rr(lx, y, 64, 20, 4, on ? col : "rgba(8,10,14,0.82)"); txt(label, lx + 32, y + 10, 11, on ? "#111" : "#78909c", "center"); };
        lamp("戸閉", p.doorT === 0 && !p.doorOpen, "#ffb300", ly);
        lamp("ATS", ats, "#ff5252", ly + 24);
        lamp(mode === "auto" ? "ATO" : "手動", true, mode === "auto" ? "#69f0ae" : "#90caf9", ly + 48);
        lamp("×" + timeScale, timeScale > 1, "#ce93d8", ly + 72);
        if (crossWait) {
            rr(W / 2 - 170, H * 0.36, 340, 34, 8, "rgba(60,40,0,0.85)");
            txt("単線交換：対向列車を待っています", W / 2, H * 0.36 + 17, 15, "#ffe082", "center");
        }
        // toasts
        toasts.forEach((tt, i) => { const y = (small ? 190 : 72) + i * 26; hctx.globalAlpha = Math.min(1, tt.t); rr(W / 2 - 230, y, 460, 22, 6, "rgba(10,14,20,0.8)"); txt(tt.text, W / 2, y + 11, 12.5, tt.col, "center"); hctx.globalAlpha = 1; });
        if (subT > 0 && subtitle) {
            hctx.font = "bold 14px " + JPF;
            const tw = Math.min(W - 40, hctx.measureText(subtitle).width + 30);
            rr(W / 2 - tw / 2, H - 104, tw, 30, 8, "rgba(0,0,0,0.75)");
            hctx.save();
            hctx.beginPath();
            hctx.rect(W / 2 - tw / 2, H - 104, tw, 30);
            hctx.clip();
            txt("📢 " + subtitle, W / 2, H - 89, 13.5, "#fff", "center");
            hctx.restore();
        }
        if (paused) {
            rr(W / 2 - 80, H / 2 - 24, 160, 48, 10, "rgba(0,0,0,0.75)");
            txt("一時停止中", W / 2, H / 2, 18, "#fff", "center");
        }
    }
    // ---- DOM controls ----
    const btnCss = "background:rgba(20,26,34,0.88);color:#f2f2f2;border:1px solid rgba(255,255,255,0.18);border-radius:7px;padding:7px 10px;font-size:12.5px;font-weight:700;cursor:pointer;font-family:inherit;white-space:nowrap;";
    function btn(label, fn, parent, bg) {
        const b = el("button", btnCss + (bg ? "background:" + bg + ";" : ""), label, parent);
        b.addEventListener("click", (e) => { e.stopPropagation(); snd.init(); fn(); root.focus(); });
        b.addEventListener("pointerdown", (e) => e.stopPropagation());
        return b;
    }
    const bar = el("div", "position:absolute;left:0;right:0;bottom:0;display:flex;flex-wrap:wrap;gap:5px;padding:6px 8px;justify-content:center;background:linear-gradient(transparent,rgba(0,0,0,0.55));display:none", undefined, root);
    const grp = () => el("div", "display:flex;gap:4px;align-items:center", undefined, bar);
    const g1 = grp();
    btn("◀ ブレーキ", () => setNotch(notch - 1), g1, "#8e2a2a");
    btn("N", () => setNotch(0), g1);
    btn("力行 ▶", () => setNotch(notch + 1), g1, "#1d4f91");
    btn("非常", () => setNotch(-8), g1, "#c62828");
    const g2 = grp();
    btn("◁ 左ドア開", () => doorOpen(-1), g2);
    btn("ドア閉", () => doorClose(), g2, "#6d4c00");
    btn("右ドア開 ▷", () => doorOpen(1), g2);
    const g3 = grp();
    const annBtn = btn("📢 放送 ▾", () => { annMenu.style.display = annMenu.style.display === "none" ? "flex" : "none"; }, g3);
    void annBtn;
    btn("警笛", () => { snd.horn(); toast("ファーン！"); }, g3);
    const g4 = grp();
    const viewBtn = btn("視点: " + VIEWS[viewI], () => { viewI = (viewI + 1) % VIEWS.length; cam.tsX = 0; viewBtn.textContent = "視点: " + VIEWS[viewI]; }, g4);
    const modeBtn = btn("自動運転", () => toggleMode(), g4);
    const crewBtn = btn("車掌: 自動", () => { autoCrew = !autoCrew; crewBtn.textContent = "車掌: " + (autoCrew ? "自動" : "手動"); }, g4);
    const tsBtn = btn("×1", () => { timeScale = timeScale === 1 ? 2 : timeScale === 2 ? 4 : 1; tsBtn.textContent = "×" + timeScale; }, g4);
    const g5 = grp();
    btn("地図", () => { showMap = !showMap; }, g5);
    const sndBtn = btn("音: ON", () => { snd.on = !snd.on; speech = snd.on; sndBtn.textContent = "音: " + (snd.on ? "ON" : "OFF"); if (!snd.on && voiceOK)
        window.speechSynthesis.cancel(); }, g5);
    btn("⏸", () => { paused = !paused; }, g5);
    btn("？", () => { helpWrap.style.display = "flex"; paused = true; }, g5);
    btn("終了", () => toMenu(), g5);
    const annMenu = el("div", "position:absolute;bottom:52px;left:50%;transform:translateX(-50%);display:none;flex-wrap:wrap;gap:5px;max-width:560px;justify-content:center;padding:8px;background:rgba(10,14,20,0.92);border-radius:10px;border:1px solid rgba(255,255,255,0.15)", undefined, root);
    [["dep", "1 発車案内"], ["next", "2 次は〇〇"], ["soon", "3 まもなく"], ["close", "4 ドアが閉まります"], ["xfer", "5 乗換案内"], ["cross", "6 交換待ち"], ["term", "7 終点"], ["delay", "8 遅延お詫び"]].forEach((a) => btn(a[1], () => { announce(a[0]); annMenu.style.display = "none"; }, annMenu));
    function setNotch(n) { if (mode === "auto") {
        toggleMode();
    } notch = Math.max(-8, Math.min(5, n)); snd.click(); }
    function toggleMode() { mode = mode === "auto" ? "manual" : "auto"; modeBtn.textContent = mode === "auto" ? "自動運転" : "手動運転"; if (mode === "manual") {
        notch = player && player.v < 0.1 ? -5 : 0;
        toast("手動運転に切り替えました（↑力行 / ↓ブレーキ）", "#90caf9");
    }
    else
        toast("自動運転（ATO）に切り替えました", "#69f0ae"); L("モード " + mode); }
    // menu
    const menuWrap = el("div", "position:absolute;inset:0;display:flex;align-items:center;justify-content:center;padding:12px;background:rgba(5,8,12,0.35)", undefined, root);
    const menu = el("div", "background:rgba(12,16,22,0.93);border:1px solid rgba(255,255,255,0.14);border-radius:14px;padding:16px 18px;max-width:560px;width:100%;max-height:100%;overflow:auto;box-sizing:border-box", undefined, menuWrap);
    const resultWrap = el("div", "position:absolute;inset:0;display:none;align-items:center;justify-content:center;padding:12px;background:rgba(5,8,12,0.5)", undefined, root);
    const resultBox = el("div", "background:rgba(12,16,22,0.95);border:1px solid rgba(255,255,255,0.14);border-radius:14px;padding:16px 18px;max-width:560px;width:100%;max-height:100%;overflow:auto;box-sizing:border-box", undefined, resultWrap);
    const helpWrap = el("div", "position:absolute;inset:0;display:none;align-items:center;justify-content:center;padding:12px;background:rgba(5,8,12,0.55)", undefined, root);
    const help = el("div", "background:rgba(12,16,22,0.96);border:1px solid rgba(255,255,255,0.14);border-radius:14px;padding:16px 18px;max-width:560px;width:100%;max-height:100%;overflow:auto;box-sizing:border-box;font-size:13px;line-height:1.7;white-space:pre-line", undefined, helpWrap);
    help.textContent = "【操作方法】\n↑ / W：力行側へ（P1〜P5）　↓ / S：ブレーキ側へ（B1〜B7）\nSpace：ノッチオフ（N）　E：非常ブレーキ\nA：左ドア開　D：右ドア開　F：ドア閉\n1〜8：車内放送（発車案内・次は・まもなく・ドア閉・乗換・交換待ち・終点・遅延）\nH：警笛　C：視点切替　M：自動/手動　T：時間倍率　P：一時停止\nドラッグ：視点回転（運転台では見回し）　ホイール/ピンチ：ズーム\n【フリー視点】（C で「フリー」に切替）\n左ドラッグ：回転　右ドラッグ / Shift+ドラッグ / 2本指ドラッグ：平行移動　ホイール / ピンチ：ズーム\nW A S D：前後左右へ移動　Q / E：下降 / 上昇　Shift押しながら：高速　G：列車追従 ON/OFF　R：リセット\n※フリー視点中は W/S/A/D/E が移動に割り当てられます。運転は ↑ / ↓ / Space と画面ボタンで行えます。\n\n【ルール】\n・信号：緑=進行、黄=注意（45km/h以下）、赤=停止。赤信号冒進や速度超過はATSが作動し減点。\n・停車駅では停止位置目標（±0.3m以内で満点）に止め、ホーム側のドアを開けます。\n・単線区間では交換駅で対向列車の到着を待ち、出発信号が進行になってから発車します。\n・採点：停止位置精度・定時性・乗り心地（急なノッチ操作や停止時の衝動で減点）＋放送ボーナス。\n・路線・駅名はすべて架空です。";
    btn("閉じる", () => { helpWrap.style.display = "none"; paused = false; }, help, "#1e88e5");
    function buildMenu() {
        clearEl(menu);
        el("div", "font-size:21px;font-weight:900;letter-spacing:.02em", "桜ヶ丘電鉄 運転シミュレーター", menu);
        el("div", "font-size:12px;opacity:.75;margin:2px 0 10px", "架空の路線です。4面8線の桜ヶ丘中央から、複々線・複線・単線を経て終点 湖畔（2面2線）へ。青葉から支線が分岐し、終点 温泉口（2面1線）へ向かいます。", menu);
        const row = (label) => { el("div", "font-size:12px;opacity:.7;margin:8px 0 4px", label, menu); return el("div", "display:flex;gap:6px;flex-wrap:wrap", undefined, menu); };
        const r1 = row("行先");
        for (const d of [["main", "本線 湖畔 行き"], ["branch", "支線直通 温泉口 行き"]])
            btn(d[1], () => { selDest = d[0]; if (selDest === "branch" && (selType === "E" || selType === "X"))
                selType = "R"; buildMenu(); }, r1, selDest === d[0] ? "#1e88e5" : undefined);
        const r2 = row("種別");
        for (const t of TYPES) {
            const ok = selDest === "main" || t.branch.length > 0;
            const b = btn(t.name, () => { if (ok) {
                selType = t.id;
                buildMenu();
            } }, r2, selType === t.id ? t.band : undefined);
            if (!ok) {
                b.style.opacity = "0.35";
                b.title = "支線には直通しません";
            }
        }
        const r3 = row("運転モード");
        for (const m of [["auto", "自動運転（ATO）"], ["manual", "手動運転"]])
            btn(m[1], () => { selMode = m[0]; buildMenu(); }, r3, selMode === m[0] ? "#2e7d32" : undefined);
        const ty = TYPES.find((t) => t.id === selType) ?? TYPES[0];
        const stops = selDest === "main" ? ty.main : ty.branch;
        el("div", "font-size:12px;opacity:.7;margin:10px 0 3px", "停車駅", menu);
        el("div", "font-size:13px;line-height:1.6", stops.map((s) => STN[s].name).join(" → "), menu);
        el("div", "font-size:11.5px;opacity:.65;margin-top:6px", "単線区間では " + (selDest === "main" ? "山辺・霧ヶ峰" : "学園前") + " で対向列車と交換します。操作は「？」ボタンかキーボード（↑↓・A/D/F・1〜8）で。", menu);
        const go = el("div", "display:flex;gap:8px;margin-top:14px;flex-wrap:wrap", undefined, menu);
        btn("▶ 運転開始", () => begin(), go, "#e65100").style.fontSize = "15px";
        btn("操作方法", () => { helpWrap.style.display = "flex"; }, go);
    }
    function begin() { setup(); phase = "run"; paused = false; menuWrap.style.display = "none"; bar.style.display = "flex"; viewI = selMode === "manual" ? 0 : 1; viewBtn.textContent = "視点: " + VIEWS[viewI]; modeBtn.textContent = mode === "auto" ? "自動運転" : "手動運転"; crewBtn.textContent = "車掌: " + (autoCrew ? "自動" : "手動"); R.ensureChunks(player ? player.x : 0, 99); root.focus(); }
    function toMenu() { phase = "menu"; resultWrap.style.display = "none"; bar.style.display = "none"; annMenu.style.display = "none"; menuWrap.style.display = "flex"; setupPreview(); buildMenu(); if (voiceOK)
        window.speechSynthesis.cancel(); }
    function setupPreview() { setup(); phase = "menu"; }
    // ---- input ----
    const onKey = (e) => {
        if (phase !== "run")
            return;
        const k = e.key.toLowerCase();
        let used = true;
        if (VIEWS[viewI] === "フリー" && ["w", "a", "s", "d", "q", "e", "shift", "g", "r"].includes(k)) {
            if (k === "g") {
                fcam.follow = !fcam.follow;
                toast(fcam.follow ? "フリー視点：列車追従 ON" : "フリー視点：追従 OFF", "#b3e5fc");
            }
            else if (k === "r") {
                fcam.follow = true;
                fcam.az = 0.9;
                fcam.el = 0.32;
                fcam.d = 70;
            }
            else
                keysDown.add(k);
            e.preventDefault();
            return;
        }
        if (k === "arrowup" || k === "w")
            setNotch(notch + 1);
        else if (k === "arrowdown" || k === "s")
            setNotch(notch - 1);
        else if (k === " ")
            setNotch(0);
        else if (k === "e")
            setNotch(-8);
        else if (k === "a")
            doorOpen(-1);
        else if (k === "d")
            doorOpen(1);
        else if (k === "f")
            doorClose();
        else if (k === "h")
            snd.horn();
        else if (k === "c") {
            viewI = (viewI + 1) % VIEWS.length;
            cam.tsX = 0;
            viewBtn.textContent = "視点: " + VIEWS[viewI];
        }
        else if (k === "m")
            toggleMode();
        else if (k === "t") {
            timeScale = timeScale === 1 ? 2 : timeScale === 2 ? 4 : 1;
            tsBtn.textContent = "×" + timeScale;
        }
        else if (k === "p" || k === "escape")
            paused = !paused;
        else if (k >= "1" && k <= "8")
            announce(["dep", "next", "soon", "close", "xfer", "cross", "term", "delay"][Number(k) - 1]);
        else
            used = false;
        if (used) {
            e.preventDefault();
            snd.init();
        }
    };
    root.addEventListener("keydown", onKey);
    const onKeyUp = (e) => { keysDown.delete(e.key.toLowerCase()); };
    const onBlur = () => { keysDown.clear(); };
    root.addEventListener("keyup", onKeyUp);
    root.addEventListener("blur", onBlur);
    const ptrs = new Map();
    const onDown = (e) => { ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY, pan: e.button === 2 || e.button === 1 || e.shiftKey }); try {
        cv.setPointerCapture(e.pointerId);
    }
    catch (_x) { /* */ } root.focus(); annMenu.style.display = "none"; };
    const onMove = (e) => {
        const q = ptrs.get(e.pointerId);
        if (!q)
            return;
        if (VIEWS[viewI] === "フリー") {
            const dx = e.clientX - q.x, dy = e.clientY - q.y;
            if (ptrs.size === 1) {
                if (q.pan || e.shiftKey)
                    freePan(dx, dy);
                else {
                    fcam.az -= dx * 0.006;
                    fcam.el = Math.max(-0.15, Math.min(1.5, fcam.el + dy * 0.004));
                }
                q.x = e.clientX;
                q.y = e.clientY;
            }
            else {
                const ps = Array.from(ptrs.values()).slice(0, 2);
                const d0 = Math.hypot(ps[0].x - ps[1].x, ps[0].y - ps[1].y);
                const m0x = (ps[0].x + ps[1].x) / 2, m0y = (ps[0].y + ps[1].y) / 2;
                q.x = e.clientX;
                q.y = e.clientY;
                const d1 = Math.hypot(ps[0].x - ps[1].x, ps[0].y - ps[1].y);
                const m1x = (ps[0].x + ps[1].x) / 2, m1y = (ps[0].y + ps[1].y) / 2;
                if (d0 > 1 && d1 > 1)
                    fcam.d = Math.max(3, Math.min(1500, fcam.d * d0 / d1));
                freePan(m1x - m0x, m1y - m0y);
            }
            return;
        }
        if (ptrs.size === 1) {
            const dx = e.clientX - q.x, dy = e.clientY - q.y;
            if (VIEWS[viewI] === "運転台") {
                cam.yaw = Math.max(-1.2, Math.min(1.2, cam.yaw - dx * 0.004));
                cam.pitch = Math.max(-0.005, Math.min(0.005, cam.pitch + dy * 0.00002));
            }
            else {
                cam.az -= dx * 0.006;
                cam.el = Math.max(-0.05, Math.min(1.4, cam.el + dy * 0.004));
            }
            q.x = e.clientX;
            q.y = e.clientY;
        }
        else {
            const ps = Array.from(ptrs.values()).slice(0, 2);
            const d0 = Math.hypot(ps[0].x - ps[1].x, ps[0].y - ps[1].y);
            q.x = e.clientX;
            q.y = e.clientY;
            const d1 = Math.hypot(ps[0].x - ps[1].x, ps[0].y - ps[1].y);
            if (d0 > 1 && d1 > 1)
                cam.d = Math.max(8, Math.min(250, cam.d * d0 / d1));
        }
    };
    const onUp = (e) => { ptrs.delete(e.pointerId); };
    const onWheel = (e) => { e.preventDefault(); if (VIEWS[viewI] === "フリー") {
        fcam.d = Math.max(3, Math.min(1500, fcam.d * Math.exp(e.deltaY * 0.0012)));
        return;
    } cam.d = Math.max(8, Math.min(250, cam.d * Math.exp(e.deltaY * 0.001))); };
    cv.addEventListener("pointerdown", onDown);
    cv.addEventListener("pointermove", onMove);
    cv.addEventListener("pointerup", onUp);
    cv.addEventListener("pointercancel", onUp);
    cv.addEventListener("wheel", onWheel, { passive: false });
    const onCtx = (e) => { e.preventDefault(); };
    cv.addEventListener("contextmenu", onCtx);
    // ---- loop ----
    let alive = true, raf = 0, last = performance.now(), acc = 0, frameDt = 0.016;
    const resize = () => { const dpr = Math.min(window.devicePixelRatio || 1, 1.5); const w = Math.max(1, Math.round(cv.clientWidth * dpr)), h = Math.max(1, Math.round(cv.clientHeight * dpr)); if (cv.width !== w || cv.height !== h) {
        cv.width = w;
        cv.height = h;
    } };
    const ro = new ResizeObserver(resize);
    ro.observe(cv);
    resize();
    function renderFrame() {
        const p = player;
        if (!p)
            return;
        const ox = Math.floor(p.x / 512) * 512;
        const c = camera(ox), vw = VIEWS[viewI], O = W(ox, 0);
        const cs = vw === "運転台" ? p.x + 300 * p.dir : vw === "フリー" ? projS(fcam.x, fcam.z)[0] : projS(c.eye[0] + O[0], c.eye[2] + O[1])[0];
        R.ensureChunks(cs, vw === "フリー" ? 2 : 1);
        for (const t of trains)
            t.hideLead = t.player && phase === "run" && VIEWS[viewI] === "運転台";
        const lamps = [];
        for (const s of world.sigs) {
            if (s.x < p.x - 300 || s.x > p.x + 1600)
                continue;
            lamps.push({ x: s.x, z: s.z, k: s.aspect === 0 ? 0 : s.aspect === 1 ? 1 : 2, col: s.aspect === 0 ? "#ff2a1a" : s.aspect === 1 ? "#ffc21a" : "#2aff6a" });
        }
        const xc = p.x - p.dir * FRONT_OFF;
        const rx = xst.filter((x) => Math.abs(x.c - cs) < 1600).map((x) => ({ units: x.units, arm: x.arm, flash: x.active ? (Math.floor(x.flashT * 2.6) % 2) : -1, dirUp: x.active && x.dirUp, dirDn: x.active && x.dirDn }));
        const foc = vw === "フリー" ? [c.at[0], 0, c.at[2]] : toW([xc - ox, 0, zOn(p.path, xc)], ox);
        R.render(c, ox, trains, lamps, foc, rx);
        let bl = 0;
        if (phase === "run" && !paused) {
            const ew = [c.eye[0] + O[0], c.eye[2] + O[1]];
            for (const x of xst)
                if (x.active) {
                    const xw = W(x.c, 0);
                    const d = Math.hypot(xw[0] - ew[0], xw[1] - ew[1]);
                    bl = Math.max(bl, 1 - d / 450);
                }
        }
        snd.bell(bl, frameDt);
        drawHUD();
    }
    function tick(now) {
        if (!alive)
            return;
        const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
        last = now;
        frameDt = dt;
        freeMove(dt);
        if (!paused && (phase === "run" || phase === "result")) {
            acc += dt * timeScale;
            let n = 0;
            while (acc >= 0.05 && n < 40) {
                simStep(0.05);
                acc -= 0.05;
                n++;
            }
            if (n >= 40)
                acc = 0;
        }
        if (player)
            snd.update(phase === "run" && !paused ? player.v : 0, player.aAct);
        renderFrame();
        raf = requestAnimationFrame(tick);
    }
    setupPreview();
    buildMenu();
    R.ensureChunks(0, 99);
    raf = requestAnimationFrame(tick);
    return {
        dispose() { alive = false; cancelAnimationFrame(raf); ro.disconnect(); root.removeEventListener("keydown", onKey); root.removeEventListener("keyup", onKeyUp); root.removeEventListener("blur", onBlur); if (voiceOK)
            window.speechSynthesis.cancel(); if (snd.ctx)
            void snd.ctx.close(); R.dispose(); clearEl(root); },
        debug: {
            start(type, dest, m) { selType = type; selDest = dest; selMode = m; begin(); },
            fast(sec) { const n = Math.round(sec / 0.05); for (let i = 0; i < n; i++) {
                simStep(0.05);
                if (phase !== "run")
                    break;
            } },
            state() { return { phase, x: player ? player.x : 0, v: player ? player.v * 3.6 : 0, clock: hms(clock), si: player ? player.si : 0, crossings, log: log.slice(), trains: trains.map((t) => t.ai + "#" + t.id + "@" + Math.round(t.x) + ":" + t.state), segs: route.segs.map((s) => s.res), result: resultBox.textContent, xings: xst.map((x) => ({ c: x.c, arm: Math.round(x.arm * 100) / 100, active: x.active, down: x.downCount })), free: { ...fcam }, keys: Array.from(keysDown) }; },
            freeCam(o) { if (o.s !== undefined) {
                const q = W(o.s, o.n ?? 0);
                fcam.x = q[0];
                fcam.z = q[1];
                fcam.follow = false;
                fcam.init = true;
            } Object.assign(fcam, o); },
            freeStep(sec) { freeMove(sec); },
            view(i) { viewI = i; cam.tsX = 0; viewBtn.textContent = "視点: " + VIEWS[viewI]; },
            scale(k) { timeScale = k; },
        },
    };
}
