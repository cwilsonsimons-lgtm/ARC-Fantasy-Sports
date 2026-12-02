// Royal Rumble wrestlers in the cartoon portrait style, for the Lottery page.
// Each wrestler's official WWE.com profile photo (.cache/wwe/<slug>.png) is the
// likeness reference; tools/art-refs/cartoon-style.png is the style reference.
// Writes transparent PNGs to <outDir>; tools/ring-bg.py adds the ring background.
//   OPENAI_API_KEY=proxy-injected NODE_USE_ENV_PROXY=1 node tools/cartoon-wrestlers.mjs <outDir> "Oba Femi" ...
// Get a photo first: the profile image on https://www.wwe.com/superstars/<slug>
// (talent_champion_lg size), saved as .cache/wwe/<slug>.png.
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const [out, ...names] = process.argv.slice(2);
const slug = n => n.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const sheet = path.join(ROOT, 'tools', 'art-refs', 'cartoon-style.png');

const prompt = name => `You are given two images.
IMAGE 1 = STYLE REFERENCE ONLY. Frames of cartoon athletes in a 2000s Cartoon Network / reality-show cartoon look. Copy its art style exactly: linework, shading, eye style, proportions, color treatment and attitude. Do NOT copy any face, identity, clothing, number, logo, text or watermark from Image 1.
IMAGE 2 = IDENTITY AND APPEARANCE. This is the only source for who he is: WWE wrestler ${name}. Preserve his facial structure, skin tone, hair (style, length, texture), facial hair, build, tattoos and ring gear (straps, arm bands, tape, singlet) closely, so a wrestling fan would recognize him instantly. Ignore Image 2's background and any logos or text on his gear.
STYLE (match Image 1): thick, clean, uniform black outlines; flat cel shading with one base tone plus one hard-edged shadow tone, no gradients, no texture, no painterly rendering; slightly exaggerated angular features: strong jaw, defined cheekbones, bold expressive eyebrows; simple eyes with white sclera, small dark pupils and heavy brow lines; hair drawn as big chunky shapes with a few inner line details; bright saturated colors; confident, intimidating, slightly smug expression, like a wrestler staring down the camera before a match. Keep enough facial detail for recognition; stylize, don't genericize.
FORMAT: square image, head-and-shoulders bust (chest and shoulders included), centered, facing mostly forward. Transparent background. No text, numbers, logos, watermarks, captions, belts with lettering, or frames. One character only.`;

fs.mkdirSync(out, { recursive: true });
for (const name of names) {
  const ref = path.join(ROOT, '.cache', 'wwe', `${slug(name)}.png`);
  if (!fs.existsSync(ref)) { console.log(`${name}: no photo at .cache/wwe/${slug(name)}.png, skipped`); continue; }
  const form = new FormData();
  form.append('model', process.env.OPENAI_EDIT_MODEL || 'gpt-image-2.6-sunburst'); form.append('prompt', prompt(name)); form.append('size', '1024x1024');
  form.append('quality', 'medium'); form.append('output_format', 'png'); form.append('background', 'transparent');
  form.append('image[]', new Blob([fs.readFileSync(sheet)], { type: 'image/png' }), 'style.png');
  form.append('image[]', new Blob([fs.readFileSync(ref)], { type: 'image/png' }), 'identity.png');
  const res = await fetch('https://api.openai.com/v1/images/edits', { method: 'POST', headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}` }, body: form });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.data?.[0]?.b64_json) {
    console.log(name, 'failed:', body.error?.message || res.status);
    if (/insufficient_quota|billing/i.test(`${body.error?.code} ${body.error?.message}`)) break;
    continue;
  }
  const file = path.join(out, `${slug(name)}.png`);
  if (fs.existsSync(file)) { console.log(`${name}: ${file} exists, not overwritten`); continue; }
  fs.writeFileSync(file, Buffer.from(body.data[0].b64_json, 'base64'));
  console.log(name, 'done');
}
