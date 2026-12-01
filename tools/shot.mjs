// Headless screenshot helper: node tools/shot.mjs <out.png> "<query string>" [width] [height]
// ACTIONS="wait:2000;key:KeyW;eval:...;shot:shots/a.png" runs scripted steps before the final shot.
import { chromium } from 'playwright-core';
const [out = 'shots/shot.png', query = '', w = '1440', h = '810'] = process.argv.slice(2);
const port = process.env.PORT || '5300';
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--use-gl=angle', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
const mobile = process.env.MOBILE;
const page = await browser.newPage(mobile
  ? { viewport: mobile === 'landscape' ? { width: 844, height: 390 } : { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
  : { viewport: { width: +w, height: +h }, deviceScaleFactor: 1 });
const logs = [];
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') logs.push(`[${m.type()}] ${m.text()}`); });
page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
await page.goto(`http://127.0.0.1:${port}/?${query}`, { waitUntil: 'load' });
try { await page.waitForFunction(() => window.__ready === true, null, { timeout: 120000 }); } catch { logs.push('[shot] timed out waiting for __ready'); }
await page.waitForTimeout(Number(process.env.SETTLE || 600));
for (const step of (process.env.ACTIONS || '').split(';;').filter(Boolean)) {
  const i = step.indexOf(':'); const cmd = step.slice(0, i), arg = step.slice(i + 1);
  try {
    if (cmd === 'wait') await page.waitForTimeout(Number(arg));
    else if (cmd === 'shot') await page.screenshot({ path: arg });
    else if (cmd === 'key') await page.keyboard.press(arg);
    else if (cmd === 'down') await page.keyboard.down(arg);
    else if (cmd === 'up') await page.keyboard.up(arg);
    else if (cmd === 'eval') await page.evaluate(arg);
    else if (cmd === 'click') { const [x, y] = arg.split(',').map(Number); await page.mouse.click(x, y); }
    else if (cmd === 'log') console.log(arg + ' =', JSON.stringify(await page.evaluate(arg)));
  } catch (e) { logs.push(`[action ${step}] ${e.message.split('\n')[0]}`); }
}
await page.screenshot({ path: out });
await browser.close();
if (logs.length) console.log(logs.slice(0, 30).join('\n'));
console.log('saved', out);
