// Test the 2000s-cartoon reality-show portrait style on a few players.
// Writes PNGs to <outDir>; copy the ones you keep into docs/art/players/ (512px WebP).
// OPENAI_API_KEY=proxy-injected NODE_USE_ENV_PROXY=1 node tools/cartoon-portraits.mjs <outDir> tools/art-refs/cartoon-style.png "<Player Name>"...
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const [out, sheet, ...names] = process.argv.slice(2);
const ROOT = '/home/user/ARC-Fantasy-Sports';
const ctx = { window: {} }; vm.createContext(ctx);
for (const f of ['data.js', 'cards.js']) vm.runInContext(fs.readFileSync(path.join(ROOT, 'docs', f), 'utf8'), ctx);
const C = ctx.window.RECORDS.cards;
const COLORS = { BUF: 'royal blue, red and white', CIN: 'black, orange and white', DET: 'Honolulu blue, silver and white', DAL: 'navy, silver and white',
  SF: 'scarlet red and gold', PHI: 'midnight green, silver and white', MIA: 'aqua, orange and white', MIN: 'purple, gold and white', LAR: 'royal blue and gold', BAL: 'purple, black and gold', SEA: 'navy blue, action green and wolf gray', ARI: 'cardinal red, white and black', HOU: 'deep steel blue, battle red and white', KC: 'red, gold and white', PIT: 'black and gold', CAR: 'Panther blue, black and silver' };
const POS = { QB: 'quarterback', RB: 'running back', WR: 'wide receiver', TE: 'tight end' };

async function headshot(id) {
  const f = path.join(ROOT, '.cache', 'headshots', `${id}.jpg`);
  if (fs.existsSync(f)) return f;
  fs.mkdirSync(path.dirname(f), { recursive: true });
  const res = await fetch(`https://sleepercdn.com/content/nfl/players/${id}.jpg`);
  if (!res.ok) throw new Error('no headshot for ' + id);
  fs.writeFileSync(f, Buffer.from(await res.arrayBuffer()));
  return f;
}

const prompt = (p) => `You are given two images.
IMAGE 1 = STYLE REFERENCE ONLY. Frames of cartoon NFL players in a 2000s Cartoon Network / reality-show cartoon look. Copy its art style exactly: linework, shading, eye style, proportions, color treatment and attitude. Do NOT copy any face, identity, jersey, number, logo, text or watermark from Image 1.
IMAGE 2 = IDENTITY AND CURRENT APPEARANCE. This is the only source for who the player is: NFL ${POS[p.pos] || 'player'} ${p.name}. Preserve his facial structure, skin tone, hair (style, length, texture) and facial hair closely, so a fan would recognize him instantly.
STYLE (match Image 1): thick, clean, uniform black outlines; flat cel shading with one base tone plus one hard-edged shadow tone, no gradients, no texture, no painterly rendering; slightly exaggerated angular features: strong jaw, defined cheekbones, bold expressive eyebrows; simple eyes with white sclera, small dark pupils and heavy brow lines; hair drawn as big chunky shapes with a few inner line details; bright saturated colors; confident, slightly smug or sarcastic expression, like a reality-show contestant giving a confessional. Keep enough facial detail for recognition; stylize, don't genericize.
${process.env.COSTUME_REF ? 'IMAGE 3 = COSTUME REFERENCE. Copy the costume/mask in Image 3 exactly (shape, colors, trim, star, flaps and markings), redrawn in the Image 1 cartoon style. Use Image 3 only for the costume, never for the face.\n' : ''}${process.env.EXTRA ? 'COSTUME: ' + process.env.EXTRA + '\n' : ''}${p.pos === 'QB' ? 'He is a quarterback: bare hands, no gloves.\n' : ''}FORMAT: square image, head-and-shoulders bust, centered, facing mostly forward. Transparent background. Generic football jersey in ${COLORS[p.nfl] || 'his team colors'}. No text, numbers, logos, watermarks, captions or frames. One character only.`;

fs.mkdirSync(out, { recursive: true });
for (const name of names) {
  const p = Object.values(C).find(c => c.name === name);
  if (!p) { console.log('not found', name); continue; }
  const form = new FormData();
  form.append('model', process.env.OPENAI_EDIT_MODEL || 'gpt-image-2.6-sunburst'); form.append('prompt', prompt(p)); form.append('size', '1024x1024');
  form.append('quality', 'medium'); form.append('output_format', 'png'); form.append('background', 'transparent');
  for (const r of [sheet, await headshot(p.id), ...(process.env.COSTUME_REF ? [process.env.COSTUME_REF] : [])]) form.append('image[]', new Blob([fs.readFileSync(r)], { type: r.endsWith('.png') ? 'image/png' : 'image/jpeg' }), path.basename(r));
  const res = await fetch('https://api.openai.com/v1/images/edits', { method: 'POST', headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}` }, body: form });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.data?.[0]?.b64_json) { console.log(name, 'failed:', body.error?.message || res.status); continue; }
  const file = path.join(out, `${p.id}${process.env.EXTRA ? '-costume' : ''}-${name.replace(/[^A-Za-z]+/g, '-').toLowerCase()}.png`);
  fs.writeFileSync(file, Buffer.from(body.data[0].b64_json, 'base64'));
  console.log(name, '->', file);
}
