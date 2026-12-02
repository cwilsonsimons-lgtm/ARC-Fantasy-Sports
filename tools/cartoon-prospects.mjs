// Smith Bowl prospects in the cartoon portrait style. Each player's ESPN headshot
// (.cache/espn/<id>.png, from tools/espn-headshots.mjs) is the likeness reference,
// with the cartoon style sheet as the style reference.
// Writes transparent PNGs to <outDir>; tools/stadium-bg.py adds the background.
//   OPENAI_API_KEY=proxy-injected NODE_USE_ENV_PROXY=1 node tools/cartoon-prospects.mjs <outDir> [id ...]
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const [out, ...only] = process.argv.slice(2);
const ctx = { window: {} }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'docs', 'prospects.js'), 'utf8'), ctx);
const board = ctx.window.PROSPECTS.board.filter(p => !only.length || only.includes(p.id));
// The rookies' own portraits are the style sheet, so new ones match the board.
const sheet = path.join(ROOT, 'tools', 'art-refs', fs.existsSync(path.join(ROOT, 'tools', 'art-refs', 'prospect-style.png')) ? 'prospect-style.png' : 'cartoon-style.png');
const POS = { QB: 'quarterback', RB: 'running back', WR: 'wide receiver', TE: 'tight end' };

const prompt = p => `You are given two images.
IMAGE 1 = STYLE REFERENCE ONLY. Frames of cartoon football players in a 2000s Cartoon Network / reality-show cartoon look. Copy its art style exactly: linework, shading, eye style, proportions, color treatment and attitude. Do NOT copy any face, identity, jersey, number, logo, text or watermark from Image 1.
IMAGE 2 = IDENTITY AND APPEARANCE. This is the only source for who the player is: college football ${POS[p.pos] || 'player'} ${p.name} of ${p.school}${p.look ? ', ' + p.look : ''}. Preserve his facial structure, skin tone, hair (style, length, texture) and facial hair closely, so a fan would recognize him instantly. Ignore Image 2's background and clothing.
STYLE (match Image 1): thick, clean, uniform black outlines; flat cel shading with one base tone plus one hard-edged shadow tone, no gradients, no texture, no painterly rendering; slightly exaggerated angular features: strong jaw, defined cheekbones, bold expressive eyebrows; simple eyes with white sclera, small dark pupils and heavy brow lines; hair drawn as big chunky shapes with a few inner line details; bright saturated colors; confident, slightly smug or sarcastic expression, like a reality-show contestant giving a confessional. Keep enough facial detail for recognition; stylize, don't genericize.
FORMAT: square image, head-and-shoulders bust, centered, facing mostly forward. Transparent background. Generic college football jersey in ${p.colors}. No text, numbers, logos, watermarks, captions or frames. One character only.`;

fs.mkdirSync(out, { recursive: true });
for (const p of board) {
  const src = path.join(ROOT, '.cache', 'espn', `${p.id}.png`);
  if (!fs.existsSync(src)) { console.log(p.name, 'skipped: no ESPN headshot (run tools/espn-headshots.mjs)'); continue; }
  const form = new FormData();
  form.append('model', process.env.OPENAI_EDIT_MODEL || 'gpt-image-2.6-sunburst'); form.append('prompt', prompt(p)); form.append('size', '1024x1024');
  form.append('quality', 'medium'); form.append('output_format', 'png'); form.append('background', 'transparent');
  form.append('image[]', new Blob([fs.readFileSync(sheet)], { type: 'image/png' }), 'style.png');
  form.append('image[]', new Blob([fs.readFileSync(src)], { type: 'image/png' }), 'identity.png');
  const res = await fetch('https://api.openai.com/v1/images/edits', { method: 'POST', headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}` }, body: form });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.data?.[0]?.b64_json) {
    console.log(p.name, 'failed:', body.error?.message || res.status);
    if (/insufficient_quota|billing/i.test(`${body.error?.code} ${body.error?.message}`)) break; // out of credit: stop
    continue;
  }
  fs.writeFileSync(path.join(out, `${p.id}.png`), Buffer.from(body.data[0].b64_json, 'base64'));
  console.log(p.name, 'done');
}
