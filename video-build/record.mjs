// Records the whole video in real time through Chrome's screencast and logs when each narration sentence starts.
import { spawn } from "node:child_process";
import { writeFileSync, mkdtempSync, mkdirSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { fileURLToPath } from "node:url";

const here = fileURLToPath(new URL(".", import.meta.url));
const FRAMES = join(here, "frames");
rmSync(FRAMES, { recursive: true, force: true });
mkdirSync(FRAMES, { recursive: true });
const script = JSON.parse(readFileSync(join(here, "script.json"), "utf8"));
const dur = Object.fromEntries(script.map((s) => {
  const b = readFileSync(join(here, "audio", `${s.id}.wav`));
  return [s.id, (b.length - 44) / (b.readUInt32LE(24) * 2)];
}));
const SLIDES = pathToFileURL(join(here, "slides.built.html")).href;
const GAP = 250; // silence after each sentence, ms
const W = 1920, H = 980;

const profile = mkdtempSync(join(tmpdir(), "wn-rec-"));
const chrome = spawn("C:/Program Files/Google/Chrome/Application/chrome.exe",
  ["--headless=new", "--disable-gpu", "--remote-debugging-port=9341", `--user-data-dir=${profile}`, `--window-size=${W},${H + 100}`,
   "--allow-file-access-from-files", "--hide-scrollbars", "--force-device-scale-factor=1", "about:blank"], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let ws, id = 0;
const pending = new Map();
let all = new Set();
let lastFrame = null, frameNo = 0, rec = false, recAcc = 0, recSince = 0;
const frames = [], marks = {};
const recNow = () => recAcc + (rec ? (Date.now() - recSince) / 1000 : 0);

const send = (method, params = {}, sessionId) => new Promise((r) => {
  const n = ++id; pending.set(n, r);
  ws.send(JSON.stringify({ id: n, method, params, ...(sessionId ? { sessionId } : {}) }));
});
const evalTop = async (expression) => (await send("Runtime.evaluate", { returnByValue: true, awaitPromise: true, expression })).result?.result?.value;
const evalIn = async (who, expression) => {
  const sid = phones[who];
  if (!sid) return undefined;
  return (await send("Runtime.evaluate", { returnByValue: true, awaitPromise: true, expression }, sid)).result?.result?.value;
};
let phones = {};
async function resolvePhones() {
  const found = {};
  for (const sid of all) {
    const r = await send("Runtime.evaluate", { returnByValue: true, expression: "location.hostname" }, sid);
    const who = /^(seller|buyer|kitchen)\./.exec(r.result?.result?.value ?? "")?.[1];
    if (who) found[who] = sid;
  }
  phones = found;
}
function saveFrame(b64, t) {
  const name = `${String(frameNo++).padStart(6, "0")}.jpg`;
  writeFileSync(join(FRAMES, name), Buffer.from(b64, "base64"));
  frames.push({ f: name, t });
}
function setRec(on) {
  if (on === rec) return;
  if (on) { rec = true; recSince = Date.now(); if (lastFrame) saveFrame(lastFrame, recAcc); }
  else { recAcc += (Date.now() - recSince) / 1000; rec = false; }
}

// ---- overlay (cursor + result badge), injected into the judge page
const inject = () => evalTop(`(()=>{
  if (document.getElementById("fc")) return "have";
  const st = document.createElement("style");
  st.textContent = \`
   #fc{position:fixed;left:0;top:0;z-index:2147483647;pointer-events:none;transform:translate(960px,520px);transition:transform .6s cubic-bezier(.4,0,.2,1);filter:drop-shadow(0 4px 6px rgba(0,0,0,.45))}
   #fr{position:fixed;left:0;top:0;z-index:2147483646;pointer-events:none;width:70px;height:70px;margin:-35px 0 0 -35px;border-radius:50%;border:5px solid #34d399;opacity:0}
   #fr.go{animation:frip .5s ease-out}
   @keyframes frip{0%{opacity:.95;transform:translate(var(--x),var(--y)) scale(.2)}100%{opacity:0;transform:translate(var(--x),var(--y)) scale(1.3)}}
   #fb{position:fixed;left:50%;top:12px;z-index:2147483645;pointer-events:none;transform:translate(-50%,-14px);opacity:0;transition:opacity .25s,transform .25s;padding:12px 30px;border-radius:999px;font:800 27px/1.2 "Plus Jakarta Sans Variable","Segoe UI",sans-serif;color:#04170f;box-shadow:0 10px 30px rgba(0,0,0,.45);white-space:nowrap}
   #fb.on{opacity:1;transform:translate(-50%,0)}
   #fb.ok{background:#4ade80}#fb.warn{background:#fbbf24}#fb.no{background:#ff7b7b}\`;
  document.head.appendChild(st);
  const c = document.createElement("div"); c.id = "fc";
  c.innerHTML = '<svg width="40" height="40" viewBox="0 0 32 32"><path d="M4 2 L4 26 L10 20.5 L14.5 30 L18.5 28 L14 18.8 L22 18.8 Z" fill="#fff" stroke="#111" stroke-width="2" stroke-linejoin="round"/></svg>';
  const r = document.createElement("div"); r.id = "fr";
  const b = document.createElement("div"); b.id = "fb";
  document.documentElement.append(r, c, b);
  return "ok";
})()`);
let curX = 960, curY = 520;
async function moveCursor(x, y, ms = 650) {
  curX = x; curY = y;
  await evalTop(`document.getElementById("fc").style.transform = "translate(${Math.round(x - 4)}px,${Math.round(y - 2)}px)"`);
  await sleep(ms);
}
async function clickFx() {
  await evalTop(`(()=>{const r=document.getElementById("fr");r.style.setProperty("--x","${Math.round(curX)}px");r.style.setProperty("--y","${Math.round(curY)}px");r.classList.remove("go");void r.offsetWidth;r.classList.add("go");})()`);
}
const showBadge = (kind, text) => evalTop(`(()=>{const b=document.getElementById("fb");b.className="on "+${JSON.stringify(kind)};b.textContent=${JSON.stringify(text)};})()`);
const hideBadge = () => evalTop(`(()=>{const b=document.getElementById("fb");if(b)b.className="";})()`);

async function iframeRect(who) {
  return evalTop(`(()=>{const f=[...document.querySelectorAll("iframe")].find(f=>f.src.includes(${JSON.stringify(who + ".localhost")}));const r=f.getBoundingClientRect();return {x:r.x,y:r.y}})()`);
}
/** Scroll an element of a phone into view, glide the cursor to it, click it. `pick` is JS returning the element. */
async function tap(who, pick, { move = 650, smooth = true } = {}) {
  // scroll only inside the phone (scrollIntoView would also scroll the judge page around it)
  // carousels (the sample photos) scroll sideways inside the phone, so the cursor never lands outside it
  await evalIn(who, `(()=>{const el=(${pick});if(!el)return;let p=el.parentElement;while(p&&p!==document.body){const cs=getComputedStyle(p);if(/(auto|scroll)/.test(cs.overflowX)&&p.scrollWidth>p.clientWidth+2){const r=el.getBoundingClientRect(),pr=p.getBoundingClientRect();p.scrollTo({left:p.scrollLeft+(r.left-pr.left)-(pr.width-r.width)/2,behavior:"smooth"});break}p=p.parentElement}})()`);
  await evalIn(who, `(()=>{const el=(${pick});if(!el)return;const r=el.getBoundingClientRect();const top=Math.max(0,window.scrollY+r.top-innerHeight/2+r.height/2);window.scrollTo({top,behavior:${smooth ? '"smooth"' : '"instant"'}})})()`);
  await sleep(smooth ? 750 : 120);
  const r = await evalIn(who, `(()=>{const el=(${pick});if(!el)return null;const r=el.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`);
  if (!r) return false;
  const vw = await evalIn(who, "innerWidth");
  if (r.x < 0 || r.x > vw) console.log("   WARN target outside the phone", who, Math.round(r.x), vw);
  const o = await iframeRect(who);
  await moveCursor(o.x + r.x, o.y + r.y, move);
  await clickFx();
  await sleep(120);
  await evalIn(who, `(${pick}).click()`);
  return true;
}
async function waitFor(fn, ms = 8000, every = 200) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) { const v = await fn(); if (v) return v; await sleep(every); }
  return null;
}
const urlOf = (who) => evalIn(who, "location.pathname");
const sampleBtn = (i) => `[...document.querySelectorAll("button")].filter(b=>b.querySelector("img"))[${i}]`;
const guideTop = () => evalTop(`(()=>{const c=document.querySelector("div.fixed aside ol li");return c?c.innerText:""})()`);

// ---- narration clock: sentence i starts when the previous one ended (audio + gap) and its action is done
async function say(sid, action) {
  marks[sid] = recNow();
  console.log(`[${marks[sid].toFixed(1)}s] ${sid}`);
  await Promise.all([sleep(dur[sid] * 1000 + GAP), action ? action() : null]);
}

async function slide(name, sentences) {
  setRec(false);
  await send("Page.navigate", { url: `${SLIDES}?s=${name}` });
  await sleep(1200);
  await evalTop("document.fonts.ready.then(()=>true)");
  await sleep(300);
  setRec(true);
  await sleep(450);
  let n = 0;
  for (const [sid, step] of sentences) {
    await evalTop(`window.step(${step})`);
    await say(sid);
    n++;
  }
  await sleep(250);
}

async function cover() {
  setRec(false);
  lastFrame = null;
  await send("Page.navigate", { url: `${SLIDES}?s=cover` });
  await waitFor(() => lastFrame, 5000, 50);
  await sleep(1200);
  await evalTop("document.fonts.ready.then(()=>true)");
  setRec(true);
  await sleep(250);
  await evalTop("window.step(1)");
  await sleep(4300);
}

async function openJudge(navigate = true) {
  if (navigate) { all = new Set(); phones = {}; await send("Page.navigate", { url: "http://localhost:3000/" }); }
  const ok = await waitFor(async () => {
    await resolvePhones();
    if (Object.keys(phones).length < 3) return false;
    const n = await evalIn("seller", `[...document.querySelectorAll("button")].filter(b=>b.querySelector("img")).length`);
    const spl = await evalTop(`document.querySelectorAll(".phone-splash").length`);
    return n >= 13 && spl === 0;
  }, 40000, 400);
  if (!ok) throw new Error("phones did not load");
  await inject();
}

function parseResult(txt, label) {
  const lines = txt.split("\n").map((s) => s.trim()).filter(Boolean);
  const after = (k) => { const i = lines.findIndex((l) => l.startsWith(k)); return i >= 0 ? lines[i + 1] : null; };
  const what = after("What is it?"), fresh = after("How fresh?");
  const refused = /refused/i.test(txt);
  const lessFresh = /price would drop sooner/i.test(txt);
  const parts = [what, fresh].filter(Boolean).map((p) => p.replace(" · ", " "));
  if (refused) return ["no", `${label}  ✕ Refused · ${parts.join(" · ")}`];
  if (lessFresh) return ["warn", `${label}  ⚠ Accepted, price drops sooner · ${parts.join(" · ")}`];
  return ["ok", `${label}  ✓ Accepted · ${parts.join(" · ")}`];
}
async function testPhoto(i, label, move = 480) {
  const before = await guideTop();
  await hideBadge();
  await tap("seller", sampleBtn(i), { move });
  if (!(await waitFor(async () => (await guideTop()) !== before, 3500, 100))) {
    await evalIn("seller", `(${sampleBtn(i)}).click()`);
    await waitFor(async () => (await guideTop()) !== before, 8000, 100);
  }
  await sleep(250);
  const [kind, text] = parseResult(await guideTop(), label);
  console.log("   ", text);
  await showBadge(kind, text);
  await sleep(650);
}

try {
  let targets;
  for (let i = 0; i < 40; i++) { try { targets = await (await fetch("http://127.0.0.1:9341/json")).json(); break; } catch { await sleep(500); } }
  ws = new WebSocket(targets.find((t) => t.type === "page").webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id) pending.get(d.id)?.(d);
    else if (d.method === "Target.attachedToTarget") all.add(d.params.sessionId);
    else if (d.method === "Target.detachedFromTarget") all.delete(d.params.sessionId);
    else if (d.method === "Page.screencastFrame" && !d.sessionId) {
      lastFrame = d.params.data;
      if (rec) saveFrame(d.params.data, recNow());
      send("Page.screencastFrameAck", { sessionId: d.params.sessionId });
    }
  };
  await send("Page.enable");
  await send("Emulation.setDeviceMetricsOverride", { width: W, height: H, deviceScaleFactor: 1, mobile: false });
  await send("Target.setAutoAttach", { autoAttach: true, waitForDebuggerOnStart: false, flatten: true });
  await send("Page.startScreencast", { format: "jpeg", quality: 88, maxWidth: W, maxHeight: H, everyNthFrame: 1 });

  // 0. animated cover (music only), 1. the problem, 2. the idea
  await cover();
  await slide("problem", [["A1", 1], ["A2", 2], ["A3", 3], ["A4", 4]]);
  await slide("solution", [["B1", 1], ["B2", 2]]);

  // 3. live demo on the three phones
  setRec(false);
  await openJudge();           // loads off-camera so the video never shows a blank wait
  // reload on camera once so the launch screens are part of the story
  setRec(false);
  lastFrame = null; all = new Set(); phones = {};
  await send("Page.navigate", { url: "http://localhost:3000/" });
  await waitFor(() => lastFrame, 5000, 50);
  setRec(true);
  await say("C1", async () => { await openJudge(false); await sleep(400); });
  await say("C2", async () => { await tap("seller", sampleBtn(1)); });
  await say("C3", async () => {
    const [k, t] = parseResult(await guideTop(), "Fresh bread");
    await showBadge(k, t);
    await evalIn("seller", `window.scrollTo({top: 700, behavior: "smooth"})`);
    await sleep(2200);
    await evalIn("seller", `window.scrollTo({top: 1500, behavior: "smooth"})`);
  });
  await say("C4", async () => {
    await evalIn("seller", `(()=>{
      const set=(el,v)=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(el,v);el.dispatchEvent(new Event("input",{bubbles:true}));};
      set(document.querySelector("input[name=temperature]"),"18");
      document.querySelector('input[name=preparedAgo][value="0"]').click();
      document.querySelector("input[name=noAllergens]").click();
      document.querySelector('input[name=limitHours][value="8"]').click();
    })()`);
    await hideBadge();
    await tap("seller", `document.querySelector("button[type=submit]")`);
  });
  await say("C5", async () => {
    const link = `[...document.querySelectorAll("a[href^='/buyer/lots/']")].find(a=>/Fresh bread/.test(a.innerText))`;
    await waitFor(() => evalIn("buyer", `Boolean(${link})`), 12000);
    await tap("buyer", link);
    if (!(await waitFor(async () => /^\/buyer\/lots\//.test(await urlOf("buyer")), 5000))) await evalIn("buyer", `location.href=${link}.getAttribute("href")`);
    await waitFor(async () => (await evalIn("buyer", `Boolean([...document.querySelectorAll("button")].find(b=>/^Reserve/i.test(b.innerText)))`)), 10000);
    await sleep(500);
    await tap("buyer", `[...document.querySelectorAll("button")].find(b=>/^Reserve/i.test(b.innerText))`);
    await waitFor(async () => /\/reserve$/.test(await urlOf("buyer")), 8000);
    await sleep(500);
    await tap("buyer", `document.querySelector("button[type=submit]")`);
    await waitFor(async () => /^\/reservations\/[^/]+$/.test(await urlOf("buyer")), 10000);
  });
  await say("C6", async () => { await sleep(300); });

  // 4. AI tests with different results
  await say("D1", async () => {
    await evalIn("seller", `location.href="/seller/new"`);
    await sleep(1200);
    await waitFor(async () => (await evalIn("seller", `[...document.querySelectorAll("button")].filter(b=>b.querySelector("img")).length`)) >= 13, 15000);
    // wait until React has attached its handlers: a click before that is silently lost
    await waitFor(() => evalIn("seller", `Object.keys(${sampleBtn(0)}).some(k=>k.startsWith("__reactProps"))`), 15000, 150);
  });
  await say("D2", async () => {
    await testPhoto(0, "Fresh vegetables");
    await testPhoto(1, "Fresh bread");
    await testPhoto(2, "Raw meat");
  });
  await say("D3", async () => {
    await testPhoto(3, "Overripe bananas");
    await testPhoto(4, "Stale bread");
  });
  await say("D4", async () => {
    await testPhoto(5, "Moldy clementine");
    await testPhoto(6, "Rotten tomato");
    await testPhoto(7, "Moldy bread");
  });
  await say("D4b", async () => {
    await hideBadge();
    // a photo that is not in the lab: the seller uploads a file from outside the test set
    const pick = `[...document.querySelectorAll("label,button")].find(e=>/Upload an image|Change image/i.test(e.innerText))`;
    await evalIn("seller", `(()=>{const el=(${pick});const r=el.getBoundingClientRect();window.scrollTo({top:Math.max(0,window.scrollY+r.top-innerHeight/3),behavior:"smooth"})})()`);
    await sleep(650);
    const r = await evalIn("seller", `(()=>{const r=(${pick}).getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`);
    const o = await iframeRect("seller");
    await moveCursor(o.x + r.x, o.y + r.y, 520);
    await clickFx();
    const before = await guideTop();
    await send("DOM.enable", {}, phones.seller);
    const doc = (await send("DOM.getDocument", { depth: 1 }, phones.seller)).result.root.nodeId;
    const node = (await send("DOM.querySelector", { nodeId: doc, selector: "input[type=file]" }, phones.seller)).result.nodeId;
    await send("DOM.setFileInputFiles", { files: [join(here, "assets", "manzana.jpg").replace(/\\/g, "/")], nodeId: node }, phones.seller);
    await waitFor(async () => (await guideTop()) !== before, 6000, 100);
    await sleep(300);
    const [kind, text] = parseResult(await guideTop(), "Rotten apple (new photo)");
    console.log("   ", text);
    await showBadge(kind, text);
    await sleep(1400);
  });
  await say("D5", async () => {
    await testPhoto(8, "Dog", 380);
    await testPhoto(9, "Laptop", 380);
    await testPhoto(11, "Building", 380);
  });
  await say("D6", async () => { await testPhoto(12, "Sealed can"); await sleep(1200); });
  await hideBadge();

  // 5. the evidence
  await slide("ai", [["E1", 1], ["E2", 2], ["E3", 3]]);

  // 6. impact, back on the phones
  setRec(false);
  await openJudge();
  setRec(true);
  await say("F1", async () => {
    await tap("kitchen", `document.querySelector("a[href='/impact']")`);
    await waitFor(async () => (await urlOf("kitchen")) === "/impact", 8000);
    await sleep(800);
    await evalIn("kitchen", `window.scrollTo({top: 500, behavior: "smooth"})`);
  });
  await sleep(1500);

  // 7. close
  await slide("close", [["G1", 1]]);
  await sleep(1200);
  setRec(false);
  const total = recAcc;
  writeFileSync(join(here, "timeline.json"), JSON.stringify({ frames, marks, total, dur }, null, 1));
  console.log("frames", frames.length, "total", total.toFixed(1));
} catch (e) {
  console.error("FAILED", e);
  writeFileSync(join(here, "timeline.partial.json"), JSON.stringify({ frames, marks }, null, 1));
  process.exitCode = 1;
} finally {
  try { ws?.close(); } catch {}
  chrome.kill();
}
