// Matchup fighters in the cartoon style, framed like the old ones (head to just
// below the hips). Not in use: the owner kept the old fighters (Burrow test, 2026-11-30). For each player: the cartoon
// style sheet (style), his cartoon portrait master (tools/art-src/cartoon/<id>.webp:
// face, hair, uniform look, Kittle's mask...) and his old full-body fighter
// (docs/art/cutouts/<id>.webp: the pose and build). Transparent PNG, portrait
// shape, to <outDir>/<id>.png. Then put it at docs/art/cutouts/<id>.webp (keep the
// old one in docs/art/cutouts-classic/).
//   OPENAI_API_KEY=proxy-injected NODE_USE_ENV_PROXY=1 node tools/cartoon-fighters.mjs <outDir> <sleeper id> ...
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const [out, ...ids] = process.argv.slice(2);
const ctx = { window: {} }; vm.createContext(ctx);
for (const f of ['data.js', 'cards.js']) vm.runInContext(fs.readFileSync(path.join(ROOT, 'docs', f), 'utf8'), ctx);
const C = ctx.window.RECORDS.cards || {};
const POS = { QB: 'quarterback', RB: 'running back', WR: 'wide receiver', TE: 'tight end' };

const prompt = p => `You are given three images.
IMAGE 1 = STYLE REFERENCE ONLY. Copy its art style exactly: thick, clean, uniform black outlines; flat cel shading with one base tone plus one hard-edged shadow tone, no gradients or painterly texture; slightly exaggerated angular features; simple eyes with white sclera and small pupils; chunky hair shapes; bright saturated colors; confident, smug reality-show attitude. Do NOT copy any face, jersey, number, logo, text or watermark from it.
IMAGE 2 = WHO HE IS: NFL ${POS[p.pos] || 'player'} ${p.name}, already drawn in this exact cartoon style. Keep this face, skin tone, hair, facial hair, headwear and uniform colors exactly, so he looks like the same character.
IMAGE 3 = POSE AND BODY: his old full-body fighter art. Keep this pose, build, stance and framing (head to just below the hips, cut off there), but redraw it entirely in the Image 1 / Image 2 cartoon style: flat colors and thick outlines, not painted or realistic.
${p.pos === 'QB' ? 'He is a quarterback: bare hands, no gloves.\n' : ''}FORMAT: one character only, from the top of his head to just below the hips (cut off there, like Image 3), in a fighting-game stance, facing three-quarters toward the viewer. Transparent background, nothing else in the image. Generic football uniform with no logos, no numbers, no text, no watermark.`;

fs.mkdirSync(out, { recursive: true });
for (const id of ids) {
  const p = C[id]; if (!p) { console.log(id, 'no player card, skipped'); continue; }
  const face = path.join(ROOT, 'tools', 'art-src', 'cartoon', `${id}.webp`);
  const pose = path.join(ROOT, 'docs', 'art', 'cutouts-classic', `${id}.webp`);
  const pose2 = path.join(ROOT, 'docs', 'art', 'cutouts', `${id}.webp`);
  const poseRef = fs.existsSync(pose) ? pose : pose2;
  if (!fs.existsSync(face) || !fs.existsSync(poseRef)) { console.log(p.name, 'needs a cartoon portrait and an old fighter, skipped'); continue; }
  const file = path.join(out, `${id}.png`);
  if (fs.existsSync(file)) { console.log(p.name, `${file} exists, not redrawn`); continue; }
  const form = new FormData();
  form.append('model', process.env.OPENAI_EDIT_MODEL || 'gpt-image-2.6-sunburst'); form.append('prompt', prompt(p)); form.append('size', '1024x1536');
  form.append('quality', 'medium'); form.append('output_format', 'png'); form.append('background', 'transparent');
  for (const [f, t] of [[path.join(ROOT, 'tools', 'art-refs', 'cartoon-style.png'), 'image/png'], [face, 'image/webp'], [poseRef, 'image/webp']])
    form.append('image[]', new Blob([fs.readFileSync(f)], { type: t }), path.basename(f));
  const res = await fetch('https://api.openai.com/v1/images/edits', { method: 'POST', headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}` }, body: form });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.data?.[0]?.b64_json) {
    console.log(p.name, 'failed:', body.error?.message || res.status);
    if (/insufficient_quota|billing/i.test(`${body.error?.code} ${body.error?.message}`)) break;
    continue;
  }
  fs.writeFileSync(file, Buffer.from(body.data[0].b64_json, 'base64'));
  console.log(p.name, 'done');
}
