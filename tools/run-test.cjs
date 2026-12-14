
const puppeteer = require("puppeteer-core");
const path = require("path");
(async () => {
  const [type, dest, mode] = (process.argv[2] || "R,main,auto").split(",");
  const out = process.argv[3] || "/workspace/train-operation-sim/test-out";
  require("fs").mkdirSync(out, { recursive: true });
  const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--window-size=1280,720"] });
  const p = await b.newPage(); await p.setViewport({ width: 1280, height: 720 });
  const errs = []; p.on("pageerror", (e) => errs.push("PAGEERR " + e.message)); p.on("console", (m) => { if (m.type() === "error") errs.push("CONSOLE " + m.text()); });
  await p.goto("file://" + path.resolve(__dirname, "../index.html") + "?test=1");
  await new Promise((r) => setTimeout(r, 2500));
  await p.screenshot({ path: out + "/00-menu.png" });
  const t0 = Date.now();
  await p.evaluate((a, b2, c) => window.__game.debug.start(a, b2, c), type, dest, mode);
  await new Promise((r) => setTimeout(r, 2500));
  await p.screenshot({ path: out + "/01-start.png" });
  const shots = (process.argv[4] || "").split(";").filter(Boolean).map((s) => s.split(":").map(Number));
  let simT = 0, st = null;
  for (let i = 0; i < 400; i++) {
    st = await p.evaluate(() => { window.__game.debug.fast(20); return window.__game.debug.state(); });
    simT += 20;
    for (const sh of shots) if (sh[0] > simT - 20 && sh[0] <= simT) { await p.evaluate((v) => window.__game.debug.view(v), sh[1]); await new Promise((r) => setTimeout(r, 2500)); await p.screenshot({ path: out + "/t" + sh[0] + "-v" + sh[1] + ".png" }); }
    if (st.phase !== "run") break;
  }
  await new Promise((r) => setTimeout(r, 1500));
  st = await p.evaluate(() => window.__game.debug.state());
  await p.screenshot({ path: out + "/99-end.png" });
  console.log("simT", simT, "wall", (Date.now() - t0) / 1000, "phase", st.phase, "x", Math.round(st.x), "clock", st.clock, "crossings", st.crossings);
  console.log(st.log.join("\n"));
  console.log("TRAINS", st.trains.join(" "));
  console.log("RESULT", st.result);
  console.log("XINGS", JSON.stringify(st.xings));
  console.log("ERRORS", errs.slice(0, 20).join("\n"));
  await b.close();
})();
