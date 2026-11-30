// Records the portfolio site as a demo: Brave (headless) is driven through
// the DevTools protocol while it scrolls the page, flips the theme and
// switches language, and every frame it paints is saved with its time.
//
//   npx next dev -p 3123                                  (in another terminal)
//   node scripts/project-cards/record_site.mjs            (writes out/site_frames/)
//
// Then make_site_demo.py turns the frames into the card and the video.

import { spawn } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = join(HERE, 'out', 'site_frames');
const URL = process.env.SITE ?? 'http://localhost:3123/en';
const [W, H] = [1440, 810];
const PORT = 9333;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

rmSync(OUT, { recursive: true, force: true });
// A fresh profile each time: no saved theme or "intro seen" from a last run.
rmSync(join(HERE, 'out', '.brave-profile'), { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

const browser = spawn('brave-browser', [
  '--headless=new', `--remote-debugging-port=${PORT}`, '--hide-scrollbars',
  '--no-first-run', '--no-default-browser-check', '--disable-extensions',
  `--user-data-dir=${join(HERE, 'out', '.brave-profile')}`,
  `--window-size=${W},${H}`, 'about:blank',
], { stdio: 'ignore' });

async function target() {
  for (let i = 0; i < 50; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
      const page = list.find((t) => t.type === 'page');
      if (page) return page.webSocketDebuggerUrl;
    } catch {}
    await sleep(200);
  }
  throw new Error('Brave did not start');
}

const ws = new WebSocket(await target());
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let nextId = 0;
const pending = new Map();
const frames = [];
ws.addEventListener('message', ({ data }) => {
  const msg = JSON.parse(data);
  if (msg.id && pending.has(msg.id)) {
    pending.get(msg.id)(msg.result);
    pending.delete(msg.id);
  } else if (msg.method === 'Page.screencastFrame') {
    const { data: jpeg, metadata, sessionId } = msg.params;
    frames.push({ jpeg, t: metadata.timestamp });
    send('Page.screencastFrameAck', { sessionId });
  }
});
const send = (method, params = {}) =>
  new Promise((resolve) => {
    const id = ++nextId;
    pending.set(id, resolve);
    ws.send(JSON.stringify({ id, method, params }));
  });
/** Runs [expression] in the page; its value. */
const js = async (expression) =>
  (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }))
    .result?.value;

await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] });

// Wait for the dev server (it compiles the page on the first request).
for (let i = 0; i < 120; i++) {
  try { if ((await fetch(URL)).ok) break; } catch {}
  await sleep(1000);
}

await send('Page.navigate', { url: URL });
await sleep(400);
await send('Page.startScreencast', { format: 'jpeg', quality: 90, maxWidth: W, maxHeight: H, everyNthFrame: 1 });

/** Glides to [y] over [ms], like a person scrolling. */
const glide = (y, ms) => js(`new Promise((done) => {
  const from = scrollY, to = ${y}, t0 = performance.now();
  const step = (now) => {
    const k = Math.min(1, (now - t0) / ${ms});
    const e = k < .5 ? 4*k*k*k : 1 - Math.pow(-2*k + 2, 3) / 2;
    // 'instant': the site's smooth scrolling would restart on every step.
    scrollTo({ top: from + (to - from) * e, behavior: 'instant' });
    k < 1 ? requestAnimationFrame(step) : done();
  };
  requestAnimationFrame(step);
})`);
const top = (id) => js(`(document.getElementById('${id}')?.getBoundingClientRect().top ?? 0) + scrollY - 70`);
const click = (selector) => js(`document.querySelector('${selector}')?.click()`);

await sleep(3500); // the intro, then the hero

// Down through the sections, a pause on each.
for (const id of ['experience', 'projects', 'skills', 'education', 'certificates']) {
  const value = await top(id);
  await glide(value, 1400);
  await sleep(id === 'projects' ? 2600 : 1300);
  if (id === 'projects') {
    // The project cards, one row after another.
    await glide(value + 650, 1600);
    await sleep(1800);
    await glide(value + 1300, 1600);
    await sleep(1800);
  }
}
await glide(0, 2200);
await sleep(1200);

// The theme toggle (dark -> light), then Arabic, right to left.
await click('.header-controls .icon-btn:not(.lang-btn):not(.menu-btn)');
await sleep(2200);
await click('.lang-btn');
await sleep(3000);
const projectsAr = await top('projects');
await glide(projectsAr, 1600);
await sleep(2400);
await glide(0, 1600);
await sleep(1500);

await send('Page.stopScreencast');
await sleep(300);
const t0 = frames[0].t;
const index = frames.map((f, i) => {
  const name = `f${String(i).padStart(5, '0')}.jpg`;
  writeFileSync(join(OUT, name), Buffer.from(f.jpeg, 'base64'));
  return `${name} ${(f.t - t0).toFixed(4)}`;
});
writeFileSync(join(OUT, 'times.txt'), index.join('\n') + '\n');
console.log(`recorded ${frames.length} frames, ${(frames.at(-1).t - t0).toFixed(1)} s`);
ws.close();
browser.kill();
