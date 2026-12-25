// Cartoon portraits for many NFL players at once (3 at a time), from each
// player's Sleeper headshot plus tools/art-refs/cartoon-style.png. Skips anyone
// who already has a cartoon master (tools/art-src/cartoon/<id>.webp) or a drawn
// PNG in <outDir>. Then run tools/place-players.py <outDir> to put them on the site.
//   OPENAI_API_KEY=proxy-injected NODE_USE_ENV_PROXY=1 node tools/cartoon-batch.mjs <outDir> <sleeper id> ...
//   ... --top N   instead of ids: the N highest scorers this season still without one
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const args = process.argv.slice(2);
const out = args.shift();
const ctx = { window: {} }; vm.createContext(ctx);
for (const f of ['data.js', 'cards.js']) vm.runInContext(fs.readFileSync(path.join(ROOT, 'docs', f), 'utf8'), ctx);
const D = ctx.window.RECORDS, C = D.cards || {};
const FORCE = args.includes('--redo');   // redraw ids that already have one (only when the owner asked)
const has = id => !FORCE && ( fs.existsSync(path.join(ROOT, 'tools', 'art-src', 'cartoon', `${id}.webp`)) || fs.existsSync(path.join(out, `${id}.png`)));

let ids = args.filter(a => /^\d+$/.test(a));
const topAt = args.indexOf('--top');
if (topAt >= 0) {
  const n = +args[topAt + 1];
  const rostered = new Set(Object.values(D.teams).flatMap(t => [...t.starters, ...t.bench, ...t.taxi]).filter(Boolean).map(p => p.id));
  ids = [...rostered].filter(id => C[id] && !['DEF', 'D/ST', 'K'].includes(C[id].pos) && !has(id))
    .map(id => ({ id, pts: (C[id].seasons.find(s => s.season === D.league.season) || {}).pts || 0 }))
    .sort((a, b) => b.pts - a.pts).slice(0, n).map(x => x.id);
}
ids = ids.filter(id => !has(id));

const COLORS = { ARI: 'cardinal red, white and black', ATL: 'red, black and silver', BAL: 'purple, black and gold', BUF: 'royal blue, red and white',
  CAR: 'black, Panthers blue and silver', CHI: 'navy blue and orange', CIN: 'black, orange and white', CLE: 'brown, orange and white',
  DAL: 'navy, silver and white', DEN: 'orange, navy and white', DET: 'Honolulu blue, silver and white', GB: 'dark green, gold and white',
  HOU: 'deep steel blue, battle red and white', IND: 'royal blue and white', JAX: 'teal, black and gold', KC: 'red, gold and white',
  LAC: 'powder blue, gold and white', LAR: 'royal blue and gold', LA: 'royal blue and gold', LV: 'black and silver', MIA: 'aqua, orange and white',
  MIN: 'purple, gold and white', NE: 'navy blue, red and silver', NO: 'black and old gold', NYG: 'royal blue, red and white',
  NYJ: 'green and white', PHI: 'midnight green, silver and white', PIT: 'black and gold', SEA: 'navy blue, action green and wolf gray',
  SF: 'scarlet red and gold', TB: 'red, pewter and black', TEN: 'navy, titans blue and red', WAS: 'burgundy and gold' };
// Style sheet: the league's own finished portraits, so new ones match the rest (gpt-image-2.6
// drew the old cartoon-style.png sheet flatter and wider than the set).
const STYLE = path.join(ROOT, 'tools', 'art-refs', fs.existsSync(path.join(ROOT, 'tools', 'art-refs', 'player-style.png')) ? 'player-style.png' : 'cartoon-style.png');
const HAIR = (() => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, 'tools', 'art-refs', 'hair.json'), 'utf8')); } catch { return {}; } })();
const POS = { QB: 'quarterback', RB: 'running back', WR: 'wide receiver', TE: 'tight end' };

const prompt = p => `You are given two images.
IMAGE 1 = STYLE REFERENCE ONLY. Frames of cartoon NFL players in a 2000s Cartoon Network / reality-show cartoon look. Copy its art style exactly: linework, shading, eye style, proportions, color treatment and attitude. Do NOT copy any face, identity, jersey, number, logo or watermark from Image 1.
IMAGE 2 = IDENTITY AND CURRENT APPEARANCE. This is the only source for who the player is: NFL ${POS[p.pos] || 'player'} ${p.name}. Preserve his facial structure, skin tone, hair (style, length, texture: locs, fade, braids, etc.) and facial hair closely, so a fan would recognize him instantly. Draw only the hair you can see in Image 2: never add locs, twists or braids he doesn't have.${HAIR[p.id] ? ' HIS HAIR: ' + HAIR[p.id].replace(/^[^:]*:\s*/, '') + '.' : ''}
STYLE (match Image 1): thick, clean, uniform black outlines; flat cel shading with one base tone plus one hard-edged shadow tone, no gradients, no texture, no painterly rendering; slightly exaggerated angular features: strong jaw, defined cheekbones, bold expressive eyebrows; simple eyes with white sclera, small dark pupils and heavy brow lines; hair drawn as big chunky shapes with a few inner line details; bright saturated colors; confident, slightly smug or sarcastic expression, like a reality-show contestant giving a confessional. Keep enough facial detail for recognition; stylize, don't genericize.
${p.pos === 'QB' ? 'He is a quarterback: bare hands, no gloves.\n' : ''}FORMAT: square image, head-and-shoulders bust, centered, facing mostly forward. Transparent background. Generic football jersey in ${COLORS[p.nfl] || 'his team colors'}. No text, numbers, logos, watermarks, captions or frames. One character only.`;

// The likeness photo: his ESPN headshot (via the ESPN id Sleeper keeps), else Sleeper's.
const SLEEPER = await (await fetch('https://api.sleeper.app/v1/players/nfl')).json();
// A free agent the owner is about to pick up has no card yet: take his name, position and team from Sleeper.
for (const id of ids) if (!C[id] && SLEEPER[id]) C[id] = { id, name: SLEEPER[id].full_name, pos: SLEEPER[id].position, nfl: SLEEPER[id].team };
// Free agents have no NFL team on Sleeper: draw them in the team they played for in the league.
const LAST_TEAM = {
  '3321': 'MIA',  // Tyreek Hill: Miami Dolphins in 2024 and 2025
  '5848': 'KC',   // Marquise Brown: Chiefs, Brady Bunch's 2025 title
  '1426': 'KC',   // DeAndre Hopkins: Chiefs, Starvin Marvin's 2024 title
  '4098': 'KC',   // Kareem Hunt: Chiefs, Starvin Marvin's 2024 title
  '5096': 'ATL',  // Ray-Ray McCloud: Falcons, Starvin Marvin's 2024 title
};
for (const id of ids) if (C[id] && !C[id].nfl && LAST_TEAM[id]) C[id] = { ...C[id], nfl: LAST_TEAM[id] };
async function headshot(id) {
  const dir = path.join(ROOT, '.cache', 'espn-nfl'); fs.mkdirSync(dir, { recursive: true });
  const f = path.join(dir, `${id}.png`);
  if (fs.existsSync(f)) return f;
  const espn = SLEEPER[id]?.espn_id;
  for (const url of [espn && `https://a.espncdn.com/i/headshots/nfl/players/full/${espn}.png`, `https://sleepercdn.com/content/nfl/players/${id}.jpg`].filter(Boolean)) {
    const r = await fetch(url).catch(() => null);
    if (r && r.ok) { fs.writeFileSync(f, Buffer.from(await r.arrayBuffer())); return f; }
  }
  return null;
}
async function drawOne(id) {
  const p = C[id]; const ref = await headshot(id);
  if (!ref) { console.log(`${p.name}: no Sleeper headshot, skipped`); return; }
  for (let attempt = 1; attempt <= 4; attempt++) {
    const form = new FormData();
    form.append('model', process.env.OPENAI_EDIT_MODEL || 'gpt-image-2.6-sunburst'); form.append('prompt', prompt(p)); form.append('size', '1024x1024');
    form.append('quality', 'medium'); form.append('output_format', 'png'); form.append('background', 'transparent');
    form.append('image[]', new Blob([fs.readFileSync(STYLE)], { type: 'image/png' }), 'style.png');
    form.append('image[]', new Blob([fs.readFileSync(ref)], { type: ref.endsWith('.jpg') ? 'image/jpeg' : 'image/png' }), path.basename(ref));
    const res = await fetch('https://api.openai.com/v1/images/edits', { method: 'POST', headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}` }, body: form }).catch(e => ({ ok: false, status: 0, json: async () => ({ error: { message: e.message } }) }));
    const body = await res.json().catch(() => ({}));
    if (res.ok && body.data?.[0]?.b64_json) { fs.writeFileSync(path.join(out, `${id}.png`), Buffer.from(body.data[0].b64_json, 'base64')); console.log(`${p.name} (${p.pos}, ${p.nfl}) done`); return; }
    const msg = body.error?.message || res.status;
    if (/insufficient_quota|billing/i.test(`${body.error?.code} ${msg}`)) { console.log('OUT OF CREDIT: stopping'); process.exit(2); }
    if (!(res.status === 429 || res.status >= 500 || res.status === 0)) { console.log(`${p.name}: failed: ${msg}`); return; }
    await new Promise(r => setTimeout(r, (res.status === 429 ? 20000 : 4000) * attempt));
  }
  console.log(`${p.name}: failed after retries`);
}

fs.mkdirSync(out, { recursive: true });
console.log(`Drawing ${ids.length}: ${ids.map(id => C[id]?.name).join(', ')}`);
let i = 0;
await Promise.all(Array.from({ length: 3 }, async () => { while (i < ids.length) await drawOne(ids[i++]); }));
console.log('All done.');
