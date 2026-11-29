// Check the home page after publishing a headline: no page errors, no sideways
// scroll, and the headline spot shows the expected title, at desktop and phone width.
//   node tools/gameday/check-home.cjs "<title>"
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const want = process.argv[2] || '';
  const url = 'file://' + path.resolve(__dirname, '..', '..', 'docs', 'index.html');
  const b = await chromium.launch(); let ok = true;
  for (const w of [1280, 390]) {
    const p = await b.newPage({ viewport: { width: w, height: 900 } }); const errs = [];
    p.on('pageerror', e => errs.push(e.message));
    await p.goto(url, { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(900);
    const r = await p.evaluate(() => ({ title: document.querySelector('section.lead h1')?.textContent || '', img: !!document.querySelector('section.lead .lead-art img'), sw: document.documentElement.scrollWidth }));
    const good = !errs.length && r.sw <= w && (!want || r.title === want);
    ok = ok && good;
    console.log(`${w}px: ${good ? 'OK' : 'PROBLEM'} · title "${r.title}" · art ${r.img ? 'yes' : 'no'}${r.sw > w ? ` · scrolls sideways (${r.sw}px)` : ''}${errs.length ? ' · errors: ' + errs.join('; ') : ''}`);
  }
  await b.close(); process.exit(ok ? 0 : 1);
})();
