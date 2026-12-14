
// ================= RENDERER =================
interface CarMesh { st: Mesh; gl: Mesh; dL: Mesh; dR: Mesh; gL: Mesh; gR: Mesh; dLn: Mesh; dRn: Mesh; gLn: Mesh; gRn: Mesh; lab: Mesh }
interface ChunkM { ci: number; op: Mesh; lab: Mesh }
interface RTrain { x: number; dir: number; path: Pt[]; doorT: number; doorSide: number; band: string; band2: string; atlas: WebGLTexture | null; dist: number; hideLead: boolean }
interface RLamp { x: number; z: number; k: number; col: string }
interface RCam { eye: V3; at: V3; fov: number }
const FRONT_OFF = 29.9;
function carPose(t: RTrain, k: number, ox: number): M4 {
  const off = [20, 0, -20][k];
  const xc = t.x - t.dir * FRONT_OFF + t.dir * off;
  const zf = zOn(t.path, xc + 6.9), zr = zOn(t.path, xc - 6.9);
  let a = -Math.atan2(zf - zr, 13.8); if (t.dir < 0) a += Math.PI;
  return mmul(mT(xc - ox, 0, (zf + zr) / 2), mRY(a));
}
class Renderer {
  gl: WebGLRenderingContext; cv: HTMLCanvasElement;
  cars: CarMesh[] = []; wheel: Mesh; lamp: Mesh; skyBuf: WebGLBuffer | null;
  pMain: WebGLProgram; pDepth: WebGLProgram; pSky: WebGLProgram;
  u: Record<string, WebGLUniformLocation | null> = {}; ud: Record<string, WebGLUniformLocation | null> = {}; us: Record<string, WebGLUniformLocation | null> = {};
  shTex: WebGLTexture | null; fbo: WebGLFramebuffer | null; SR: number;
  signTex: WebGLTexture | null = null;
  chunks = new Map<number, ChunkM>(); world: World | null = null;
  atlases = new Map<string, WebGLTexture>();
  shadows = true; frameN = 0;
  constructor(cv: HTMLCanvasElement) {
    this.cv = cv;
    const opts: WebGLContextAttributes = { antialias: true, alpha: false, powerPreference: "high-performance" };
    const gl0 = (cv.getContext("webgl", opts) ?? cv.getContext("experimental-webgl", opts)) as unknown as WebGLRenderingContext | null;
    if (!gl0) throw new Error("このブラウザではWebGLを利用できません");
    const gl = gl0; this.gl = gl;
    const xf: Xf = { M: ident() };
    const defs = [{ cab: true, lead: true, mir: false, motor: false }, { cab: false, lead: false, mir: false, motor: true }, { cab: true, lead: false, mir: true, motor: false }];
    defs.forEach((c, i) => {
      const G: Geos = { st: new Geo(xf), gl: new Geo(xf), dL: new Geo(xf), dR: new Geo(xf), gL: new Geo(xf), gR: new Geo(xf), dLn: new Geo(xf), dRn: new Geo(xf), gLn: new Geo(xf), gRn: new Geo(xf), lab: new Geo(xf) };
      xf.M = c.mir ? mRY(Math.PI) : ident();
      buildCar(G, c.cab, c.lead, c.mir, i, c.motor);
      xf.M = ident();
      if (i === 1) { gangway(G.st, 10); gangway(G.st, -10); }
      this.cars.push({ st: this.mk(G.st.d), gl: this.mk(G.gl.d), dL: this.mk(G.dL.d), dR: this.mk(G.dR.d), gL: this.mk(G.gL.d), gR: this.mk(G.gR.d), dLn: this.mk(G.dLn.d), dRn: this.mk(G.dRn.d), gLn: this.mk(G.gLn.d), gRn: this.mk(G.gRn.d), lab: this.mk(G.lab.d) });
    });
    const wg = new Geo(xf); wheelset(wg); this.wheel = this.mk(wg.d);
    const lg = new Geo(xf); lg.set("#ffffff", 0.2, 0, 1, 3.0); lg.box(-0.37, -0.115, -0.115, -0.335, 0.115, 0.115); this.lamp = this.mk(lg.d);
    this.skyBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.skyBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const shd = (type: number, s: string): WebGLShader => { const o = gl.createShader(type); if (!o) throw new Error("shader"); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error("shader: " + gl.getShaderInfoLog(o)); return o; };
    const prg = (vs: string, fs: string, at: string[]): WebGLProgram => {
      const p = gl.createProgram(); if (!p) throw new Error("program");
      gl.attachShader(p, shd(gl.VERTEX_SHADER, vs)); gl.attachShader(p, shd(gl.FRAGMENT_SHADER, fs));
      at.forEach((a, i) => gl.bindAttribLocation(p, i, a)); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error("link: " + gl.getProgramInfoLog(p)); return p;
    };
    this.pMain = prg(VS_MAIN, FS_MAIN, ["aP", "aN", "aC", "aM", "aU"]); this.pDepth = prg(VS_DEPTH, FS_DEPTH, ["aP"]); this.pSky = prg(VS_SKY, FS_SKY, ["aP"]);
    for (const n of ["uVP", "uModel", "uCam", "uSun", "uSA", "uSB", "uLVP", "uSh", "uTex", "uUseTex", "uAlpha", "uShRes", "uFogD"]) this.u[n] = gl.getUniformLocation(this.pMain, n);
    for (const n of ["uVP", "uModel"]) this.ud[n] = gl.getUniformLocation(this.pDepth, n);
    for (const n of ["uF", "uR", "uU", "uTx", "uTy", "uSun"]) this.us[n] = gl.getUniformLocation(this.pSky, n);
    const maxT = Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE) as number, gl.getParameter(gl.MAX_RENDERBUFFER_SIZE) as number);
    this.SR = maxT >= 2048 ? 2048 : 1024;
    this.shTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.shTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, this.SR, this.SR, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.fbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.shTex, 0);
    const rbo = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, rbo); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, this.SR, this.SR);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rbo);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    for (let i = 0; i < 5; i++) gl.enableVertexAttribArray(i);
  }
  mk(d: number[] | Float32Array): Mesh {
    const gl = this.gl; const a = d instanceof Float32Array ? d : new Float32Array(d);
    const b = gl.createBuffer(); if (!b) throw new Error("buffer");
    gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW); return { buf: b, n: a.length / FL };
  }
  free(m: Mesh): void { this.gl.deleteBuffer(m.buf); }
  texFrom(c: HTMLCanvasElement, old: WebGLTexture | null): WebGLTexture | null {
    const gl = this.gl; const t = old ?? gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return t;
  }
  setWorld(w: World): void {
    for (const c of this.chunks.values()) { this.free(c.op); this.free(c.lab); }
    this.chunks.clear(); this.world = w;
    const c = document.createElement("canvas"); c.width = SIGN_W; c.height = SIGN_H;
    const ctx = c.getContext("2d"); if (!ctx) throw new Error("2d"); drawSigns(ctx, w.route);
    this.signTex = this.texFrom(c, this.signTex);
  }
  atlasFor(key: string, p: Preset): WebGLTexture | null {
    const ex = this.atlases.get(key); if (ex) return ex;
    const c = document.createElement("canvas"); c.width = AW; c.height = AH;
    const ctx = c.getContext("2d"); if (!ctx) return null; drawAtlas(ctx, p);
    const t = this.texFrom(c, null); if (t) this.atlases.set(key, t); return t;
  }
  ensureChunks(cx: number, budget: number): number {
    const w = this.world; if (!w) return 0;
    const lo = Math.floor((Math.max(w.route.xMin, cx - 450)) / CH), hi = Math.floor(Math.min(w.route.xMax + 200, cx + 1500) / CH);
    let made = 0;
    const want: number[] = []; for (let i = lo; i <= hi; i++) if (!this.chunks.has(i)) want.push(i);
    want.sort((a, b) => Math.abs(a * CH + CH / 2 - cx) - Math.abs(b * CH + CH / 2 - cx));
    for (const ci of want) {
      if (made >= budget) break;
      const xf: Xf = { M: ident() }; const g = new Geo(xf), lab = new Geo(xf);
      buildChunk(w, ci, g, lab);
      this.chunks.set(ci, { ci, op: this.mk(g.d), lab: this.mk(lab.d) }); made++;
    }
    for (const [ci, c] of this.chunks) if (ci < lo - 2 || ci > hi + 2) { this.free(c.op); this.free(c.lab); this.chunks.delete(ci); }
    return want.length - made;
  }
  bindMesh(m: Mesh): void {
    const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, m.buf); const S = FL * 4;
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, S, 0); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, S, 12); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, S, 24);
    gl.vertexAttribPointer(3, 4, gl.FLOAT, false, S, 36); gl.vertexAttribPointer(4, 2, gl.FLOAT, false, S, 52);
  }
  render(cam: RCam, ox: number, trains: RTrain[], lamps: RLamp[], focus: V3): void {
    const gl = this.gl, cv = this.cv, u = this.u;
    const w = cv.width, h = cv.height; if (w < 2 || h < 2) return;
    const asp = w / h; this.frameN++;
    const sun = norm3([0.45, 0.78, 0.5]);
    const fc: V3 = [Math.round(focus[0] / 4) * 4, 0, Math.round(focus[2] / 4) * 4];
    const lightVP = mmul(mOrtho(-48, 48, -48, 48, 10, 320), mLook(add3(fc, sc3(sun, 160)), fc, [0, 1, 0]));
    const I = ident();
    const items: { m: Mesh; M: M4; sa: string; sb: string; tex: WebGLTexture | null; glass: boolean }[] = [];
    for (const t of trains) {
      const dx = t.x - ox - focus[0]; const camd = Math.hypot(t.x - ox - cam.eye[0], zOn(t.path, t.x) - cam.eye[2]);
      if (camd > 1700) continue;
      for (let k = 0; k < 3; k++) {
        const cm = this.cars[k], M = carPose(t, k, ox);
        if (k === 0 && t.hideLead) continue;
        const e = t.doorT * t.doorT * (3 - 2 * t.doorT);
        const pOpen = t.doorSide === 2 || t.doorSide * t.dir > 0, nOpen = t.doorSide === 2 || t.doorSide * t.dir < 0;
        const mL = mmul(M, mT(-e * 0.64, 0, 0)), mR = mmul(M, mT(e * 0.64, 0, 0));
        items.push({ m: cm.st, M, sa: t.band, sb: t.band2, tex: null, glass: false });
        items.push({ m: cm.dL, M: pOpen ? mL : M, sa: t.band, sb: t.band2, tex: null, glass: false }, { m: cm.dR, M: pOpen ? mR : M, sa: t.band, sb: t.band2, tex: null, glass: false });
        items.push({ m: cm.dLn, M: nOpen ? mL : M, sa: t.band, sb: t.band2, tex: null, glass: false }, { m: cm.dRn, M: nOpen ? mR : M, sa: t.band, sb: t.band2, tex: null, glass: false });
        items.push({ m: cm.lab, M, sa: t.band, sb: t.band2, tex: t.atlas, glass: false });
        items.push({ m: cm.gl, M, sa: t.band, sb: t.band2, tex: null, glass: true });
        items.push({ m: cm.gL, M: pOpen ? mL : M, sa: t.band, sb: t.band2, tex: null, glass: true }, { m: cm.gR, M: pOpen ? mR : M, sa: t.band, sb: t.band2, tex: null, glass: true });
        items.push({ m: cm.gLn, M: nOpen ? mL : M, sa: t.band, sb: t.band2, tex: null, glass: true }, { m: cm.gRn, M: nOpen ? mR : M, sa: t.band, sb: t.band2, tex: null, glass: true });
        if (camd < 400) { const ang = -t.dist / 0.43 * t.dir; for (const bx of [-6.9, 6.9]) for (const o of [-1.05, 1.05]) items.push({ m: this.wheel, M: mmul(M, mmul(mT(bx + o, 0.43, 0), mRZ(ang))), sa: t.band, sb: t.band2, tex: null, glass: false }); }
      }
      void dx;
    }
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
    const chunkList = Array.from(this.chunks.values());
    if (this.shadows) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo); gl.viewport(0, 0, this.SR, this.SR); gl.clearColor(1, 1, 1, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.useProgram(this.pDepth); gl.uniformMatrix4fv(this.ud.uVP, false, lightVP);
      for (const it of items) { if (it.glass || it.tex) continue; if (Math.abs(it.M[12] - fc[0]) > 70) continue; gl.uniformMatrix4fv(this.ud.uModel, false, it.M); this.bindMesh(it.m); gl.drawArrays(gl.TRIANGLES, 0, it.m.n); }
      for (const c of chunkList) { const cx = c.ci * CH - ox; if (cx > fc[0] + 60 || cx + CH < fc[0] - 60) continue; gl.uniformMatrix4fv(this.ud.uModel, false, mT(cx, 0, 0)); this.bindMesh(c.op); gl.drawArrays(gl.TRIANGLES, 0, c.op.n); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    gl.viewport(0, 0, w, h); gl.clearColor(0.8, 0.86, 0.93, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const pos = cam.eye; const near = 0.08;
    const vp = mmul(mPersp(cam.fov, asp, near, 3000), mLook(pos, cam.at, [0, 1, 0]));
    const f = norm3(sub3(cam.at, pos)), rt = norm3(cross3(f, [0, 1, 0])), up = cross3(rt, f);
    gl.disable(gl.DEPTH_TEST); gl.depthMask(false); gl.useProgram(this.pSky);
    gl.uniform3fv(this.us.uF, f); gl.uniform3fv(this.us.uR, rt); gl.uniform3fv(this.us.uU, up); gl.uniform1f(this.us.uTx, Math.tan(cam.fov / 2) * asp); gl.uniform1f(this.us.uTy, Math.tan(cam.fov / 2)); gl.uniform3fv(this.us.uSun, sun);
    for (let i = 1; i < 5; i++) gl.disableVertexAttribArray(i);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.skyBuf); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0); gl.drawArrays(gl.TRIANGLES, 0, 3);
    for (let i = 1; i < 5; i++) gl.enableVertexAttribArray(i);
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.useProgram(this.pMain);
    gl.uniformMatrix4fv(u.uVP, false, vp); gl.uniform3fv(u.uCam, pos); gl.uniform3fv(u.uSun, sun);
    gl.uniformMatrix4fv(u.uLVP, false, this.shadows ? lightVP : mOrtho(-0.001, 0.001, -0.001, 0.001, 0, 0.001)); gl.uniform1f(u.uShRes, this.SR); gl.uniform1f(u.uFogD, 0.0016);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.shTex); gl.uniform1i(u.uSh, 0);
    gl.activeTexture(gl.TEXTURE1); gl.uniform1i(u.uTex, 1);
    gl.uniform1f(u.uUseTex, 0); gl.uniform1f(u.uAlpha, 1);
    const draw = (m: Mesh, M: M4): void => { if (m.n === 0) return; gl.uniformMatrix4fv(u.uModel, false, M); this.bindMesh(m); gl.drawArrays(gl.TRIANGLES, 0, m.n); };
    gl.uniform3fv(u.uSA, [1, 1, 1]); gl.uniform3fv(u.uSB, [1, 1, 1]);
    for (const c of chunkList) draw(c.op, mT(c.ci * CH - ox, 0, 0));
    for (const l of lamps) { gl.uniform3fv(u.uSA, hex(l.col)); draw(this.lamp, mT(l.x - ox, 3.32 + l.k * 0.45, l.z)); }
    let lastSA = "", lastSB = "";
    for (const it of items) { if (it.glass || it.tex) continue; if (it.sa !== lastSA) { gl.uniform3fv(u.uSA, hex(it.sa)); lastSA = it.sa; } if (it.sb !== lastSB) { gl.uniform3fv(u.uSB, hex(it.sb)); lastSB = it.sb; } draw(it.m, it.M); }
    gl.uniform1f(u.uUseTex, 1);
    gl.bindTexture(gl.TEXTURE_2D, this.signTex); for (const c of chunkList) draw(c.lab, mT(c.ci * CH - ox, 0, 0));
    for (const it of items) { if (!it.tex) continue; gl.bindTexture(gl.TEXTURE_2D, it.tex); draw(it.m, it.M); }
    gl.uniform1f(u.uUseTex, 0);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.uniform1f(u.uAlpha, 0.42);
    for (const it of items) if (it.glass) draw(it.m, it.M);
    gl.depthMask(true); gl.disable(gl.BLEND); gl.uniform1f(u.uAlpha, 1);
  }
  dispose(): void { const ext = this.gl.getExtension("WEBGL_lose_context"); if (ext) ext.loseContext(); }
}
