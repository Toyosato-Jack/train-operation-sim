
const puppeteer = require("puppeteer-core");
const path = require("path");
(async () => {
  const [type, dest] = (process.argv[2] || "R,main").split(",");
  const out = process.argv[3] || "/workspace/train-operation-sim/test-vis";
  const plan = JSON.parse(process.argv[4] || "[]");
  require("fs").mkdirSync(out, { recursive: true });
  const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--window-size=1280,720"] });
  const p = await b.newPage(); await p.setViewport({ width: 1280, height: 720 });
  const errs = []; p.on("pageerror", (e) => errs.push("PAGEERR " + e.message)); p.on("console", (m) => { if (m.type() === "error") errs.push("CONSOLE " + m.text()); });
  await p.goto("file://" + path.resolve(__dirname, "../index.html") + "?test=1");
  await new Promise((r) => setTimeout(r, 2000));
  await p.evaluate((a, b2) => window.__game.debug.start(a, b2, "auto"), type, dest);
  for (const s of plan) {
    let st = await p.evaluate(() => window.__game.debug.state());
    let n = 0; while (st.x < s.x && st.phase === "run" && n < 2000) { st = await p.evaluate(() => { window.__game.debug.fast(1); return window.__game.debug.state(); }); n++; }
    await p.evaluate((v) => window.__game.debug.view(v), s.view);
    if (s.free) await p.evaluate((f) => window.__game.debug.freeCam(f), s.free);
    if (s.keys) { await p.focus("body"); for (const k of s.keys) { await p.keyboard.down(k); } await new Promise((r) => setTimeout(r, 700)); for (const k of s.keys) await p.keyboard.up(k); }
    if (s.drag) { await p.mouse.move(640, 360); await p.mouse.down({ button: s.drag.button || "left" }); await p.mouse.move(640 + s.drag.dx, 360 + s.drag.dy, { steps: 8 }); await p.mouse.up({ button: s.drag.button || "left" }); }
    if (s.wheel) { await p.mouse.move(640, 360); await p.mouse.wheel({ deltaY: s.wheel }); }
    await new Promise((r) => setTimeout(r, s.wait || 3500));
    st = await p.evaluate(() => window.__game.debug.state());
    await p.screenshot({ path: out + "/" + s.name + ".png" });
    console.log(s.name, "x", Math.round(st.x), "v", Math.round(st.v), "xings", JSON.stringify(st.xings.filter((q) => q.active || q.arm > 0)), "free", JSON.stringify({ x: Math.round(st.free.x), z: Math.round(st.free.z), az: st.free.az.toFixed(2), d: Math.round(st.free.d), follow: st.free.follow }));
  }
  console.log("ERRORS", errs.slice(0, 20).join("\n"));
  await b.close();
})();
