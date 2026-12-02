// 16-bit arcade pixel-art portraits for every rostered player (the owner's
// cousin's method). Two images go into every drawing:
//   Image 1: tools/art-refs/pixel-style.png, a shared sheet of pixel-art portraits (style only)
//   Image 2: the player's ESPN headshot (identity and current appearance), from the
//            ESPN id Sleeper keeps for him (Sleeper's own headshot if ESPN has none)
// plus, for George Kittle, tools/art-refs/kittle-mask.png (his gold-and-red lucha mask).
// Hair notes from tools/art-refs/hair.json go into the prompt. Transparent PNGs go to
// <outDir>/<sleeper id>.png; tools/place-pixel.py puts them on the site.
//
//   ... node tools/pixel-portraits.mjs --style                 make the style sheet (1 image)
//   ... node tools/pixel-portraits.mjs <outDir> <id> ...        draw these players
//   ... node tools/pixel-portraits.mjs <outDir> --all           every rostered player not yet in <outDir>
// with OPENAI_API_KEY=proxy-injected NODE_USE_ENV_PROXY=1. Never redraws a file already in <outDir>.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const REF = f => path.join(ROOT, 'tools', 'art-refs', f);
const KEY = process.env.OPENAI_API_KEY;
const args = process.argv.slice(2);

async function api(url, form) {
  for (let attempt = 1; attempt <= 5; attempt++) {
    const res = await fetch(url, { method: 'POST', headers: { Authorization: `Bearer ${KEY}`, ...(form instanceof FormData ? {} : { 'Content-Type': 'application/json' }) },
      body: form instanceof FormData ? form : JSON.stringify(form) }).catch(e => ({ ok: false, status: 0, json: async () => ({ error: { message: e.message } }) }));
    const body = await res.json().catch(() => ({}));
    if (res.ok && body.data?.[0]?.b64_json) return Buffer.from(body.data[0].b64_json, 'base64');
    const msg = body.error?.message || `HTTP ${res.status}`;
    if (/insufficient_quota|billing/i.test(`${body.error?.code} ${msg}`)) { console.log('OUT OF CREDIT: stopping'); process.exit(2); }
    if (!(res.status === 429 || res.status >= 500 || res.status === 0)) throw new Error(msg);
    await new Promise(r => setTimeout(r, (res.status === 429 ? 20000 : 4000) * attempt));
  }
  throw new Error('failed after retries');
}

// ---------- the style sheet ----------
if (args[0] === '--style') {
  if (fs.existsSync(REF('pixel-style.png'))) { console.log('tools/art-refs/pixel-style.png already exists; not redrawn'); process.exit(0); }
  const img = await api('https://api.openai.com/v1/images/generations', {
    model: process.env.OPENAI_EDIT_MODEL || 'gpt-image-2.6-sunburst', size: '1536x1024', quality: 'medium', output_format: 'png',
    prompt: 'A character-select sheet of six 16-bit arcade pixel-art portraits of fictional American football players (invented faces, not real people), ' +
      'arranged in a 3 by 2 grid on a plain dark navy background. Each is a square head-and-shoulders bust facing mostly forward, in the style of a ' +
      'classic 1990s arcade fighting game character select screen: chunky visible pixels, crisp 1-pixel dark outlines, a limited palette of about 24 colors, ' +
      'flat shading in 2-3 hard-edged tones per color, bold readable faces with confident, cocky expressions. Varied skin tones, hairstyles (short fade, ' +
      'long locs, curly, buzz cut, braids, bald) and facial hair. Each wears a plain generic football jersey in a different team color with no logos. ' +
      'No text, letters, numbers, names, UI, borders, frames or watermark anywhere.',
  });
  fs.writeFileSync(REF('pixel-style.png'), img);
  console.log('Saved tools/art-refs/pixel-style.png');
  process.exit(0);
}

// ---------- players ----------
const out = args.shift();
if (!out) { console.log('usage: pixel-portraits.mjs <outDir> <id ...> | --all'); process.exit(1); }
fs.mkdirSync(out, { recursive: true });
const ctx = { window: {} }; vm.createContext(ctx);
for (const f of ['data.js', 'cards.js']) vm.runInContext(fs.readFileSync(path.join(ROOT, 'docs', f), 'utf8'), ctx);
const D = ctx.window.RECORDS, C = D.cards || {};
const HAIR = (() => { try { return JSON.parse(fs.readFileSync(REF('hair.json'), 'utf8')); } catch { return {}; } })();
const players = await (await fetch('https://api.sleeper.app/v1/players/nfl')).json();
const rostered = [...new Set(Object.values(D.teams).flatMap(t => [...t.starters, ...t.bench, ...t.taxi]).filter(Boolean).map(p => p.id))]
  .filter(id => !['DEF', 'D/ST', 'K'].includes((C[id] || players[id] || {}).pos || players[id]?.position));
let ids = args.includes('--all') ? rostered : args.filter(a => /^\d+$/.test(a));
ids = ids.filter(id => !fs.existsSync(path.join(out, `${id}.png`)));

const COLORS = { ARI: 'cardinal red, white and black', ATL: 'red, black and silver', BAL: 'purple, black and gold', BUF: 'royal blue, red and white',
  CAR: 'black, Panthers blue and silver', CHI: 'navy blue and orange', CIN: 'black, orange and white', CLE: 'brown, orange and white',
  DAL: 'navy, silver and white', DEN: 'orange, navy and white', DET: 'Honolulu blue, silver and white', GB: 'dark green, gold and white',
  HOU: 'deep steel blue, battle red and white', IND: 'royal blue and white', JAX: 'teal, black and gold', KC: 'red, gold and white',
  LAC: 'powder blue, gold and white', LAR: 'royal blue and gold', LA: 'royal blue and gold', LV: 'black and silver', MIA: 'aqua, orange and white',
  MIN: 'purple, gold and white', NE: 'navy blue, red and silver', NO: 'black and old gold', NYG: 'royal blue, red and white',
  NYJ: 'green and white', PHI: 'midnight green, silver and white', PIT: 'black and gold', SEA: 'navy blue, action green and wolf gray',
  SF: 'scarlet red and gold', TB: 'red, pewter and black', TEN: 'navy, titans blue and red', WAS: 'burgundy and gold' };
const POS = { QB: 'quarterback', RB: 'running back', WR: 'wide receiver', TE: 'tight end' };

async function headshot(id) {
  const dir = path.join(ROOT, '.cache', 'espn-nfl'); fs.mkdirSync(dir, { recursive: true });
  const f = path.join(dir, `${id}.png`);
  if (fs.existsSync(f)) return f;
  const espn = players[id]?.espn_id;
  for (const url of [espn && `https://a.espncdn.com/i/headshots/nfl/players/full/${espn}.png`, `https://sleepercdn.com/content/nfl/players/${id}.jpg`].filter(Boolean)) {
    const r = await fetch(url).catch(() => null);
    if (r && r.ok) { fs.writeFileSync(f, Buffer.from(await r.arrayBuffer())); return f; }
  }
  return null;
}
function prompt(p, id, mask) {
  const team = p.team || C[id]?.nfl;
  return `You are given ${mask ? 'three' : 'two'} images.
IMAGE 1 = STYLE ONLY: a sheet of 16-bit arcade pixel-art portraits. Take only the drawing treatment from it: chunky visible pixels, crisp dark pixel outlines, a limited palette, flat 2-3 tone pixel shading, arcade character-select attitude. Do NOT copy any face, body, jersey, color scheme or layout from it.
IMAGE 2 = IDENTITY AND CURRENT APPEARANCE: the real ${POS[p.position] || 'football player'} ${p.full_name || C[id]?.name}. Take who he is only from this photo: preserve his facial structure, skin tone, hair (style, length and texture exactly as shown; never add locs, twists or braids he doesn't have) and facial hair, so a fan would recognize him instantly. Keep enough facial detail for recognition; stylize, don't genericize.${HAIR[id] ? ' HIS HAIR: ' + HAIR[id].replace(/^[^:]*:\s*/, '') + '.' : ''}
${mask ? 'IMAGE 3 = HIS MASK: he wears exactly this gold-and-red lucha libre mask (gold hood, red face panel, white trim, star on the forehead, long gold side flaps), redrawn in the pixel-art style. His grin, beard and mustache show through the open mouth.\n' : ''}${p.position === 'QB' ? 'He is a quarterback: bare hands, no gloves.\n' : ''}FORMAT (every portrait must match as a set): square image, head-and-shoulders bust, centered, facing mostly forward, confident expression. Transparent background. A generic football jersey in ${COLORS[team] || 'the colors of the uniform in Image 2'}. No text, numbers, logos, watermarks or frames. One character only.`;
}
async function drawOne(id) {
  const p = players[id] || {}, name = p.full_name || C[id]?.name || id;
  const ref = await headshot(id);
  if (!ref) { console.log(`${name}: no headshot, skipped`); return; }
  const mask = id === '4217' && fs.existsSync(REF('kittle-mask.png'));
  const form = new FormData();
  form.append('model', process.env.OPENAI_EDIT_MODEL || 'gpt-image-2.6-sunburst'); form.append('prompt', prompt(p, id, mask)); form.append('size', '1024x1024');
  form.append('quality', 'medium'); form.append('output_format', 'png'); form.append('background', 'transparent');
  for (const f of [REF('pixel-style.png'), ref, ...(mask ? [REF('kittle-mask.png')] : [])])
    form.append('image[]', new Blob([fs.readFileSync(f)], { type: f.endsWith('.jpg') ? 'image/jpeg' : 'image/png' }), path.basename(f));
  try {
    fs.writeFileSync(path.join(out, `${id}.png`), await api('https://api.openai.com/v1/images/edits', form));
    console.log(`${name} (${p.position || '?'}, ${p.team || 'FA'}) done`);
  } catch (e) { console.log(`${name}: failed: ${e.message}`); }
}
if (!fs.existsSync(REF('pixel-style.png'))) { console.log('Make the style sheet first: --style'); process.exit(1); }
console.log(`Drawing ${ids.length}`);
let i = 0;
await Promise.all(Array.from({ length: 3 }, async () => { while (i < ids.length) await drawOne(ids[i++]); }));
console.log('All done.');
