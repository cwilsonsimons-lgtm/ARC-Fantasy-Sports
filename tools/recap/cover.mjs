// Recap cover: a 1920x1080 title card for a matchup recap video: the two teams,
// their names and logos, the City Boys logo and the week, in the scoreboard colors and type
// (tools/recap/scoreboards.mjs).
//   node tools/recap/cover.mjs <season> <week> <team or owner id> [out.png]
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
const args = process.argv.slice(2), FINAL = args.includes('--final'), XMAS = args.includes('--xmas'), NOVS = args.includes('--no-vs'); // --no-vs: the opening card with the league logo in the middle instead of the VS (owner, 2026-12-29) // --xmas: the Christmas look, to match scoreboards.mjs --xmas
const [season, week, who, outArg] = args.filter(a => !a.startsWith('--'));
if (!season || !week || !who) { console.error('usage: cover.mjs <season> <week> <team name or owner id> [out.png] [--final]'); process.exit(1); }
const load = (file, key) => { const ctx = { window: {} }; vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(ROOT, 'docs', file), 'utf8'), ctx); return ctx.window[key]; };
const D = load('data.js', 'RECORDS'), ART = load('art.js', 'RECORDS_ART') || {};
const W = load(`weeks/${season}.js`, 'RECORDS_WEEKS')[season].weeks.find(w => w.week === +week);
const low = s => String(s).toLowerCase();
const g = W && W.games.find(x => [x.a, x.b].some(t => t.owner === who || low(t.team) === low(who)));
if (!g) throw new Error(`no ${who} game in week ${week}, ${season}`);
// Never call an undecided game: the final card waits until Sleeper marks the week final.
// Sleeper only flips the week to final midweek, so when it hasn't yet, ESPN must show every NFL game of the week over.
if (FINAL && !W.final) {
  let over = false;
  try { const ev = (await (await fetch(`https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard?dates=${season}&seasontype=2&week=${week}`)).json()).events || [];
    over = ev.length > 0 && ev.every(e => e.status?.type?.completed); } catch (e) { console.error('ESPN scoreboard unavailable:', e.message); }
  if (!over) { console.error(`week ${week} isn't final yet (games still to play): run --final after the last game`); process.exit(2); }
}

const COLORS = { '1046897735623884800': '#1C4BC2', '618149388669235200': '#0C5C55', '617444516428853248': '#1F6FB2', '1046878009501872128': '#BF5700', '1035241247805460480': '#23379B', '618275434819313664': '#B3121D', '618158914759929856': '#6E767D', '883771051753209856': '#D81B7A' }; // same as the scoreboards
const SPARE = ['#B3261E', '#6B3FC4', '#C2701C', '#1E7A3A', '#8A1C5C', '#2F6F8F', '#7A5A12', '#4B5563'];
const color = o => COLORS[o] || SPARE[Object.keys(D.owners).indexOf(o) % SPARE.length];
const logo = o => { const f = ART.logos?.[D.owners[o]?.name] || D.owners[o]?.logo; const p = f && path.join(ROOT, 'docs', f);
  return p && fs.existsSync(p) ? `data:image/${path.extname(p).slice(1).replace('jpg', 'jpeg')};base64,${fs.readFileSync(p).toString('base64')}` : ''; };
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const cityBoys = (() => { const f = path.join(ROOT, 'docs', 'art', XMAS ? 'league-logo-xmas.webp' : 'league-logo.webp'); return fs.existsSync(f) ? `data:image/webp;base64,${fs.readFileSync(f).toString('base64')}` : ''; })();
// --final: the closing card. The City Boys logo takes the VS spot and each team's
// final score sits under its name, the winner's lit up.
const won = t => t.pts > (t === g.a ? g.b : g.a).pts;
// Logos drawn in the team's own color (the Longhorns' burnt-orange steer) get a white outline so they don't sink into their background.
const FLAT = new Set(['1046878009501872128']);
const side = t => `<div class="side"><div class="art${FLAT.has(t.owner) ? ' flat' : ''}"><img src="${logo(t.owner)}"></div><div class="name">${esc(t.team)}</div>${FINAL ? `<div class="score${won(t) ? ' win' : ''}">${Number(t.pts).toFixed(2)}</div>` : ''}</div>`;

const html = `<!doctype html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Oswald:wght@600;700&display=block" rel="stylesheet">
<style>
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:1920px;height:1080px;overflow:hidden;background:#0C1424}
.bg{position:absolute;inset:0;display:flex}
.bg div{flex:1;position:relative;overflow:hidden}
.bg .a{background:radial-gradient(ellipse at 30% 45%,${color(g.a.owner)} 0%,${color(g.a.owner)}cc 35%,#0C1424 95%);clip-path:polygon(0 0,108% 0,92% 100%,0 100%);margin-right:-4%}
.bg .b{background:radial-gradient(ellipse at 70% 45%,${color(g.b.owner)} 0%,${color(g.b.owner)}cc 35%,#0C1424 95%);clip-path:polygon(8% 0,100% 0,100% 100%,-8% 100%);margin-left:-4%}
.bg::after{content:"";position:absolute;inset:0;background:repeating-conic-gradient(from 0deg at 50% 50%,rgba(255,255,255,.035) 0 3deg,transparent 3deg 9deg)}
.slash{position:absolute;left:50%;top:-5%;width:14px;height:110%;background:#fff;transform:translateX(-50%) rotate(8.5deg);box-shadow:0 0 40px rgba(255,255,255,.5)}
.row{position:absolute;inset:0;display:flex}
.side{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;padding-bottom:90px}
/* art centered beside the VS and scaled to fill its box: small logos (Klondike's is 377px) would otherwise sit tiny at the bottom */
.art{height:700px;display:flex;align-items:center;justify-content:center}
.art img{width:720px;height:620px;object-fit:contain;filter:drop-shadow(0 24px 40px rgba(0,0,0,.6))}
.art.flat img{filter:drop-shadow(4px 0 0 #fff) drop-shadow(-4px 0 0 #fff) drop-shadow(0 4px 0 #fff) drop-shadow(0 -4px 0 #fff) drop-shadow(0 24px 40px rgba(0,0,0,.6))}
.name{margin-top:34px;font:700 92px/1 'Oswald',sans-serif;text-transform:uppercase;color:#fff;letter-spacing:1px;text-shadow:0 6px 0 rgba(0,0,0,.35),0 0 30px rgba(0,0,0,.4);white-space:nowrap}
.cb{position:absolute;left:50%;top:28px;height:230px;transform:translateX(-50%);filter:drop-shadow(0 12px 24px rgba(0,0,0,.6))}
.wk{position:absolute;left:50%;top:620px;transform:translateX(-50%);padding:14px 30px;background:#0C1424;border:5px solid #fff;font:700 44px/1 'Oswald',sans-serif;letter-spacing:6px;color:#fff;white-space:nowrap;box-shadow:0 14px 34px rgba(0,0,0,.55)}
.fin .side{padding-bottom:46px} .fin .art{height:560px} .fin .art img{width:640px;height:500px} .fin .name{margin-top:24px;font-size:80px}
.score{margin-top:14px;font:700 120px/1 'Oswald',sans-serif;color:rgba(255,255,255,.55);text-shadow:0 6px 0 rgba(0,0,0,.35)}
.score.win{color:#fff;text-shadow:0 6px 0 rgba(0,0,0,.35),0 0 40px rgba(247,201,72,.8)}
.cb.mid{top:40%;height:330px;transform:translate(-50%,-50%)}
body:has(.fin) .wk{top:604px}
.vs{position:absolute;left:50%;top:44%;transform:translate(-50%,-50%);width:220px;height:220px;border-radius:50%;background:#0C1424;border:8px solid #fff;display:grid;place-items:center;
  font:700 110px/1 'Oswald',sans-serif;font-style:italic;color:#fff;box-shadow:0 20px 50px rgba(0,0,0,.6)}
${XMAS ? `
.snowfall{position:absolute;inset:0;pointer-events:none;z-index:2;background:
 radial-gradient(circle,rgba(255,255,255,.9) 2.2px,transparent 3px) 0 0/97px 89px,
 radial-gradient(circle,rgba(255,255,255,.6) 1.6px,transparent 2.2px) 31px 47px/71px 63px,
 radial-gradient(circle,rgba(255,255,255,.4) 1.2px,transparent 1.8px) 13px 21px/43px 41px}
.drift{position:absolute;left:0;right:0;bottom:0;height:70px;z-index:3}
.lights{position:absolute;left:0;top:0;width:1920px;height:60px;z-index:4}
.cb,.vs,.wk{z-index:5}.row{z-index:3}.fin .side{padding-bottom:84px}.side{padding-bottom:104px}` : ''}
</style></head><body>
<div class="bg"><div class="a"></div><div class="b"></div></div><div class="slash"></div>
<div class="row${FINAL ? ' fin' : ''}">${side(g.a)}${side(g.b)}</div>
${FINAL || NOVS ? '' : '<div class="vs">VS</div>'}
${XMAS ? (() => { let d = 'M0 70 L0 40'; for (let x = 0; x < 1920; x += 120) d += ` Q${x + 30} ${12 + (x / 120 % 3) * 8} ${x + 60} 34 Q${x + 90} ${20 + (x / 120 % 2) * 8} ${x + 120} 40`;
  const cols = ['#FF3B3B', '#FFD23F', '#3BD16F', '#3BA4FF', '#FF7AD9']; let w = 'M0 8', b = '';
  for (let i = 0, x = 0; x < 1920; x += 96, i++) { w += ` Q${x + 48} 34 ${x + 96} 8`; const c = cols[i % cols.length];
    b += `<g transform="translate(${x + 48} 21)"><rect x="-5" y="-4" width="10" height="8" fill="#2a2a2a"/><ellipse cx="0" cy="14" rx="9" ry="14" fill="${c}"/><ellipse cx="0" cy="14" rx="20" ry="22" fill="${c}" opacity=".25"/><ellipse cx="-3" cy="9" rx="2.5" ry="5" fill="#fff" opacity=".7"/></g>`; }
  return `<div class="snowfall"></div><svg class="drift" viewBox="0 0 1920 70" preserveAspectRatio="none"><path d="${d} L1920 70Z" fill="#F4F8FF"/></svg><svg class="lights" viewBox="0 0 1920 60"><path d="${w}" stroke="#1F3A24" stroke-width="3" fill="none"/>${b}</svg>`; })() : ''}
${cityBoys ? `<img class="cb${FINAL || NOVS ? ' mid' : ''}" src="${cityBoys}">` : ''}
<div class="wk">${FINAL ? 'FINAL · ' : ''}WEEK ${W.week}</div>
</body></html>`;

const out = outArg || path.join(ROOT, 'recaps', `${season}-w${week}-${FINAL ? 'final' : 'cover'}${XMAS ? '-xmas' : ''}.png`);
fs.mkdirSync(path.dirname(out), { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
await page.setContent(html, { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);
// a long team name shrinks until it fits its half
await page.evaluate(() => document.querySelectorAll('.name').forEach(n => { let s = 92; while (n.scrollWidth > 860 && s > 48) { s -= 2; n.style.fontSize = s + 'px'; } }));
await page.screenshot({ path: out });
await browser.close();
console.log(out);
