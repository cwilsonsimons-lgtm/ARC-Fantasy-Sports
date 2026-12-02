// Redraw the Smith Bowl poster and the "Meet the 1.01" art in the cartoon style.
// References: the cartoon style sheet, the current art (for the layout), and the
// prospects' cartoon portraits (tools/art-src/cartoon/prospects/) for their faces.
//   OPENAI_API_KEY=proxy-injected NODE_USE_ENV_PROXY=1 node tools/cartoon-bowl.mjs <outDir> [poster|meet]
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const [out, which] = process.argv.slice(2);
const ctx = { window: {} }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'docs', 'prospects.js'), 'utf8'), ctx);
const P = Object.fromEntries(ctx.window.PROSPECTS.board.map(p => [p.id, p]));
const face = id => path.join(ROOT, 'tools', 'art-src', 'cartoon', 'prospects', `${id}.webp`);
const STYLE = path.join(ROOT, 'tools', 'art-refs', 'cartoon-style.png');
const STYLE_TXT = 'Copy the art style of Image 1 exactly: thick clean black outlines, flat cel shading (one base tone plus one hard shadow tone, no gradients or painterly texture), slightly exaggerated angular features, simple eyes with white sclera and small pupils, chunky hair shapes, bright saturated colors, confident smug reality-show attitude. Do NOT copy any face, jersey, number, logo, text or watermark from Image 1.';

const jobs = {
  poster: {
    size: '1024x1536', file: 'smith-bowl-poster.png',
    lineup: ['kewan-lacy', 'julian-sayin', 'jadan-baugh', 'drew-mestemaker', 'jeremiah-smith', 'arch-manning', 'charlie-becker', 'dante-moore', 'cam-coleman', 'nick-marsh'],
    layout: path.join(ROOT, 'docs', 'art', 'smith-bowl-poster.webp'),
    prompt(faces) {
      return `IMAGE 1 = STYLE REFERENCE ONLY. ${STYLE_TXT}
IMAGE 2 = LAYOUT REFERENCE. Keep its composition: a tall movie-poster lineup of college football prospects standing on the field of a packed night stadium with fireworks, confetti and stadium lights, the bottom third fading to near-black empty space (keep that dark area empty for text). Redraw it fully in the Image 1 cartoon style.
${faces}
Jeremiah Smith stands front and center, biggest, arms crossed, in an Ohio State-style scarlet and gray uniform. The others stand in a V behind and beside him, left to right in this order: ${this.lineup.filter(i => i !== 'jeremiah-smith').map(i => P[i].name).join(', ')} (Smith in the middle). Each wears a generic uniform in his school colors (${this.lineup.map(i => `${P[i].name}: ${P[i].colors}`).join('; ')}). Quarterbacks may hold a football, bare-handed. Full bodies, cleats on the grass.
No text, numbers, logos, watermarks or captions anywhere. Each player must look like his portrait image.`;
    },
  },
  meet: {
    size: '1536x1024', file: 'smith-bowl.png',
    lineup: ['jeremiah-smith'],
    layout: path.join(ROOT, 'docs', 'art', 'smith-bowl.webp'),
    prompt(faces) {
      return `IMAGE 1 = STYLE REFERENCE ONLY. ${STYLE_TXT}
IMAGE 2 = LAYOUT REFERENCE. Keep its composition: Jeremiah Smith celebrating in a packed night stadium full of scarlet-clad fans, one finger pointed to the sky, holding a huge golden trophy bowl overflowing with gold lottery balls, gold balls and confetti flying, fireworks and stadium lights. Redraw it fully in the Image 1 cartoon style.
${faces}
He wears an Ohio State-style scarlet and gray uniform with no logos or numbers, and a big confident grin. Wide landscape framing, waist up. No text, numbers, logos, watermarks or captions anywhere.`;
    },
  },
};

fs.mkdirSync(out, { recursive: true });
for (const [name, j] of Object.entries(jobs)) {
  if (which && which !== name) continue;
  const faces = j.lineup.map((id, i) => `IMAGE ${i + 3} = ${P[id].name.toUpperCase()}'S FACE AND HAIR (his cartoon portrait). Draw him with exactly this face, skin tone, hair and facial hair.`).join('\n');
  const form = new FormData();
  form.append('model', process.env.OPENAI_EDIT_MODEL || 'gpt-image-2.6-sunburst'); form.append('prompt', j.prompt(faces)); form.append('size', j.size);
  form.append('quality', 'medium'); form.append('output_format', 'png');
  const add = (f, t) => form.append('image[]', new Blob([fs.readFileSync(f)], { type: t }), path.basename(f));
  add(STYLE, 'image/png'); add(j.layout, 'image/webp');
  for (const id of j.lineup) add(face(id), 'image/webp');
  const res = await fetch('https://api.openai.com/v1/images/edits', { method: 'POST', headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}` }, body: form });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.data?.[0]?.b64_json) { console.log(name, 'failed:', body.error?.message || res.status); continue; }
  fs.writeFileSync(path.join(out, j.file), Buffer.from(body.data[0].b64_json, 'base64'));
  console.log(name, 'done');
}
