
// ================= GAME / UI =================
interface GameHandle { dispose(): void; debug: { start(type: string, dest: string, mode: string): void; fast(sec: number): void; state(): Record<string, unknown>; view(i: number): void; scale(k: number): void; freeCam(o: Record<string, number | boolean>): void; freeStep(sec: number): void } }
const VIEWS = ["運転台", "後方追従", "側面", "沿線", "俯瞰", "フリー"];
const NOTCH_L = ["EB", "B7", "B6", "B5", "B4", "B3", "B2", "B1", "N", "P1", "P2", "P3", "P4", "P5"];
function hms(s: number): string { s = Math.max(0, Math.floor(s)); const h = Math.floor(s / 3600) % 24, m = Math.floor(s / 60) % 60, x = s % 60; return String(h).padStart(2, "0") + ":" + String(m).padStart(2, "0") + ":" + String(x).padStart(2, "0"); }
function hm(s: number): string { return hms(s).slice(0, 5) + "'" + hms(s).slice(6, 8); }
function clearEl(e: HTMLElement): void { while (e.firstChild) e.removeChild(e.firstChild); }
function el(tag: string, css: string, txt?: string, parent?: HTMLElement): HTMLElement { const e = document.createElement(tag); e.style.cssText = css; if (txt !== undefined) e.textContent = txt; if (parent) parent.appendChild(e); return e; }

class Snd {
  ctx: AudioContext | null = null; mg: GainNode | null = null; o1: OscillatorNode | null = null; o2: OscillatorNode | null = null; ng: GainNode | null = null; nf: BiquadFilterNode | null = null; on = true;
  init(): void {
    if (this.ctx) return;
    try {
      const AC = (window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }).AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return; const c = new AC(); this.ctx = c;
      const mg = c.createGain(); mg.gain.value = 0; const lp = c.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 1800;
      mg.connect(lp); lp.connect(c.destination); this.mg = mg;
      this.o1 = c.createOscillator(); this.o1.type = "sawtooth"; this.o1.connect(mg); this.o1.start();
      this.o2 = c.createOscillator(); this.o2.type = "triangle"; this.o2.connect(mg); this.o2.start();
      const len = c.sampleRate * 2, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      const ns = c.createBufferSource(); ns.buffer = buf; ns.loop = true; const nf = c.createBiquadFilter(); nf.type = "lowpass"; nf.frequency.value = 400; const ng = c.createGain(); ng.gain.value = 0;
      ns.connect(nf); nf.connect(ng); ng.connect(c.destination); ns.start(); this.ng = ng; this.nf = nf;
    } catch (_e) { this.ctx = null; }
  }
  update(v: number, a: number): void {
    const c = this.ctx; if (!c || !this.mg || !this.o1 || !this.o2 || !this.ng || !this.nf) return;
    const k = v * 3.6, t = c.currentTime;
    const f = k < 1 ? 0 : k < 12 ? 260 + k * 30 : k < 45 ? 280 + (k - 12) * 24 : 400 + (k - 45) * 14;
    this.o1.frequency.setTargetAtTime(Math.max(40, f), t, 0.05); this.o2.frequency.setTargetAtTime(Math.max(40, f * 1.5), t, 0.05);
    const g = this.on && k > 0.5 ? Math.min(0.05, Math.abs(a) * 0.06) : 0; this.mg.gain.setTargetAtTime(g, t, 0.1);
    this.ng.gain.setTargetAtTime(this.on ? Math.min(0.12, k / 900) : 0, t, 0.2); this.nf.frequency.setTargetAtTime(250 + k * 6, t, 0.2);
  }
  tone(freqs: number[], dur: number, type: OscillatorType, vol: number): void {
    const c = this.ctx; if (!c || !this.on) return; let t = c.currentTime + 0.01;
    for (const f of freqs) { const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + dur + 0.05); t += dur * 0.62; }
  }
  click(): void { const c = this.ctx; if (!c || !this.on) return; const o = c.createOscillator(), g = c.createGain(); o.type = "square"; o.frequency.value = 90; const t = c.currentTime; g.gain.setValueAtTime(0.07, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.06); o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + 0.08); }
  horn(): void { this.tone([440, 440], 0.7, "square", 0.05); }
  chime(): void { this.tone([988, 784], 0.6, "sine", 0.12); }
  doorChime(): void { this.tone([1175, 880, 1175, 880], 0.32, "sine", 0.09); }
  bellT = 0; bellOn = true;
  bell(level: number, dt: number): void {
    const c = this.ctx; if (!c || !this.on || !this.bellOn || level <= 0.01) { this.bellT = 0; return; }
    this.bellT -= dt; if (this.bellT > 0) return; this.bellT = 0.42;
    const t = c.currentTime + 0.005, v = Math.min(0.06, 0.06 * level);
    for (const f of [740, 1480]) { const o = c.createOscillator(), g = c.createGain(); o.type = f > 1000 ? "sine" : "square"; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(f > 1000 ? v * 0.5 : v, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.3); o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + 0.33); }
  }
}

function startGame(root: HTMLElement, opt?: { test?: boolean }): GameHandle {
  const test = !!(opt && opt.test);
  clearEl(root);
  root.style.cssText = "position:relative;width:100%;height:100%;overflow:hidden;background:#0d1117;font-family:" + JPF + ";user-select:none;-webkit-user-select:none;touch-action:none;outline:none;color:#f2f2f2";
  root.tabIndex = 0;
  const cv = el("canvas", "position:absolute;inset:0;width:100%;height:100%;display:block", undefined, root) as HTMLCanvasElement;
  const hud = el("canvas", "position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none", undefined, root) as HTMLCanvasElement;
  const hctx0 = hud.getContext("2d"); if (!hctx0) throw new Error("2d");
  const hctx: CanvasRenderingContext2D = hctx0;
  let R: Renderer;
  try { R = new Renderer(cv); } catch (e) { el("div", "position:absolute;inset:0;display:flex;align-items:center;justify-content:center;padding:24px;text-align:center", String(e), root); return { dispose(): void { clearEl(root); }, debug: { freeCam(): void { /**/ }, freeStep(): void { /**/ }, start(): void { /**/ }, fast(): void { /**/ }, state(): Record<string, unknown> { return { error: String(e) }; }, view(): void { /**/ }, scale(): void { /**/ } } }; }
  const snd = new Snd();
  // ---- state ----
  let route: Route = buildRoute("main"); setAlign(route); let world: World = { route, sigs: [], player: [] };
  interface XS { c: number; units: XUnit[]; arm: number; warn: number; active: boolean; flashT: number; dirUp: boolean; dirDn: boolean; downCount: number }
  let xst: XS[] = [];
  const fcam = { x: 0, y: 2, z: 0, az: 0.9, el: 0.32, d: 70, follow: true, init: false };
  const keysDown = new Set<string>();
  let trains: GT[] = []; let player: GT | null = null; let recs: Rec[] = [];
  let clock = 8 * 3600 + 30 * 60, phase = "menu", mode = "auto", autoCrew = true, timeScale = 1, viewI = 1, paused = false, showMap = true, speech = true, nextId = 1;
  let selType = "R", selDest = "main", selMode = "auto";
  let notch = 0, ats = false, atsReason = "", yLim = 999, lastSigIdx = -1, overArm = true;
  let jerkPen = 0, lastA = 0, stopImpulse = 0, annNext = false, annSoon = false, annCloseT = -999, annXfer = false;
  let penalties: { t: number; text: string; pts: number }[] = [];
  const log: string[] = [];
  let toasts: { text: string; t: number; col: string }[] = [];
  let depAnn = false, subtitle = "", subT = 0, crossWait = false, crossWaitSt = -1, crossings = 0, spawnT = 60, finished = false, menuAz = 0;
  const passSign = new Map<number, number>(); const meet = new Map<number, number>();
  const cam = { az: -Math.PI / 2 + 0.35, el: 0.25, d: 40, yaw: 0, pitch: 0, tsX: 0 };
  const L = (s: string): void => { log.push(hms(clock) + " " + s); if (log.length > 400) log.shift(); };
  const toast = (text: string, col = "#ffffff"): void => { toasts.push({ text, t: 5, col }); if (toasts.length > 5) toasts.shift(); };
  const penal = (text: string, pts: number): void => { penalties.push({ t: clock, text, pts }); toast(text + "  " + pts + "点", "#ff8a80"); L("減点 " + text); };

  const preset = (t: GT): Preset => ({ name: "", line: (t.player ? "1" : "2") + String(100 + t.id).slice(-2) + t.type.id, say: "", a: t.band, b: t.band2, type: t.type.name, typeColor: t.type.color, dest: STN[t.dest].name });
  function mkTrain(dir: number, path: Pt[], type: TypeDef, stops: number[], x: number, dest: number, ai: string): GT {
    const Lm = makeLim(route, path);
    const t: GT = { id: nextId++, dir, path, lim: Lm.lim, lx0: Lm.x0, x, v: 0, aAct: 0, aCmd: 0, type, dest, stops, si: 0, state: "run", dwellT: 0, doorT: 0, doorOpen: false, doorSide: 0, atlas: null, atlasKey: "", band: type.band, band2: type.band2, player: false, trig: 0, dist: 0, hideLead: false, ai, arrT: 0 };
    t.atlasKey = type.id + ":" + dest + ":" + t.id % 3; t.atlas = R.atlasFor(t.atlasKey, preset(t)); return t;
  }
  function platSide(t: GT, st: number): number {
    const xc = t.x - t.dir * 30, zt = zOn(t.path, xc); let s = 0;
    for (const p of route.plats) { if (p.st !== st || xc < p.x0 - 10 || xc > p.x1 + 10) continue; if (Math.abs(p.z1 - (zt - 1.6)) < 0.5 || Math.abs(p.z1 - (zt - 1.8)) < 0.3) s = s === 1 ? 2 : -1; if (Math.abs(p.z0 - (zt + 1.6)) < 0.5 || Math.abs(p.z0 - (zt + 1.8)) < 0.3) s = s === -1 ? 2 : 1; }
    return s;
  }
  function sideName(ws: number, dir: number): string { if (ws === 2) return "両"; return ws * dir < 0 ? "左" : "右"; }

  function setup(): void {
    const type = TYPES.find((t) => t.id === selType) ?? TYPES[0];
    route = buildRoute(selDest); setAlign(route);
    xst = route.xings.map((c) => ({ c, units: xingUnits(route, c), arm: 0, warn: 0, active: false, flashT: 0, dirUp: false, dirDn: false, downCount: 0 }));
    fcam.init = false; fcam.follow = true;
    const stops = selDest === "main" ? type.main : type.branch;
    const ppath = downPath(selDest, type.quad);
    const sigs: Sig[] = [];
    const pend = (st: number): number => { let m = 0; for (const p of route.plats) if (p.st === st && Math.abs(zOn(ppath, (p.x0 + p.x1) / 2) - (p.z0 + p.z1) / 2) < 12) m = Math.max(m, p.x1); return m; };
    for (let i = 0; i < route.seq.length - 1; i++) { const st = route.seq[i]; sigs.push({ x: pend(st) + 8, z: 0, kind: "出発", st, seg: -1, aspect: 2 }); }
    const homes = selDest === "main" ? [9220, 13300, 15050, 17550, 20000] : [8900, 12050, 14700];
    for (const hx of homes) sigs.push({ x: hx, z: 0, kind: hx === 13300 ? "閉塞" : "場内", st: -1, seg: -1, aspect: 2 });
    sigs.sort((a, b) => a.x - b.x);
    const all: Sig[] = [];
    for (let i = 0; i < sigs.length; i++) {
      all.push(sigs[i]);
      if (i < sigs.length - 1) { const gap = sigs[i + 1].x - sigs[i].x; if (gap > 1500) { const n = Math.ceil(gap / 1200); for (let k = 1; k < n; k++) all.push({ x: Math.round(sigs[i].x + (gap * k) / n), z: 0, kind: "閉塞", st: -1, seg: -1, aspect: 2 }); } }
    }
    for (const s of all) s.z = zOn(ppath, s.x) - 2.15;
    route.segs.forEach((sg, k) => { let best = -1; all.forEach((s, i) => { if (s.x < sg.a) best = i; }); if (best >= 0) all[best].seg = k; });
    world = { route, sigs: all, player: ppath };
    R.setWorld(world);
    trains = []; nextId = 1; meet.clear();
    const p = mkTrain(1, ppath, type, stops, stopFront(0, 1), stops[stops.length - 1], "player");
    p.player = true; p.si = 0; trains.push(p); player = p;
    // timetable
    const rt = simRunTimes(route, ppath, stops);
    const loops = selDest === "main" ? [7, 8] : [10];
    recs = []; let tm = clock + 50;
    stops.forEach((st, i) => {
      if (i > 0) { let run = rt[i - 1] * 1.0 + 2; for (const lp of loops) { const lx = STN[lp].x; if (!stops.includes(lp) && lx > STN[stops[i - 1]].x && lx < STN[st].x) run += 35; } tm += run; tm = Math.ceil(tm / 5) * 5; }
      const dw = i === 0 ? 0 : loops.includes(st) ? 40 : st === 5 || st === 2 ? 35 : 25;
      const r: Rec = { st, arrS: tm, depS: tm + dw, arrived: i === 0, arr: clock, departed: false, dep: 0, err: 0, stopPts: 0, punct: 0, comfort: 0, ann: 0, opened: i === 0, closed: false, board: 0, boarding: i === 0, pass: false, notes: [] };
      if (i === 0) { r.arrS = clock; r.depS = tm; }
      tm = r.depS; recs.push(r);
    });
    p.doorSide = platSide(p, 0); p.doorOpen = true; p.doorT = 1;
    // parked trains at origin
    const parkT = type.quad === "L" ? [1, 3, 6] : [1, 5, 7];
    parkT.forEach((ti, k) => { const ty = TYPES[(k + 1) % 4]; const pt = mkTrain(1, P_TERM[ti], ty, [], stopFront(0, 1), selDest === "main" ? 9 : 11, "parked"); pt.state = "parked"; trains.push(pt); });
    // parallel quad train
    const oq = type.quad === "L" ? "R" : "L"; const oty = TYPES.find((t) => t.quad === oq && t.id !== "X") ?? TYPES[0];
    const op = mkTrain(1, downPath(selDest, oq), oty, (selDest === "main" ? oty.main : oty.branch).filter((s) => s <= 3), stopFront(0, 1) + (oq === "L" ? 0 : -4), 4, "para");
    op.si = 1; op.state = "dwell"; op.dwellT = 20 - (recs[0].depS - clock) - (oq === "R" ? 20 : 0); op.doorOpen = true; op.doorT = 1; op.doorSide = platSide(op, 0); trains.push(op);
    // scripted opposing trains for single-track crossings
    if (selDest === "main") {
      const u1 = mkTrain(-1, upPath("main", "L"), TYPES[0], [8, 7, 6, 5, 4], stopFront(8, -1), 0, "cross1"); u1.state = "hold"; u1.trig = 12300; u1.si = 1; u1.dest = 0; meet.set(u1.id, 7); trains.push(u1);
      const u2 = mkTrain(-1, upPath("main", "L"), TYPES[1], [9, 8, 7, 6, 5], stopFront(9, -1), 0, "cross2"); u2.state = "hold"; u2.trig = 15700; u2.si = 1; meet.set(u2.id, 8); trains.push(u2);
    } else {
      const b1 = mkTrain(-1, upPath("branch", "L"), TYPES[0], [11, 10, 5], stopFront(11, -1), 5, "crossB"); b1.state = "hold"; b1.trig = 9300; b1.si = 1; meet.set(b1.id, 10); trains.push(b1);
    }
    notch = -5; ats = false; yLim = 999; passSign.clear(); lastSigIdx = -1; jerkPen = 0; stopImpulse = 0; penalties = []; toasts = []; crossings = 0; crossWait = false; finished = false;
    annNext = false; annSoon = false; annCloseT = -999; annXfer = false; spawnT = 40; log.length = 0; depAnn = false;
    mode = selMode; autoCrew = selMode === "auto"; cam.tsX = 0;
    L("運転開始 " + type.name + " " + STN[p.dest].name + "行き (" + (mode === "auto" ? "自動" : "手動") + ")");
  }

  // ---- announcements ----
  const voiceOK = typeof window !== "undefined" && "speechSynthesis" in window;
  function say(text: string, key: string): void {
    subtitle = text; subT = Math.max(6, text.length * 0.16); snd.chime(); L("放送[" + key + "] " + text);
    if (speech && voiceOK && !test) {
      try {
        const ss = window.speechSynthesis; ss.cancel();
        const u = new SpeechSynthesisUtterance(text); u.lang = "ja-JP"; u.rate = 1.0; u.pitch = 1.05;
        const vs = ss.getVoices().filter((v) => v.lang && v.lang.toLowerCase().startsWith("ja")); if (vs.length) u.voice = vs[0];
        setTimeout(() => { try { ss.speak(u); } catch (_e) { /* */ } }, 700);
      } catch (_e) { /* */ }
    }
  }
  function playerTimeAt(st: number): number {
    const r0 = recs.find((r) => r.st === st); if (r0) return r0.depS;
    const x = STN[st].x; for (let i = 0; i < recs.length - 1; i++) { const a = STN[recs[i].st].x, b = STN[recs[i + 1].st].x; if (x > a && x < b) return recs[i].depS + (recs[i + 1].arrS - recs[i].depS) * (x - a) / (b - a); }
    return clock;
  }
  function curRec(): Rec | null { if (!player) return null; return recs[Math.min(player.si, recs.length - 1)] ?? null; }
  function announce(key: string): void {
    const p = player; if (!p) return; const r = curRec(); if (!r) return;
    const st = STN[r.st], last = player !== null && r.st === p.dest, typ = p.type.name, dest = STN[p.dest].name;
    const atStation = r.arrived && !r.departed;
    const nxt = atStation ? recs[p.si + 1] : r; const ns = nxt ? STN[nxt.st] : st;
    let text = "";
    if (key === "dep") { const list = p.stops.slice(1).map((s) => STN[s].name).join("、"); text = "ご案内いたします。この電車は、" + typ + "、" + dest + "行きです。" + (p.type.id !== "L" ? "停車駅は、" + list + "です。" : "各駅に停まります。") ; }
    else if (key === "next") { const lastN = nxt ? nxt.st === p.dest : false; const ws = platSideAt(nxt ? nxt.st : r.st); text = (lastN ? "次は、終点、" + ns.name + "です。" : "次は、" + ns.name + "、" + ns.name + "です。") + (ws !== 0 ? "お出口は" + (ws === 2 ? "両側" : sideName(ws, 1) + "側") + "です。" : "") + (ns.xfer ? ns.name + "では、" + ns.xfer + "。" : ""); if (!atStation && !annNext) { annNext = true; r.ann += 5; } }
    else if (key === "soon") { text = "まもなく、" + (last ? "終点、" : "") + st.name + "です。" + (last ? "お忘れ物のないよう、ご注意ください。" : ""); if (!atStation && !annSoon) { const d = stopFront(r.st, 1) - p.x; if (d < 1200) { annSoon = true; r.ann += 5; } } }
    else if (key === "close") { text = "ドアが閉まります。ご注意ください。"; annCloseT = clock; }
    else if (key === "xfer") { const tgt = atStation ? st : ns; text = tgt.xfer ? tgt.name + "では、" + tgt.xfer + "。" : "この先の駅では、乗り換えのご案内はありません。"; if (tgt.xfer && !annXfer) { annXfer = true; r.ann += 3; } }
    else if (key === "cross") text = "ただいま、対向列車との行き違いのため、停車しております。発車まで、しばらくお待ちください。";
    else if (key === "term") text = "ご乗車ありがとうございました。" + (last ? "終点、" : "") + st.name + "です。お忘れ物のないよう、ご注意ください。";
    else if (key === "delay") text = "電車が遅れまして、大変ご迷惑をおかけしております。";
    say(text, key);
  }
  function platSideAt(st: number): number {
    if (!player) return 0; const sx = stopFront(st, 1) - 30, zt = zOn(player.path, sx); let s = 0;
    for (const p of route.plats) { if (p.st !== st) continue; if (Math.abs(p.z1 - (zt - 1.6)) < 0.5 || Math.abs(p.z1 - (zt - 1.8)) < 0.3) s = s === 1 ? 2 : -1; if (Math.abs(p.z0 - (zt + 1.6)) < 0.5 || Math.abs(p.z0 - (zt + 1.8)) < 0.3) s = s === -1 ? 2 : 1; }
    return s;
  }
  // ---- doors (player) ----
  function doorOpen(side: number): void {
    const p = player; if (!p || phase !== "run") return; const r = curRec(); if (!r) return;
    if (p.v > 0.01) { toast("走行中はドアを開けられません", "#ffcc80"); return; }
    const sx = stopFront(r.st, 1), err = p.x - sx;
    if (!r.arrived || r.departed) { toast("ここは停車駅のホームではありません", "#ffcc80"); return; }
    if (err < -5) { toast("停止位置の手前です。停止位置まで進めてください（あと" + (-err).toFixed(1) + "m）", "#ffcc80"); return; }
    const ws = platSide(p, r.st), want = side < 0 ? -1 : 1;
    if (!(ws === 2 || ws === want)) { penal("反対側のドアを扱いました（ホームなし）", -50); return; }
    if (p.doorOpen && (p.doorSide === want || p.doorSide === 2)) return;
    p.doorSide = p.doorOpen && p.doorSide !== want ? 2 : want; p.doorOpen = true; r.opened = true; r.boarding = true; snd.doorChime(); L("ドア開 " + (want < 0 ? "左" : "右") + " @" + STN[r.st].name);
  }
  function doorClose(): void {
    const p = player; if (!p || !p.doorOpen) return; const r = curRec();
    if (r && r.board < 1 && !r.notes.includes("未完了")) { r.notes.push("未完了"); penal("乗降が終わる前にドアを閉めました", -5); }
    if (r && clock - annCloseT < 25 && clock - annCloseT >= 0 && !r.notes.includes("閉放送")) { r.notes.push("閉放送"); r.ann += 5; }
    p.doorOpen = false; snd.doorChime(); L("ドア閉");
  }
  function departReady(r: Rec): boolean { const p = player; if (!p) return false; return r.arrived && !p.doorOpen && p.doorT <= 0 && (r.opened || r.pass) && clock >= r.depS - 1; }

  // ---- signals ----
  function sigOcc(s: Sig, next: Sig | null): boolean {
    const p = player; if (!p) return false;
    const x1 = next ? next.x + 40 : s.x + 1500;
    for (const t of trains) {
      if (t === p || t.state === "parked" && t.x > 400) continue;
      const rear = t.x - t.dir * TLEN; const lo = Math.min(t.x, rear), hi = Math.max(t.x, rear);
      if (hi < s.x || lo > x1) continue;
      const xm = Math.max(lo, s.x + 1); if (Math.abs(zOn(p.path, xm) - zOn(t.path, xm)) < 0.8) return true;
    }
    return false;
  }
  function updateSignals(): void {
    const p = player; if (!p) return; const S = world.sigs; const r = curRec();
    for (let i = S.length - 1; i >= 0; i--) {
      const s = S[i], next = i < S.length - 1 ? S[i + 1] : null;
      let red = false;
      if (s.st >= 0 && r && r.st === s.st && r.arrived && !r.departed && !departReady(r)) red = true;
      if (s.seg >= 0) { const sg = route.segs[s.seg]; if (sg.res !== -1 && sg.res !== p.id) red = true; }
      if (!red && sigOcc(s, next)) red = true;
      s.aspect = red ? 0 : !next ? 1 : next.aspect === 0 ? 1 : 2;
    }
  }
  function updateSegs(): void {
    const p = player;
    for (const sg of route.segs) {
      if (sg.res !== -1) {
        const t = trains.find((q) => q.id === sg.res);
        if (!t) sg.res = -1;
        else { const rear = t.x - t.dir * TLEN; if ((t.dir > 0 && rear > sg.b + 5) || (t.dir < 0 && rear < sg.a - 5)) { sg.res = -1; L("単線区間 解放 " + sg.a + "-" + sg.b + " by #" + t.id + (t.player ? "(自列車)" : "")); } }
      }
      if (sg.res === -1 && p && p.x > sg.a - 2100 && p.x < sg.a) { sg.res = p.id; L("単線区間 確保(自列車) " + sg.a + "-" + sg.b); }
    }
  }
  // ---- AI ----
  function aiStep(t: GT, dt: number): void {
    if (t.state === "parked" || t.state === "done") { if (t.doorOpen) { t.dwellT += dt; if (t.dwellT > 20) t.doorOpen = false; } return; }
    if (t.state === "hold") {
      if (player && player.x >= t.trig) {
        const ms = meet.get(t.id) ?? 7; t.arrT = playerTimeAt(ms) + 15 - 160; t.state = "wait";
        const k = route.segs.findIndex((sg) => sg.a < t.x - 50 && sg.b > t.x - 700); if (k >= 0 && route.segs[k].res === -1) { route.segs[k].res = t.id; L("単線区間 確保 #" + t.id + " " + route.segs[k].a + "-" + route.segs[k].b); }
        L("対向列車 #" + t.id + " (" + STN[t.stops[0]].name + ") 発車予定 " + hms(t.arrT) + "（" + STN[ms].name + "で交換）");
      }
      return;
    }
    if (t.state === "wait") { if (clock >= t.arrT) { t.state = "dwell"; t.dwellT = 18; } return; }
    if (t.state === "dwell") {
      t.dwellT += dt;
      if (t.dwellT > 1 && t.dwellT < 20 && !t.doorOpen && t.doorT === 0 && t.dwellT < 2) { const st = t.stops[Math.max(0, t.si - 1)]; const ws = platSide(t, st); if (ws !== 0) { t.doorSide = ws; t.doorOpen = true; } }
      if (t.dwellT > 20) t.doorOpen = false;
      if (t.dwellT > 20 && t.doorT === 0) {
        if (t.si >= t.stops.length) { t.state = "done"; return; }
        if (t.dir < 0) {
          const k = route.segs.findIndex((sg) => sg.a < t.x - 50 && sg.b > t.x - 700);
          if (k >= 0) { const sg = route.segs[k]; if (sg.res === -1) { sg.res = t.id; L("単線区間 確保 #" + t.id + " " + sg.a + "-" + sg.b); } if (sg.res !== t.id) { t.aCmd = -0.5; physStep(t, dt); return; } }
        }
        t.state = "run";
      } else { t.aCmd = -0.5; physStep(t, dt); return; }
    }
    const cons = baseCons(t, t.si);
    for (const o of trains) {
      if (o === t || o.state === "hold" && o.dir !== t.dir) continue;
      const orear = o.x - o.dir * TLEN; const ahead = (orear - t.x) * t.dir;
      if (o.dir === t.dir && ahead > 0 && ahead < 900 && Math.abs(zOn(t.path, orear) - zOn(o.path, orear)) < 0.8) cons.push({ d: ahead - 60, v: 0 });
    }
    t.aCmd = atoCore(t.v, limNow(t), cons); physStep(t, dt);
    if (t.si < t.stops.length) { const d = (stopFront(t.stops[t.si], t.dir) - t.x) * t.dir; if (t.v < 0.03 && Math.abs(d) < 2.5) { t.v = 0; t.aAct = 0; t.state = "dwell"; t.dwellT = 0; t.si++; if (t.ai.startsWith("cross")) L("対向列車 #" + t.id + " " + STN[t.stops[t.si - 1]].name + " 到着"); } }
  }
  // ---- player ----
  function playerStep(dt: number): void {
    const p = player; if (!p) return; const r = curRec(); if (!r) return;
    const sx = stopFront(r.st, 1), dStop = sx - p.x;
    const S = world.sigs; let nsI = S.findIndex((s) => s.x > p.x + 0.5);
    const lim = Math.min(limNow(p), yLim / 3.6);
    if (mode === "auto") {
      const holding = r.arrived && !r.departed && (!departReady(r) || (nsI >= 0 && S[nsI].aspect === 0 && S[nsI].x - p.x < 120));
      if (holding) p.aCmd = -0.45;
      else {
        const cons = baseCons(p, r.arrived && !r.departed ? p.si + 1 : p.si);
        for (let i = nsI; i >= 0 && i < S.length && S[i].x - p.x < 1600; i++) { const s = S[i]; if (s.aspect === 0) { cons.push({ d: s.x - 10 - p.x, v: 0 }); break; } if (s.aspect === 1) cons.push({ d: s.x - p.x, v: 44 / 3.6 }); }
        p.aCmd = atoCore(p.v, lim, cons);
      }
      notch = p.aCmd > 0.02 ? Math.min(5, Math.max(1, Math.round((p.aCmd / aMax(p.v)) * 5))) : p.aCmd < -0.02 ? -Math.min(8, Math.max(1, Math.round((-p.aCmd / 1.0) * 7))) : 0;
    } else {
      p.aCmd = notch > 0 ? (notch / 5) * aMax(p.v) : notch < 0 ? (notch === -8 ? -1.25 : (notch / 7) * 1.0) : 0;
    }
    if (ats) { p.aCmd = Math.min(p.aCmd, atsReason === "冒進" ? -1.25 : -1.0); if (p.v < 0.01 || (atsReason === "速度" && p.v < lim)) { ats = false; toast("ATS 解除", "#a5d6a7"); } }
    const vk = p.v * 3.6, lk = lim * 3.6;
    if (vk > lk + 5 && overArm) { overArm = false; penal("速度制限超過（制限" + Math.round(lk) + "km/h）", -10); }
    if (vk < lk) overArm = true;
    if (vk > lk + 10 && !ats) { ats = true; atsReason = "速度"; toast("ATS ブレーキ動作（速度超過）", "#ff8a80"); L("ATS 速度超過"); }
    const x0 = p.x, v0 = p.v;
    physStep(p, dt);
    // signals passed
    for (let i = 0; i < S.length; i++) { const s = S[i]; if (s.x > x0 && s.x <= p.x) { if (s.aspect === 0) { ats = true; atsReason = "冒進"; penal("赤信号を冒進しました（ATS非常ブレーキ）", -100); } yLim = s.aspect === 1 ? 45 : 999; if (s.aspect === 1 && p.v * 3.6 > 50) { ats = true; atsReason = "速度"; penal("注意信号の速度超過（ATS）", -20); } lastSigIdx = i; } }
    // comfort
    const a = p.aAct - (p.v > 0 ? resist(p.v) : 0); const j = Math.abs(a - lastA) / dt; lastA = a;
    if (p.v > 0.1 && j > 1.6) jerkPen += (j - 1.6) * dt * 6;
    if (v0 > 0 && p.v === 0) { const dec = -p.aAct; if (dec > 0.45) { stopImpulse += (dec - 0.45) * 40; toast("停止時の衝動が大きいです", "#ffcc80"); } }
    nsI = S.findIndex((s) => s.x > p.x + 0.5);
    // station logic
    if (!r.arrived && p.v === 0 && dStop > -40 && dStop < 40) {
      const inPlat = route.plats.some((q) => q.st === r.st && p.x - 30 > q.x0 - 5 && p.x - 30 < q.x1 + 5);
      if (inPlat && dStop < 5) {
        r.arrived = true; r.arr = clock; r.err = -dStop; const ae = Math.abs(r.err);
        r.stopPts = Math.max(0, Math.round(ae <= 0.3 ? 100 : 100 - (ae - 0.3) * 16));
        const dl = clock - r.arrS; r.punct = Math.max(0, Math.round(100 - Math.max(0, Math.abs(dl) - 10) * 1.2));
        r.comfort = Math.max(0, Math.round(100 - jerkPen - stopImpulse)); jerkPen = 0; stopImpulse = 0;
        if (r.err > 5) penal("オーバーラン " + r.err.toFixed(1) + "m", -30);
        toast(STN[r.st].name + " 到着  停止位置 " + (r.err >= 0 ? "+" : "") + r.err.toFixed(2) + "m / " + (dl >= 0 ? "+" : "") + Math.round(dl) + "秒", "#80d8ff");
        L("到着 " + STN[r.st].name + " 誤差" + r.err.toFixed(2) + "m 遅れ" + Math.round(dl) + "s");
        r.board = 0;
        if (r.st === p.dest) { if (mode === "auto" || autoCrew) setTimeout(() => announce("term"), 10); }
      }
    }
    if (r.arrived && !r.departed && r.boarding && p.doorT >= 1) r.board = Math.min(1, r.board + dt / (r.st === 0 ? 10 : 12));
    if (r.arrived && !r.departed && p.x - (sx + Math.max(0, r.err)) > 8) {
      r.departed = true; r.dep = clock;
      if (!r.opened) penal(STN[r.st].name + "でドアを開けずに発車しました", -50);
      if (clock < r.depS - 5) penal("早発（" + Math.round(r.depS - clock) + "秒早い）", -30);
      L("発車 " + STN[r.st].name); p.si++; annNext = false; annSoon = false; annXfer = false; crossWait = false;
    }
    if (!r.arrived && p.x > sx + 40) { r.pass = true; r.arrived = true; r.departed = true; penal(STN[r.st].name + "を通過してしまいました（停車駅）", -100); p.si++; annNext = false; annSoon = false; }
    // crossing wait detection
    const ns = nsI >= 0 ? S[nsI] : null;
    if (ns && ns.aspect === 0 && ns.seg >= 0 && p.v === 0 && ns.x - p.x < 200 && (!r.arrived || r.departed || departReady(r))) {
      if (!crossWait) { crossWait = true; crossWaitSt = ns.seg; toast("単線区間：対向列車の到着を待っています（交換待ち）", "#ffe082"); L("交換待ち開始 seg" + ns.seg); if (mode === "auto" || autoCrew) announce("cross"); }
    } else if (crossWait && ns && ns.aspect !== 0) { crossWait = false; toast("対向列車が到着しました。出発信号 進行！", "#a5d6a7"); L("交換完了 seg" + crossWaitSt); }
    // auto crew
    if (autoCrew && phase === "run") {
      if (r.arrived && !r.departed && !r.pass) {
        if (!r.opened && clock - r.arr > 1.5 && p.v === 0) { const ws = platSide(p, r.st); if (ws !== 0) { p.doorSide = ws; p.doorOpen = true; r.opened = true; r.boarding = true; snd.doorChime(); L("ドア開(自動) " + sideName(ws, 1)); } }
        if (r.st !== p.dest && p.doorOpen && r.board >= 1 && clock >= r.depS - 12 && annCloseT < r.arr) announce("close");
        if (r.st !== p.dest && p.doorOpen && annCloseT > r.arr && clock - annCloseT > 3.5) doorClose();
        if (r.st === 0 && p.si === 0) { /* */ }
      } else if (!r.arrived) {
        if (!annNext && p.v * 3.6 > 25) announce("next");
        if (!annSoon && dStop < 450 && dStop > 50) announce("soon");
      }
    }
    if (autoCrew && !depAnn && p.si === 0 && clock - recs[0].arr > 6) { depAnn = true; announce("dep"); }
    // finish
    const lastR = recs[recs.length - 1];
    if (lastR.arrived && !finished && (lastR.opened || clock - lastR.arr > 25)) { finished = true; setTimeout(showResult, test ? 0 : 4000); L("終点到着 運転終了"); }
  }
  function xingStep(dt: number): void {
    for (const x of xst) {
      let act = false, up = false, dn = false;
      for (const t of trains) {
        if (t.state === "parked") continue;
        if (Math.abs(zOn(t.path, x.c)) > 30) continue;
        const ahead = (x.c - t.x) * t.dir, rearAhead = (x.c - (t.x - t.dir * 60)) * t.dir;
        const near = (ahead > -2 && ahead < Math.max(200, t.v * 28)) || (ahead <= -2 && rearAhead > -6);
        if (near) { act = true; if (t.dir > 0) dn = true; else up = true; }
      }
      if (act && !x.active) x.warn = 0;
      x.active = act; x.dirUp = up; x.dirDn = dn;
      if (act) { x.warn += dt; x.flashT += dt; if (x.warn > 4) { const was = x.arm; x.arm = Math.min(1, x.arm + dt / 6); if (was < 1 && x.arm >= 1) x.downCount++; } }
      else { x.flashT = 0; x.arm = Math.max(0, x.arm - dt / 5); }
    }
  }
  function simStep(dt: number): void {
    clock += dt; xingStep(dt);
    updateSegs(); updateSignals();
    if (player && phase === "run") playerStep(dt);
    for (const t of trains) {
      if (!t.player) aiStep(t, dt);
      const tgt = t.doorOpen ? 1 : 0; if (t.doorT !== tgt) t.doorT = tgt > t.doorT ? Math.min(1, t.doorT + dt / 2.4) : Math.max(0, t.doorT - dt / 2.4);
    }
    if (player) for (const t of trains) { if (!meet.has(t.id)) continue; const sg = Math.sign(t.x - player.x); const pv = passSign.get(t.id); if (pv !== undefined && pv > 0 && sg < 0) { crossings++; let best = 0; for (const s of route.seq) if (Math.abs(STN[s].x - player.x) < Math.abs(STN[best].x - player.x)) best = s; L("単線交換 成立 @" + STN[best].name + "（対向列車 #" + t.id + "）"); toast("単線交換：" + STN[best].name + "で対向列車と行き違いました", "#a5d6a7"); } passSign.set(t.id, sg); }
    // random opposing traffic on double/quad
    spawnT -= dt;
    if (spawnT <= 0 && player && phase === "run") {
      spawnT = 110 + Math.random() * 60;
      const maxX = selDest === "main" ? 13000 : 9300; const x = Math.min(player.x + 2400, maxX);
      if (x > player.x + 900) {
        const ty = TYPES[Math.floor(Math.random() * 3)]; const path = upPath("main", ty.quad);
        if (!trains.some((t) => t.dir < 0 && Math.abs(t.x - x) < 900 && Math.abs(zOn(t.path, x) - zOn(path, x)) < 0.8)) {
          const st = (selDest === "main" ? ty.main : ty.branch.filter((s) => s <= 5)).filter((s) => STN[s].x < x - 100 && s <= 6).reverse();
          if (st.length) { const t = mkTrain(-1, path, ty, st, x, 0, "rand"); t.v = Math.min(limAt(t, x) * 0.9, 25); trains.push(t); L("対向列車出現 #" + t.id + " " + ty.name); }
        }
      }
    }
    if (player) { const px = player.x; trains = trains.filter((t) => t.player || t.state === "parked" || t.ai.startsWith("cross") && t.state !== "done" || (t.dir < 0 ? t.x > px - 1500 && t.x > 300 : t.x < px + 1800 && t.x > px - 1500)); }
    for (const tt of toasts) tt.t -= dt / Math.max(1, timeScale); toasts = toasts.filter((x) => x.t > 0); if (subT > 0) subT -= dt / Math.max(1, timeScale);
  }
  function showResult(): void {
    if (phase !== "run") return; phase = "result";
    const st = recs.slice(1).filter((r) => !r.pass);
    const avg = (f: (r: Rec) => number): number => st.length ? Math.round(st.reduce((s, r) => s + f(r), 0) / st.length) : 0;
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
    const tr0 = el("tr", "", undefined, tb); for (const h of ["駅", "停止位置", "定時性", "乗り心地", "放送"]) el("th", "text-align:left;padding:3px 6px;border-bottom:1px solid #555", h, tr0);
    for (const r of st) { const tr = el("tr", "", undefined, tb); const dl = Math.round(r.arr - r.arrS); for (const c of [STN[r.st].name, (r.err >= 0 ? "+" : "") + r.err.toFixed(2) + "m (" + r.stopPts + ")", (dl >= 0 ? "+" : "") + dl + "秒 (" + r.punct + ")", String(r.comfort), "+" + r.ann]) el("td", "padding:3px 6px;border-bottom:1px solid #333", c, tr); }
    el("div", "font-size:13px;margin:4px 0", "平均：停止位置 " + sp + " / 定時性 " + pu + " / 乗り心地 " + co + "　放送ボーナス +" + an + "　減点 " + pen, resultBox);
    if (penalties.length) el("div", "font-size:12px;opacity:.85;max-height:80px;overflow:auto", penalties.map((x) => "・" + x.text + " " + x.pts).join("\n"), resultBox).style.whiteSpace = "pre-line";
    const bb = el("div", "display:flex;gap:8px;margin-top:12px;flex-wrap:wrap", undefined, resultBox);
    btn("もう一度", () => { resultWrap.style.display = "none"; begin(); }, bb, "#1e88e5");
    btn("列車を選び直す", () => { resultWrap.style.display = "none"; toMenu(); }, bb);
    resultWrap.style.display = "flex";
  }

  // ---- camera ----
  function camera(ox: number): RCam {
    const p = player; if (!p) return { eye: [0, 10, 30], at: [0, 0, 0], fov: 0.8 };
    const xc = p.x - p.dir * FRONT_OFF, zc = zOn(p.path, xc);
    const tgtL: V3 = [xc - ox, 2.0, zc], tgt = toW(tgtL, ox);
    if (phase === "menu") { menuAz += 0.0016; const d = 70; return { eye: toW([tgtL[0] + d * Math.cos(0.35) * Math.sin(menuAz - 1.2), 2 + d * Math.sin(0.35), tgtL[2] + d * Math.cos(0.35) * Math.cos(menuAz - 1.2)], ox), at: tgt, fov: 0.8 }; }
    const v = VIEWS[viewI];
    if (v === "フリー") {
      const O = W(ox, 0);
      if (fcam.follow || !fcam.init) { const tw = W(xc, zc); fcam.x = tw[0]; fcam.z = tw[1]; fcam.y = 2; fcam.init = true; }
      const ce = Math.cos(fcam.el), tx = fcam.x - O[0], tz = fcam.z - O[1];
      return { eye: [tx + fcam.d * ce * Math.sin(fcam.az), Math.max(0.3, fcam.y + fcam.d * Math.sin(fcam.el)), tz + fcam.d * ce * Math.cos(fcam.az)], at: [tx, fcam.y, tz], fov: 0.85 };
    }
    if (v === "運転台") {
      const M = carPose({ x: p.x, dir: p.dir, path: p.path, doorT: 0, doorSide: 0, band: "", band2: "", atlas: null, dist: 0, hideLead: true }, 0, ox);
      const tp = (q: V3): V3 => [M[0] * q[0] + M[4] * q[1] + M[8] * q[2] + M[12], M[1] * q[0] + M[5] * q[1] + M[9] * q[2] + M[13], M[2] * q[0] + M[6] * q[1] + M[10] * q[2] + M[14]];
      const ey = 2.55, fz = -0.45; const lx = 80 * Math.cos(cam.yaw), lz = 80 * Math.sin(cam.yaw);
      return { eye: tp([10.0, ey, fz]), at: tp([10.0 + lx, ey - 0.9 + cam.pitch * 80, fz + lz]), fov: 0.95 };
    }
    if (v === "沿線") {
      if (cam.tsX === 0 || (p.x - cam.tsX) * p.dir > 90) cam.tsX = p.x + p.dir * (p.v < 3 ? 140 : 320);
      const zt = zOn(p.path, cam.tsX); const bd = bandAt(world, cam.tsX);
      return { eye: toW(tunClamp([cam.tsX - ox, 1.6, Math.min(zt - 7, bd[0] - 4)], ox, zt), ox), at: toW([p.x - ox - p.dir * 25, 2.2, zOn(p.path, p.x - 25)], ox), fov: 0.7 };
    }
    let az = cam.az, elv = cam.el, d = cam.d;
    if (v === "側面") { az = cam.az + Math.PI / 2 - 0.35 + Math.PI; elv = cam.el - 0.08; d = cam.d * 1.05; }
    if (v === "俯瞰") { elv = Math.min(1.45, cam.el + 0.75); d = cam.d * 2.6; }
    const ce = Math.cos(elv);
    const eye: V3 = [tgtL[0] + d * ce * Math.sin(az), Math.max(0.5, tgtL[1] + d * Math.sin(elv)), tgtL[2] + d * ce * Math.cos(az)];
    return { eye: toW(tunClamp(eye, ox, zc), ox), at: tgt, fov: 0.8 };
  }
  function tunClamp(e: V3, ox: number, zc: number): V3 {
    const tn = tunAt(e[0] + ox); if (!tn) return e;
    const hw = tn[2] - 1.0; return [e[0], Math.min(e[1], 5.6), Math.max(-hw, Math.min(hw, e[2])) + 0 * zc];
  }
  function freeMove(dt: number): void {
    if (VIEWS[viewI] !== "フリー" || keysDown.size === 0) return;
    const sp = Math.max(12, fcam.d * 0.9) * (keysDown.has("shift") ? 4 : 1) * dt;
    const fx = -Math.sin(fcam.az), fz = -Math.cos(fcam.az), rx = Math.cos(fcam.az), rz = -Math.sin(fcam.az);
    let mx = 0, mz = 0, my = 0;
    if (keysDown.has("w")) { mx += fx; mz += fz; } if (keysDown.has("s")) { mx -= fx; mz -= fz; }
    if (keysDown.has("d")) { mx += rx; mz += rz; } if (keysDown.has("a")) { mx -= rx; mz -= rz; }
    if (keysDown.has("e")) my += 1; if (keysDown.has("q")) my -= 1;
    if (mx || mz || my) { fcam.follow = false; fcam.x += mx * sp; fcam.z += mz * sp; fcam.y = Math.max(-0.5, Math.min(400, fcam.y + my * sp * 0.6)); }
  }
  function freePan(dx: number, dy: number): void {
    const k = fcam.d * 0.0018; const fx = -Math.sin(fcam.az), fz = -Math.cos(fcam.az), rx = Math.cos(fcam.az), rz = -Math.sin(fcam.az);
    fcam.follow = false; fcam.x += -dx * k * rx + dy * k * fx; fcam.z += -dx * k * rz + dy * k * fz;
  }


  // ---- HUD ----
  function rr(x: number, y: number, w: number, h: number, r: number, fill: string): void { hctx.fillStyle = fill; hctx.beginPath(); hctx.moveTo(x + r, y); hctx.arcTo(x + w, y, x + w, y + h, r); hctx.arcTo(x + w, y + h, x, y + h, r); hctx.arcTo(x, y + h, x, y, r); hctx.arcTo(x, y, x + w, y, r); hctx.closePath(); hctx.fill(); }
  function txt(s: string, x: number, y: number, size: number, col: string, align: CanvasTextAlign = "left", bold = true): void { hctx.font = (bold ? "bold " : "") + size + "px " + JPF; hctx.fillStyle = col; hctx.textAlign = align; hctx.textBaseline = "middle"; hctx.fillText(s, x, y); }
  function mapX(x: number, mx: number, mw: number): number { return mx + 12 + (x / 20500) * (mw - 24); }
  function drawMap(x0: number, y0: number, w: number, h: number): void {
    rr(x0, y0, w, h, 10, "rgba(10,14,20,0.78)");
    txt("路線図（架空）", x0 + 10, y0 + 13, 11, "#9fb3c8");
    const yM = y0 + 52, mx = x0;
    hctx.lineCap = "round";
    const line = (xa: number, xb: number, n: number): void => { for (let i = 0; i < n; i++) { const off = (i - (n - 1) / 2) * 3; hctx.strokeStyle = "#cfd8dc"; hctx.lineWidth = 1.4; hctx.beginPath(); hctx.moveTo(mapX(xa, mx, w), yM + off); hctx.lineTo(mapX(xb, mx, w), yM + off); hctx.stroke(); } };
    line(0, 6000, 4); line(6000, 13500, 2); line(13500, 20500, 1);
    for (const lx of [15500, 18000]) { hctx.strokeStyle = "#cfd8dc"; hctx.beginPath(); hctx.ellipse(mapX(lx, mx, w), yM, 9, 3, 0, 0, Math.PI * 2); hctx.stroke(); }
    const bx0 = mapX(9500, mx, w), by0 = yM, bx1 = mapX(15000, mx, w), by1 = yM + 40;
    const bpt = (x: number): number[] => { const k = Math.max(0, Math.min(1, (x - 9500) / 5500)); return [bx0 + (bx1 - bx0) * k, by0 + (by1 - by0) * Math.min(1, k * 2.2)]; };
    hctx.strokeStyle = "#cfd8dc"; hctx.lineWidth = 1.4; hctx.beginPath(); for (let x = 9500; x <= 15000; x += 100) { const q = bpt(x); if (x === 9500) hctx.moveTo(q[0], q[1]); else hctx.lineTo(q[0], q[1]); } hctx.stroke();
    { const q = bpt(12500); hctx.beginPath(); hctx.ellipse(q[0], q[1], 9, 3, 0, 0, Math.PI * 2); hctx.stroke(); }
    hctx.lineWidth = 5; hctx.strokeStyle = "rgba(90,70,50,0.95)";
    for (const tn of TUN_M) { hctx.beginPath(); hctx.moveTo(mapX(tn[0], mx, w), yM); hctx.lineTo(mapX(tn[1], mx, w), yM); hctx.stroke(); }
    for (const tn of TUN_B) { const a = bpt(tn[0]), b = bpt(tn[1]); hctx.beginPath(); hctx.moveTo(a[0], a[1]); hctx.lineTo(b[0], b[1]); hctx.stroke(); }
    hctx.lineWidth = 1.4;
    const xmark = (q: number[], c: number): void => { const xs2 = xst.find((s) => s.c === c); hctx.strokeStyle = xs2 && xs2.active ? "#ff5252" : "#ffd54f"; hctx.lineWidth = 1.6; hctx.beginPath(); hctx.moveTo(q[0] - 3, q[1] - 3); hctx.lineTo(q[0] + 3, q[1] + 3); hctx.moveTo(q[0] + 3, q[1] - 3); hctx.lineTo(q[0] - 3, q[1] + 3); hctx.stroke(); };
    for (const c of XING_C.concat(XING_M)) xmark([mapX(c, mx, w), yM], c);
    for (const c of XING_B) xmark(bpt(c), c);
    hctx.lineWidth = 1.4;
    const myStops = player ? player.stops : [];
    const stDot = (q: number[], st: number, below: boolean): void => {
      const stop = myStops.includes(st); hctx.fillStyle = stop ? "#ffffff" : "#62727b"; hctx.beginPath(); hctx.arc(q[0], q[1], stop ? 3.6 : 2.6, 0, Math.PI * 2); hctx.fill();
      hctx.save(); hctx.translate(q[0], q[1] + (below ? 10 : -10)); hctx.rotate(below ? 0.5 : -0.5); txt(STN[st].name, 0, 0, 9.5, stop ? "#eceff1" : "#78909c", below ? "left" : "left", stop); hctx.restore();
    };
    for (let s = 0; s <= 9; s++) stDot([mapX(STN[s].x, mx, w), yM], s, false);
    stDot(bpt(12500), 10, true); stDot(bpt(15000), 11, true);
    txt("複々線", mapX(3000, mx, w), yM + 14, 9, "#90a4ae", "center", false); txt("複線", mapX(9800, mx, w) + 12, yM + 12, 9, "#90a4ae", "left", false); txt("単線", mapX(17000, mx, w), yM + 14, 9, "#90a4ae", "center", false); txt("支線（単線）", bpt(13600)[0], bpt(13600)[1] + 12, 9, "#90a4ae", "center", false);
    for (const t of trains) {
      if (t.state === "parked") continue;
      const onBranch = route.kind === "branch" && t.x > 9650 && Math.abs(zOn(t.path, Math.max(9800, t.x)) - zOn(world.player, Math.max(9800, t.x))) < 30;
      if (route.kind === "branch" && t.x > 9700 && !onBranch) continue;
      const q = onBranch ? bpt(t.x) : [mapX(t.x, mx, w), yM + (t.dir > 0 ? -5 : 5)];
      const s = t.player ? 7 : 5; hctx.fillStyle = t.player ? "#ffeb3b" : t.type.color;
      hctx.beginPath(); hctx.moveTo(q[0] + t.dir * s, q[1]); hctx.lineTo(q[0] - t.dir * s * 0.7, q[1] - s * 0.7); hctx.lineTo(q[0] - t.dir * s * 0.7, q[1] + s * 0.7); hctx.closePath(); hctx.fill();
      if (t.player) { hctx.strokeStyle = "#000"; hctx.lineWidth = 1; hctx.stroke(); txt("自列車", q[0], q[1] - 14, 10, "#ffeb3b", "center"); }
    }
    txt("▶ 自列車　▲ 他列車　✕ 踏切　━ トンネル", x0 + 10, y0 + h - 10, 9.5, "#90a4ae", "left", false);
  }
  function drawGauge(cx: number, cy: number, r: number, v: number, lim: number): void {
    hctx.fillStyle = "rgba(8,10,14,0.85)"; hctx.beginPath(); hctx.arc(cx, cy, r + 8, 0, Math.PI * 2); hctx.fill();
    const a0 = Math.PI * 0.75, span = Math.PI * 1.5, vmax = 130; const ang = (k: number): number => a0 + (Math.min(vmax, k) / vmax) * span;
    hctx.strokeStyle = "#e53935"; hctx.lineWidth = 5; hctx.beginPath(); hctx.arc(cx, cy, r - 3, ang(lim), ang(vmax)); hctx.stroke();
    for (let k = 0; k <= vmax; k += 5) { const a = ang(k), big = k % 10 === 0; hctx.strokeStyle = "#eceff1"; hctx.lineWidth = big ? 2 : 1; hctx.beginPath(); hctx.moveTo(cx + Math.cos(a) * (r - (big ? 12 : 7)), cy + Math.sin(a) * (r - (big ? 12 : 7))); hctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); hctx.stroke(); if (k % 20 === 0) txt(String(k), cx + Math.cos(a) * (r - 24), cy + Math.sin(a) * (r - 24), 10, "#cfd8dc", "center"); }
    const a = ang(v); hctx.strokeStyle = "#ffffff"; hctx.lineWidth = 3; hctx.beginPath(); hctx.moveTo(cx, cy); hctx.lineTo(cx + Math.cos(a) * (r - 10), cy + Math.sin(a) * (r - 10)); hctx.stroke();
    hctx.fillStyle = "#ff7043"; hctx.beginPath(); hctx.arc(cx, cy, 5, 0, Math.PI * 2); hctx.fill();
    txt(String(Math.round(v)), cx, cy + r * 0.45, 22, "#ffffff", "center"); txt("km/h", cx, cy + r * 0.45 + 16, 9, "#b0bec5", "center");
  }
  function drawHUD(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2), W = hud.clientWidth, H = hud.clientHeight;
    if (hud.width !== Math.round(W * dpr) || hud.height !== Math.round(H * dpr)) { hud.width = Math.round(W * dpr); hud.height = Math.round(H * dpr); }
    hctx.setTransform(dpr, 0, 0, dpr, 0, 0); hctx.clearRect(0, 0, W, H);
    const p = player; if (!p || phase === "menu") return;
    const r = curRec(); const lim = Math.min(limNow(p), yLim / 3.6) * 3.6; const vk = p.v * 3.6;
    const small = W < 640;
    if (VIEWS[viewI] === "運転台") {
      hctx.fillStyle = "#16181b"; hctx.beginPath(); hctx.moveTo(0, H); hctx.lineTo(0, H * 0.74); hctx.lineTo(W * 0.18, H * 0.7); hctx.lineTo(W * 0.82, H * 0.7); hctx.lineTo(W, H * 0.74); hctx.lineTo(W, H); hctx.closePath(); hctx.fill();
      hctx.fillStyle = "#24272b"; hctx.fillRect(0, H * 0.7 - 6, W, 6);
      hctx.fillStyle = "#121315"; hctx.fillRect(0, 0, W, H * 0.06); hctx.beginPath(); hctx.moveTo(W * 0.035, 0); hctx.lineTo(W * 0.075, 0); hctx.lineTo(W * 0.06, H * 0.7); hctx.lineTo(W * 0.0, H * 0.72); hctx.lineTo(0, 0); hctx.closePath(); hctx.fill();
      hctx.beginPath(); hctx.moveTo(W * 0.965, 0); hctx.lineTo(W * 0.925, 0); hctx.lineTo(W * 0.94, H * 0.7); hctx.lineTo(W, H * 0.72); hctx.lineTo(W, 0); hctx.closePath(); hctx.fill();
    }
    // info panel
    const ix = 10, iy = 10, iw = small ? 220 : 270;
    rr(ix, iy, iw, 112, 10, "rgba(10,14,20,0.78)");
    rr(ix + 8, iy + 8, 64, 24, 4, p.type.color); txt(p.type.name, ix + 40, iy + 20, p.type.name.length > 2 ? 12 : 14, "#111", "center");
    txt(STN[p.dest].name + " 行", ix + 80, iy + 20, 16, "#fff");
    txt(hms(clock), ix + iw - 10, iy + 20, 13, "#b2ff59", "right");
    if (r) {
      const at = r.arrived && !r.departed; const sx = stopFront(r.st, 1), d = sx - p.x;
      txt(at ? "停車中：" + STN[r.st].name : "次は " + STN[r.st].name, ix + 10, iy + 46, 15, "#fff");
      txt(at ? "発 " + hms(r.depS) : "着 " + hms(r.arrS) + "　" + (d > 1000 ? (d / 1000).toFixed(2) + "km" : Math.max(0, d).toFixed(0) + "m"), ix + 10, iy + 68, 12.5, "#cfd8dc");
      const delay = at ? clock - r.depS : clock - r.arrS;
      const dly = at ? Math.max(0, clock - r.depS) : Math.max(0, clock - r.arrS);
      txt(dly > 15 ? "遅れ " + Math.floor(dly / 60) + "分" + Math.floor(dly % 60) + "秒" : "定時", ix + iw - 10, iy + 68, 12.5, dly > 15 ? "#ffab91" : "#a5d6a7", "right"); void delay;
      const ws = platSideAt(r.st); txt("ホーム：" + (ws === 2 ? "両側" : ws ? sideName(ws, 1) + "側" : "－") + "　" + (mode === "auto" ? "自動運転" : "手動運転") + (autoCrew ? "・車掌自動" : ""), ix + 10, iy + 90, 11.5, "#b0bec5");
      if (at && r.boarding && r.board < 1) { rr(ix + 10, iy + 100, (iw - 20), 5, 2, "rgba(255,255,255,0.15)"); rr(ix + 10, iy + 100, (iw - 20) * r.board, 5, 2, "#4fc3f7"); }
      if (at && r.board >= 1 && p.doorOpen) txt("乗降完了 → ドア閉", ix + iw - 10, iy + 90, 11.5, "#ffe082", "right");
      // stop guide
      if (!at && d < 350 && d > -15) {
        const gw = Math.min(360, W * 0.5), gx = W / 2 - gw / 2, gy = small ? 132 : 14;
        rr(gx, gy, gw, 46, 8, "rgba(10,14,20,0.8)");
        txt("停止位置まで " + d.toFixed(d < 20 ? 2 : 0) + " m", W / 2, gy + 14, 14, d < 0 ? "#ff8a80" : "#fff", "center");
        const sc = d > 50 ? 300 : d > 10 ? 50 : 10, k = Math.max(-1, Math.min(1, -d / sc));
        hctx.fillStyle = "rgba(255,255,255,0.25)"; hctx.fillRect(gx + 14, gy + 32, gw - 28, 4); hctx.fillStyle = "#ffeb3b"; hctx.fillRect(W / 2 - 1, gy + 26, 2, 16);
        hctx.fillStyle = "#4fc3f7"; hctx.beginPath(); const nx = W / 2 + k * (gw / 2 - 14); hctx.moveTo(nx, gy + 30); hctx.lineTo(nx - 6, gy + 42); hctx.lineTo(nx + 6, gy + 42); hctx.fill();
        txt("±" + sc + "m", gx + gw - 12, gy + 14, 10, "#90a4ae", "right", false);
      }
    }
    if (showMap && !small) { const mw = Math.min(470, W * 0.42); drawMap(W - mw - 10, 10, mw, 128); }
    // gauge
    const gr = small ? 52 : 66, gcx = 18 + gr, gcy = H - 64 - gr - (small ? 40 : 6);
    drawGauge(gcx, gcy, gr, vk, lim);
    // notch ladder
    const nx = gcx + gr + 18, nh = small ? 10 : 12.5, ny = gcy - nh * 7;
    rr(nx - 6, ny - 10, 46, nh * 14 + 12, 6, "rgba(8,10,14,0.82)");
    NOTCH_L.forEach((lb, i) => { const val = i === 0 ? -8 : i <= 7 ? -(8 - i) : i - 8; const on = val === notch; const y = ny + i * nh; if (on) rr(nx - 3, y - nh / 2 + 1, 40, nh - 1, 3, val < 0 ? "#e53935" : val > 0 ? "#1e88e5" : "#546e7a"); txt(lb, nx + 17, y + 1, small ? 8.5 : 10, on ? "#fff" : "#90a4ae", "center", on); });
    // signal & limit
    const S = world.sigs; const ni = S.findIndex((s) => s.x > p.x + 0.5);
    const sx0 = nx + 52, sy0 = gcy - 58;
    rr(sx0, sy0, 112, 118, 8, "rgba(8,10,14,0.82)");
    if (ni >= 0) {
      const s = S[ni]; txt(s.kind + "信号", sx0 + 56, sy0 + 13, 11, "#cfd8dc", "center");
      rr(sx0 + 14, sy0 + 24, 26, 64, 6, "#000");
      const cols = ["#ff3b30", "#ffcc00", "#33dd66"];
      for (let k = 0; k < 3; k++) { const on = (2 - k) === s.aspect; hctx.fillStyle = on ? cols[2 - k] : "#262a2e"; hctx.beginPath(); hctx.arc(sx0 + 27, sy0 + 34 + k * 22, 8, 0, Math.PI * 2); hctx.fill(); }
      txt(["停止", "注意", "進行"][s.aspect], sx0 + 76, sy0 + 42, 15, cols[s.aspect], "center");
      txt(Math.round(s.x - p.x) + "m", sx0 + 76, sy0 + 64, 12, "#fff", "center");
    }
    rr(sx0 + 10, sy0 + 94, 92, 18, 4, "#fff"); txt((curveR(route, p.x) > 0 ? "曲線 制限 " : "制限 ") + Math.round(lim), sx0 + 56, sy0 + 103, 12, "#c62828", "center");
    // next limit
    let nl = -1, nd = 0; for (let dd = 10; dd < 1200; dd += 10) { const l = limAt(p, p.x + dd) * 3.6; if (l < lim - 1) { nl = l; nd = dd; break; } }
    if (nl > 0) txt("→ " + (curveR(route, p.x + nd) > 0 ? "曲線" : "") + Math.round(nl) + " (" + nd + "m先)", sx0 + 56, sy0 + 126, 10.5, "#ffcc80", "center");
    // lamps
    const lx = sx0 + 124, ly = sy0 + 4;
    const lamp = (label: string, on: boolean, col: string, y: number): void => { rr(lx, y, 64, 20, 4, on ? col : "rgba(8,10,14,0.82)"); txt(label, lx + 32, y + 10, 11, on ? "#111" : "#78909c", "center"); };
    lamp("戸閉", p.doorT === 0 && !p.doorOpen, "#ffb300", ly); lamp("ATS", ats, "#ff5252", ly + 24); lamp(mode === "auto" ? "ATO" : "手動", true, mode === "auto" ? "#69f0ae" : "#90caf9", ly + 48); lamp("×" + timeScale, timeScale > 1, "#ce93d8", ly + 72);
    if (crossWait) { rr(W / 2 - 170, H * 0.36, 340, 34, 8, "rgba(60,40,0,0.85)"); txt("単線交換：対向列車を待っています", W / 2, H * 0.36 + 17, 15, "#ffe082", "center"); }
    // toasts
    toasts.forEach((tt, i) => { const y = (small ? 190 : 72) + i * 26; hctx.globalAlpha = Math.min(1, tt.t); rr(W / 2 - 230, y, 460, 22, 6, "rgba(10,14,20,0.8)"); txt(tt.text, W / 2, y + 11, 12.5, tt.col, "center"); hctx.globalAlpha = 1; });
    if (subT > 0 && subtitle) { hctx.font = "bold 14px " + JPF; const tw = Math.min(W - 40, hctx.measureText(subtitle).width + 30); rr(W / 2 - tw / 2, H - 104, tw, 30, 8, "rgba(0,0,0,0.75)"); hctx.save(); hctx.beginPath(); hctx.rect(W / 2 - tw / 2, H - 104, tw, 30); hctx.clip(); txt("📢 " + subtitle, W / 2, H - 89, 13.5, "#fff", "center"); hctx.restore(); }
    if (paused) { rr(W / 2 - 80, H / 2 - 24, 160, 48, 10, "rgba(0,0,0,0.75)"); txt("一時停止中", W / 2, H / 2, 18, "#fff", "center"); }
  }

  // ---- DOM controls ----
  const btnCss = "background:rgba(20,26,34,0.88);color:#f2f2f2;border:1px solid rgba(255,255,255,0.18);border-radius:7px;padding:7px 10px;font-size:12.5px;font-weight:700;cursor:pointer;font-family:inherit;white-space:nowrap;";
  function btn(label: string, fn: () => void, parent: HTMLElement, bg?: string): HTMLButtonElement {
    const b = el("button", btnCss + (bg ? "background:" + bg + ";" : ""), label, parent) as HTMLButtonElement;
    b.addEventListener("click", (e: Event) => { e.stopPropagation(); snd.init(); fn(); root.focus(); }); b.addEventListener("pointerdown", (e: Event) => e.stopPropagation()); return b;
  }
  const bar = el("div", "position:absolute;left:0;right:0;bottom:0;display:flex;flex-wrap:wrap;gap:5px;padding:6px 8px;justify-content:center;background:linear-gradient(transparent,rgba(0,0,0,0.55));display:none", undefined, root);
  const grp = (): HTMLElement => el("div", "display:flex;gap:4px;align-items:center", undefined, bar);
  const g1 = grp(); btn("◀ ブレーキ", () => setNotch(notch - 1), g1, "#8e2a2a"); btn("N", () => setNotch(0), g1); btn("力行 ▶", () => setNotch(notch + 1), g1, "#1d4f91"); btn("非常", () => setNotch(-8), g1, "#c62828");
  const g2 = grp(); btn("◁ 左ドア開", () => doorOpen(-1), g2); btn("ドア閉", () => doorClose(), g2, "#6d4c00"); btn("右ドア開 ▷", () => doorOpen(1), g2);
  const g3 = grp(); const annBtn = btn("📢 放送 ▾", () => { annMenu.style.display = annMenu.style.display === "none" ? "flex" : "none"; }, g3); void annBtn; btn("警笛", () => { snd.horn(); toast("ファーン！"); }, g3);
  const g4 = grp(); const viewBtn = btn("視点: " + VIEWS[viewI], () => { viewI = (viewI + 1) % VIEWS.length; cam.tsX = 0; viewBtn.textContent = "視点: " + VIEWS[viewI]; }, g4);
  const modeBtn = btn("自動運転", () => toggleMode(), g4); const crewBtn = btn("車掌: 自動", () => { autoCrew = !autoCrew; crewBtn.textContent = "車掌: " + (autoCrew ? "自動" : "手動"); }, g4);
  const tsBtn = btn("×1", () => { timeScale = timeScale === 1 ? 2 : timeScale === 2 ? 4 : 1; tsBtn.textContent = "×" + timeScale; }, g4);
  const g5 = grp(); btn("地図", () => { showMap = !showMap; }, g5); const sndBtn = btn("音: ON", () => { snd.on = !snd.on; speech = snd.on; sndBtn.textContent = "音: " + (snd.on ? "ON" : "OFF"); if (!snd.on && voiceOK) window.speechSynthesis.cancel(); }, g5);
  btn("⏸", () => { paused = !paused; }, g5); btn("？", () => { helpWrap.style.display = "flex"; paused = true; }, g5); btn("終了", () => toMenu(), g5);
  const annMenu = el("div", "position:absolute;bottom:52px;left:50%;transform:translateX(-50%);display:none;flex-wrap:wrap;gap:5px;max-width:560px;justify-content:center;padding:8px;background:rgba(10,14,20,0.92);border-radius:10px;border:1px solid rgba(255,255,255,0.15)", undefined, root);
  ([["dep", "1 発車案内"], ["next", "2 次は〇〇"], ["soon", "3 まもなく"], ["close", "4 ドアが閉まります"], ["xfer", "5 乗換案内"], ["cross", "6 交換待ち"], ["term", "7 終点"], ["delay", "8 遅延お詫び"]] as [string, string][]).forEach((a) => btn(a[1], () => { announce(a[0]); annMenu.style.display = "none"; }, annMenu));
  function setNotch(n: number): void { if (mode === "auto") { toggleMode(); } notch = Math.max(-8, Math.min(5, n)); snd.click(); }
  function toggleMode(): void { mode = mode === "auto" ? "manual" : "auto"; modeBtn.textContent = mode === "auto" ? "自動運転" : "手動運転"; if (mode === "manual") { notch = player && player.v < 0.1 ? -5 : 0; toast("手動運転に切り替えました（↑力行 / ↓ブレーキ）", "#90caf9"); } else toast("自動運転（ATO）に切り替えました", "#69f0ae"); L("モード " + mode); }

  // menu
  const menuWrap = el("div", "position:absolute;inset:0;display:flex;align-items:center;justify-content:center;padding:12px;background:rgba(5,8,12,0.35)", undefined, root);
  const menu = el("div", "background:rgba(12,16,22,0.93);border:1px solid rgba(255,255,255,0.14);border-radius:14px;padding:16px 18px;max-width:560px;width:100%;max-height:100%;overflow:auto;box-sizing:border-box", undefined, menuWrap);
  const resultWrap = el("div", "position:absolute;inset:0;display:none;align-items:center;justify-content:center;padding:12px;background:rgba(5,8,12,0.5)", undefined, root);
  const resultBox = el("div", "background:rgba(12,16,22,0.95);border:1px solid rgba(255,255,255,0.14);border-radius:14px;padding:16px 18px;max-width:560px;width:100%;max-height:100%;overflow:auto;box-sizing:border-box", undefined, resultWrap);
  const helpWrap = el("div", "position:absolute;inset:0;display:none;align-items:center;justify-content:center;padding:12px;background:rgba(5,8,12,0.55)", undefined, root);
  const help = el("div", "background:rgba(12,16,22,0.96);border:1px solid rgba(255,255,255,0.14);border-radius:14px;padding:16px 18px;max-width:560px;width:100%;max-height:100%;overflow:auto;box-sizing:border-box;font-size:13px;line-height:1.7;white-space:pre-line", undefined, helpWrap);
  help.textContent = "【操作方法】\n↑ / W：力行側へ（P1〜P5）　↓ / S：ブレーキ側へ（B1〜B7）\nSpace：ノッチオフ（N）　E：非常ブレーキ\nA：左ドア開　D：右ドア開　F：ドア閉\n1〜8：車内放送（発車案内・次は・まもなく・ドア閉・乗換・交換待ち・終点・遅延）\nH：警笛　C：視点切替　M：自動/手動　T：時間倍率　P：一時停止\nドラッグ：視点回転（運転台では見回し）　ホイール/ピンチ：ズーム\n【フリー視点】（C で「フリー」に切替）\n左ドラッグ：回転　右ドラッグ / Shift+ドラッグ / 2本指ドラッグ：平行移動　ホイール / ピンチ：ズーム\nW A S D：前後左右へ移動　Q / E：下降 / 上昇　Shift押しながら：高速　G：列車追従 ON/OFF　R：リセット\n※フリー視点中は W/S/A/D/E が移動に割り当てられます。運転は ↑ / ↓ / Space と画面ボタンで行えます。\n\n【ルール】\n・信号：緑=進行、黄=注意（45km/h以下）、赤=停止。赤信号冒進や速度超過はATSが作動し減点。\n・停車駅では停止位置目標（±0.3m以内で満点）に止め、ホーム側のドアを開けます。\n・単線区間では交換駅で対向列車の到着を待ち、出発信号が進行になってから発車します。\n・採点：停止位置精度・定時性・乗り心地（急なノッチ操作や停止時の衝動で減点）＋放送ボーナス。\n・路線・駅名はすべて架空です。";
  btn("閉じる", () => { helpWrap.style.display = "none"; paused = false; }, help, "#1e88e5");
  function buildMenu(): void {
    clearEl(menu);
    el("div", "font-size:21px;font-weight:900;letter-spacing:.02em", "桜ヶ丘電鉄 運転シミュレーター", menu);
    el("div", "font-size:12px;opacity:.75;margin:2px 0 10px", "架空の路線です。4面8線の桜ヶ丘中央から、複々線・複線・単線を経て終点 湖畔（2面2線）へ。青葉から支線が分岐し、終点 温泉口（2面1線）へ向かいます。", menu);
    const row = (label: string): HTMLElement => { el("div", "font-size:12px;opacity:.7;margin:8px 0 4px", label, menu); return el("div", "display:flex;gap:6px;flex-wrap:wrap", undefined, menu); };
    const r1 = row("行先"); for (const d of [["main", "本線 湖畔 行き"], ["branch", "支線直通 温泉口 行き"]]) btn(d[1], () => { selDest = d[0]; if (selDest === "branch" && (selType === "E" || selType === "X")) selType = "R"; buildMenu(); }, r1, selDest === d[0] ? "#1e88e5" : undefined);
    const r2 = row("種別"); for (const t of TYPES) { const ok = selDest === "main" || t.branch.length > 0; const b = btn(t.name, () => { if (ok) { selType = t.id; buildMenu(); } }, r2, selType === t.id ? t.band : undefined); if (!ok) { b.style.opacity = "0.35"; b.title = "支線には直通しません"; } }
    const r3 = row("運転モード"); for (const m of [["auto", "自動運転（ATO）"], ["manual", "手動運転"]]) btn(m[1], () => { selMode = m[0]; buildMenu(); }, r3, selMode === m[0] ? "#2e7d32" : undefined);
    const ty = TYPES.find((t) => t.id === selType) ?? TYPES[0]; const stops = selDest === "main" ? ty.main : ty.branch;
    el("div", "font-size:12px;opacity:.7;margin:10px 0 3px", "停車駅", menu);
    el("div", "font-size:13px;line-height:1.6", stops.map((s) => STN[s].name).join(" → "), menu);
    el("div", "font-size:11.5px;opacity:.65;margin-top:6px", "単線区間では " + (selDest === "main" ? "山辺・霧ヶ峰" : "学園前") + " で対向列車と交換します。操作は「？」ボタンかキーボード（↑↓・A/D/F・1〜8）で。", menu);
    const go = el("div", "display:flex;gap:8px;margin-top:14px;flex-wrap:wrap", undefined, menu);
    btn("▶ 運転開始", () => begin(), go, "#e65100").style.fontSize = "15px";
    btn("操作方法", () => { helpWrap.style.display = "flex"; }, go);
  }
  function begin(): void { setup(); phase = "run"; paused = false; menuWrap.style.display = "none"; bar.style.display = "flex"; viewI = selMode === "manual" ? 0 : 1; viewBtn.textContent = "視点: " + VIEWS[viewI]; modeBtn.textContent = mode === "auto" ? "自動運転" : "手動運転"; crewBtn.textContent = "車掌: " + (autoCrew ? "自動" : "手動"); R.ensureChunks(player ? player.x : 0, 99); root.focus(); }
  function toMenu(): void { phase = "menu"; resultWrap.style.display = "none"; bar.style.display = "none"; annMenu.style.display = "none"; menuWrap.style.display = "flex"; setupPreview(); buildMenu(); if (voiceOK) window.speechSynthesis.cancel(); }
  function setupPreview(): void { setup(); phase = "menu"; }

  // ---- input ----
  const onKey = (e: KeyboardEvent): void => {
    if (phase !== "run") return; const k = e.key.toLowerCase(); let used = true;
    if (VIEWS[viewI] === "フリー" && ["w", "a", "s", "d", "q", "e", "shift", "g", "r"].includes(k)) {
      if (k === "g") { fcam.follow = !fcam.follow; toast(fcam.follow ? "フリー視点：列車追従 ON" : "フリー視点：追従 OFF", "#b3e5fc"); }
      else if (k === "r") { fcam.follow = true; fcam.az = 0.9; fcam.el = 0.32; fcam.d = 70; }
      else keysDown.add(k);
      e.preventDefault(); return;
    }
    if (k === "arrowup" || k === "w") setNotch(notch + 1); else if (k === "arrowdown" || k === "s") setNotch(notch - 1); else if (k === " ") setNotch(0); else if (k === "e") setNotch(-8);
    else if (k === "a") doorOpen(-1); else if (k === "d") doorOpen(1); else if (k === "f") doorClose(); else if (k === "h") snd.horn();
    else if (k === "c") { viewI = (viewI + 1) % VIEWS.length; cam.tsX = 0; viewBtn.textContent = "視点: " + VIEWS[viewI]; } else if (k === "m") toggleMode();
    else if (k === "t") { timeScale = timeScale === 1 ? 2 : timeScale === 2 ? 4 : 1; tsBtn.textContent = "×" + timeScale; } else if (k === "p" || k === "escape") paused = !paused;
    else if (k >= "1" && k <= "8") announce(["dep", "next", "soon", "close", "xfer", "cross", "term", "delay"][Number(k) - 1]); else used = false;
    if (used) { e.preventDefault(); snd.init(); }
  };
  root.addEventListener("keydown", onKey);
  const onKeyUp = (e: KeyboardEvent): void => { keysDown.delete(e.key.toLowerCase()); };
  const onBlur = (): void => { keysDown.clear(); };
  root.addEventListener("keyup", onKeyUp); root.addEventListener("blur", onBlur);
  const ptrs = new Map<number, { x: number; y: number; pan: boolean }>();
  const onDown = (e: PointerEvent): void => { ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY, pan: e.button === 2 || e.button === 1 || e.shiftKey }); try { cv.setPointerCapture(e.pointerId); } catch (_x) { /* */ } root.focus(); annMenu.style.display = "none"; };
  const onMove = (e: PointerEvent): void => {
    const q = ptrs.get(e.pointerId); if (!q) return;
    if (VIEWS[viewI] === "フリー") {
      const dx = e.clientX - q.x, dy = e.clientY - q.y;
      if (ptrs.size === 1) { if (q.pan || e.shiftKey) freePan(dx, dy); else { fcam.az -= dx * 0.006; fcam.el = Math.max(-0.15, Math.min(1.5, fcam.el + dy * 0.004)); } q.x = e.clientX; q.y = e.clientY; }
      else { const ps = Array.from(ptrs.values()).slice(0, 2); const d0 = Math.hypot(ps[0].x - ps[1].x, ps[0].y - ps[1].y); const m0x = (ps[0].x + ps[1].x) / 2, m0y = (ps[0].y + ps[1].y) / 2; q.x = e.clientX; q.y = e.clientY; const d1 = Math.hypot(ps[0].x - ps[1].x, ps[0].y - ps[1].y); const m1x = (ps[0].x + ps[1].x) / 2, m1y = (ps[0].y + ps[1].y) / 2; if (d0 > 1 && d1 > 1) fcam.d = Math.max(3, Math.min(1500, fcam.d * d0 / d1)); freePan(m1x - m0x, m1y - m0y); }
      return;
    }
    if (ptrs.size === 1) { const dx = e.clientX - q.x, dy = e.clientY - q.y; if (VIEWS[viewI] === "運転台") { cam.yaw = Math.max(-1.2, Math.min(1.2, cam.yaw - dx * 0.004)); cam.pitch = Math.max(-0.005, Math.min(0.005, cam.pitch + dy * 0.00002)); } else { cam.az -= dx * 0.006; cam.el = Math.max(-0.05, Math.min(1.4, cam.el + dy * 0.004)); } q.x = e.clientX; q.y = e.clientY; }
    else { const ps = Array.from(ptrs.values()).slice(0, 2); const d0 = Math.hypot(ps[0].x - ps[1].x, ps[0].y - ps[1].y); q.x = e.clientX; q.y = e.clientY; const d1 = Math.hypot(ps[0].x - ps[1].x, ps[0].y - ps[1].y); if (d0 > 1 && d1 > 1) cam.d = Math.max(8, Math.min(250, cam.d * d0 / d1)); }
  };
  const onUp = (e: PointerEvent): void => { ptrs.delete(e.pointerId); };
  const onWheel = (e: WheelEvent): void => { e.preventDefault(); if (VIEWS[viewI] === "フリー") { fcam.d = Math.max(3, Math.min(1500, fcam.d * Math.exp(e.deltaY * 0.0012))); return; } cam.d = Math.max(8, Math.min(250, cam.d * Math.exp(e.deltaY * 0.001))); };
  cv.addEventListener("pointerdown", onDown); cv.addEventListener("pointermove", onMove); cv.addEventListener("pointerup", onUp); cv.addEventListener("pointercancel", onUp); cv.addEventListener("wheel", onWheel, { passive: false });
  const onCtx = (e: Event): void => { e.preventDefault(); }; cv.addEventListener("contextmenu", onCtx);

  // ---- loop ----
  let alive = true, raf = 0, last = performance.now(), acc = 0, frameDt = 0.016;
  const resize = (): void => { const dpr = Math.min(window.devicePixelRatio || 1, 1.5); const w = Math.max(1, Math.round(cv.clientWidth * dpr)), h = Math.max(1, Math.round(cv.clientHeight * dpr)); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } };
  const ro = new ResizeObserver(resize); ro.observe(cv); resize();
  function renderFrame(): void {
    const p = player; if (!p) return;
    const ox = Math.floor(p.x / 512) * 512;
    const c = camera(ox), vw = VIEWS[viewI], O = W(ox, 0);
    const cs = vw === "運転台" ? p.x + 300 * p.dir : vw === "フリー" ? projS(fcam.x, fcam.z)[0] : projS(c.eye[0] + O[0], c.eye[2] + O[1])[0];
    R.ensureChunks(cs, vw === "フリー" ? 2 : 1);
    for (const t of trains) t.hideLead = t.player && phase === "run" && VIEWS[viewI] === "運転台";
    const lamps: RLamp[] = [];
    for (const s of world.sigs) { if (s.x < p.x - 300 || s.x > p.x + 1600) continue; lamps.push({ x: s.x, z: s.z, k: s.aspect === 0 ? 0 : s.aspect === 1 ? 1 : 2, col: s.aspect === 0 ? "#ff2a1a" : s.aspect === 1 ? "#ffc21a" : "#2aff6a" }); }
    const xc = p.x - p.dir * FRONT_OFF;
    const rx: RXing[] = xst.filter((x) => Math.abs(x.c - cs) < 1600).map((x) => ({ units: x.units, arm: x.arm, flash: x.active ? (Math.floor(x.flashT * 2.6) % 2) : -1, dirUp: x.active && x.dirUp, dirDn: x.active && x.dirDn }));
    const foc = vw === "フリー" ? [c.at[0], 0, c.at[2]] as V3 : toW([xc - ox, 0, zOn(p.path, xc)], ox);
    R.render(c, ox, trains, lamps, foc, rx);
    let bl = 0; if (phase === "run" && !paused) { const ew = [c.eye[0] + O[0], c.eye[2] + O[1]]; for (const x of xst) if (x.active) { const xw = W(x.c, 0); const d = Math.hypot(xw[0] - ew[0], xw[1] - ew[1]); bl = Math.max(bl, 1 - d / 450); } }
    snd.bell(bl, frameDt);
    drawHUD();
  }
  function tick(now: number): void {
    if (!alive) return;
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000)); last = now; frameDt = dt; freeMove(dt);
    if (!paused && (phase === "run" || phase === "result")) { acc += dt * timeScale; let n = 0; while (acc >= 0.05 && n < 40) { simStep(0.05); acc -= 0.05; n++; } if (n >= 40) acc = 0; }
    if (player) snd.update(phase === "run" && !paused ? player.v : 0, player.aAct);
    renderFrame();
    raf = requestAnimationFrame(tick);
  }
  setupPreview(); buildMenu(); R.ensureChunks(0, 99);
  raf = requestAnimationFrame(tick);
  return {
    dispose(): void { alive = false; cancelAnimationFrame(raf); ro.disconnect(); root.removeEventListener("keydown", onKey); root.removeEventListener("keyup", onKeyUp); root.removeEventListener("blur", onBlur); if (voiceOK) window.speechSynthesis.cancel(); if (snd.ctx) void snd.ctx.close(); R.dispose(); clearEl(root); },
    debug: {
      start(type: string, dest: string, m: string): void { selType = type; selDest = dest; selMode = m; begin(); },
      fast(sec: number): void { const n = Math.round(sec / 0.05); for (let i = 0; i < n; i++) { simStep(0.05); if (phase !== "run") break; } },
      state(): Record<string, unknown> { return { phase, x: player ? player.x : 0, v: player ? player.v * 3.6 : 0, clock: hms(clock), si: player ? player.si : 0, crossings, log: log.slice(), trains: trains.map((t) => t.ai + "#" + t.id + "@" + Math.round(t.x) + ":" + t.state), segs: route.segs.map((s) => s.res), result: resultBox.textContent, xings: xst.map((x) => ({ c: x.c, arm: Math.round(x.arm * 100) / 100, active: x.active, down: x.downCount })), free: { ...fcam }, keys: Array.from(keysDown) }; },
      freeCam(o: { x?: number; y?: number; z?: number; az?: number; el?: number; d?: number; follow?: boolean; s?: number; n?: number }): void { if (o.s !== undefined) { const q = W(o.s, o.n ?? 0); fcam.x = q[0]; fcam.z = q[1]; fcam.follow = false; fcam.init = true; } Object.assign(fcam, o); },
      freeStep(sec: number): void { freeMove(sec); },
      view(i: number): void { viewI = i; cam.tsX = 0; viewBtn.textContent = "視点: " + VIEWS[viewI]; },
      scale(k: number): void { timeScale = k; },
    },
  };
}
