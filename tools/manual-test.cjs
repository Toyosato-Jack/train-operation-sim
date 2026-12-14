
const puppeteer = require("puppeteer-core"); const path = require("path");
(async () => {
  const out = "/workspace/train-operation-sim/test-man"; require("fs").mkdirSync(out, { recursive: true });
  const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const p = await b.newPage(); await p.setViewport({ width: 1280, height: 720 });
  const errs = []; p.on("pageerror", (e) => errs.push("PAGEERR " + e.message)); p.on("console", (m) => { if (m.type() === "error") errs.push("CONSOLE " + m.text()); });
  await p.goto("file://" + path.resolve(__dirname, "../index.html") + "?test=1");
  await new Promise((r) => setTimeout(r, 1500));
  await p.evaluate(() => window.__game.debug.start("L", "main", "manual"));
  await new Promise((r) => setTimeout(r, 2000));
  await p.screenshot({ path: out + "/m0-cab-origin.png" });
  const key = async (k, n = 1) => { for (let i = 0; i < n; i++) await p.keyboard.press(k); };
  await p.evaluate(() => document.getElementById("app").focus());
  await p.evaluate(() => window.__game.debug.fast(47));
  await key("f"); await p.evaluate(() => window.__game.debug.fast(4));
  await key("2");
  await key("ArrowUp", 9);
  await p.evaluate(() => window.__game.debug.fast(25));
  let st = await p.evaluate(() => window.__game.debug.state()); console.log("after power", st.v.toFixed(1), Math.round(st.x));
  await key(" "); await p.evaluate(() => window.__game.debug.fast(30));
  st = await p.evaluate(() => window.__game.debug.state()); console.log("coast", st.v.toFixed(1), Math.round(st.x));
  await new Promise((r) => setTimeout(r, 2000)); await p.screenshot({ path: out + "/m1-cab-run.png" });
  // brake to stop for Higashimachi (stop 1530)
  for (let i = 0; i < 200; i++) {
    st = await p.evaluate(() => { window.__game.debug.fast(0.5); return window.__game.debug.state(); });
    const d = 1530 - st.x, v = st.v / 3.6; if (v <= 0.001 && d < 5) break;
    const need = v * v / (2 * Math.max(0.5, d));
    if (d < 400) { if (need > 0.75) await key("ArrowDown"); else if (need < 0.4) await key("ArrowUp"); }
  }
  st = await p.evaluate(() => window.__game.debug.state()); console.log("stopped", st.v.toFixed(2), (st.x).toFixed(2));
  await key("d"); await key("a"); await p.evaluate(() => window.__game.debug.fast(5));
  await new Promise((r) => setTimeout(r, 1500)); await p.evaluate(() => window.__game.debug.view(2)); await new Promise((r) => setTimeout(r, 2000));
  await p.screenshot({ path: out + "/m2-side-doors.png" });
  st = await p.evaluate(() => window.__game.debug.state());
  console.log(st.log.join("\n")); console.log("ERR", errs.join("\n")); await b.close();
})();
