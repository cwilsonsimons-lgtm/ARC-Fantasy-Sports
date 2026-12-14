// Game-day headline: check it, draw its art, put it on the home page.
//
//   node tools/gameday/headline.mjs check   <headline.json>
//   node tools/gameday/headline.mjs draw    <headline.json> <out.png>   (1 image)
//   node tools/gameday/headline.mjs publish <headline.json> [art.png]
//
// headline.json: { "key": "2026-w12-sun", "season": 2026, "week": 12,
//   "when": "Sunday night", "title": "...", "blurb": "...",
//   "scene": "who does what to whom, played for laughs", "players": ["<sleeper id>", ...up to 10],
//   "link": "lottery.html#rumble" (optional: the headline's art and title open that page) }
//
// check: title 2-5 words and at most 28 characters; blurb at most 200; no emoji;
// no NFL team abbreviations. draw: the cartoon style sheet plus each player's
// cartoon portrait (or Sleeper headshot) as references, a wide 1536x1024 scene.
// publish: the art (if any, never overwriting an existing file) goes to
// docs/art/headlines/<key>.webp and the headline goes to the top of art-auto.js.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
const [cmd, jsonFile, imgFile] = process.argv.slice(2);
const h = JSON.parse(fs.readFileSync(jsonFile, 'utf8'));
const NFL = 'ARI ATL BAL BUF CAR CHI CIN CLE DAL DEN DET GB HOU IND JAX KC LAC LAR LV MIA MIN NE NO NYG NYJ PHI PIT SEA SF TB TEN WAS'.split(' ');

function check() {
  const errs = [];
  for (const k of ['key', 'season', 'week', 'title', 'blurb']) if (!h[k]) errs.push(`missing ${k}`);
  const words = String(h.title || '').trim().split(/\s+/).length;
  if (h.title && (h.title.length > 28 || words < 2 || words > 5)) errs.push(`title must be 2-5 words and at most 28 characters (has ${words} words, ${h.title.length} characters)`);
  // 200 by default; the owner allows up to 300 on a big day (BLURB_MAX=300).
  const maxBlurb = Math.min(300, Number(process.env.BLURB_MAX) || 200);
  if (h.blurb && h.blurb.length > maxBlurb) errs.push(`blurb must be at most ${maxBlurb} characters (has ${h.blurb.length})`);
  const text = `${h.title} ${h.blurb}`;
  if (/\p{Extended_Pictographic}/u.test(text)) errs.push('no emoji');
  const ab = NFL.filter(a => new RegExp(`\\b${a}\\b`).test(text)); if (ab.length) errs.push(`no team abbreviations (${ab.join(', ')})`);
  if ((h.players || []).length > 10) errs.push('at most 10 players in the art');
  if (h.link) { const pg = String(h.link).split('#')[0];
    if (!/^[a-z0-9-]+\.html(#[\w-]+)?$/.test(h.link) || !fs.existsSync(path.join(ROOT, 'docs', pg))) errs.push(`link must be a site page like lottery.html#rumble (got ${h.link})`); }
  if (errs.length) { console.error('Headline rejected:\n- ' + errs.join('\n- ')); process.exit(1); }
  console.log(`OK: "${h.title}" (${h.title.length} chars) · blurb ${h.blurb.length} chars`);
}

// Each player's current NFL team, as uniform colors (never written in the art).
const TEAMS = { ARI: 'Arizona Cardinals red, white and black', ATL: 'Atlanta Falcons red, black and silver', BAL: 'Baltimore Ravens purple, black and gold',
  BUF: 'Buffalo Bills royal blue, red and white', CAR: 'Carolina Panthers black, Panthers blue and silver', CHI: 'Chicago Bears navy and orange',
  CIN: 'Cincinnati Bengals black, orange and white', CLE: 'Cleveland Browns brown, orange and white', DAL: 'Dallas Cowboys navy, silver and white',
  DEN: 'Denver Broncos orange, navy and white', DET: 'Detroit Lions Honolulu blue, silver and white', GB: 'Green Bay Packers dark green and gold',
  HOU: 'Houston Texans deep steel blue, battle red and white', IND: 'Indianapolis Colts royal blue and white', JAX: 'Jacksonville Jaguars teal, black and gold',
  KC: 'Kansas City Chiefs red, gold and white', LAC: 'Los Angeles Chargers powder blue, gold and white', LAR: 'Los Angeles Rams royal blue and gold', LA: 'Los Angeles Rams royal blue and gold',
  LV: 'Las Vegas Raiders black and silver', MIA: 'Miami Dolphins aqua, orange and white', MIN: 'Minnesota Vikings purple, gold and white',
  NE: 'New England Patriots navy, red and silver', NO: 'New Orleans Saints black and old gold', NYG: 'New York Giants royal blue, red and white',
  NYJ: 'New York Jets green and white', PHI: 'Philadelphia Eagles midnight green, silver and white', PIT: 'Pittsburgh Steelers black and gold',
  SEA: 'Seattle Seahawks navy, action green and wolf gray', SF: 'San Francisco 49ers scarlet red and gold', TB: 'Tampa Bay Buccaneers red, pewter and black',
  TEN: 'Tennessee Titans navy, titans blue and red', WAS: 'Washington Commanders burgundy and gold' };
async function draw() {
  if (!imgFile) throw new Error('usage: draw <headline.json> <out.png>');
  if (!h.scene) throw new Error('no scene to draw');
  const ctx = { window: {} }; vm.createContext(ctx);
  for (const f of ['data.js', 'cards.js']) vm.runInContext(fs.readFileSync(path.join(ROOT, 'docs', f), 'utf8'), ctx);
  const C = ctx.window.RECORDS.cards || {};
  const refs = [path.join(ROOT, 'tools', 'art-refs', 'cartoon-style.png')];
  const cast = [];
  for (const id of (h.players || []).slice(0, 10)) {
    let ref = path.join(ROOT, 'tools', 'art-src', 'cartoon', `${id}.webp`);
    if (!fs.existsSync(ref)) {
      ref = path.join(ROOT, '.cache', 'headshots', `${id}.jpg`);
      if (!fs.existsSync(ref)) {
        const r = await fetch(`https://sleepercdn.com/content/nfl/players/${id}.jpg`);
        if (!r.ok) throw new Error(`no headshot for ${id}`);
        fs.mkdirSync(path.dirname(ref), { recursive: true }); fs.writeFileSync(ref, Buffer.from(await r.arrayBuffer()));
      }
    }
    refs.push(ref);
    const c = C[id] || {};
    // His real photo too, so a fan recognizes him (the cartoon alone drifts).
    const photo = path.join(ROOT, '.cache', 'espn-nfl', `${id}.png`);
    // The edits API takes at most 16 images, so a big cast leaves out real photos that would overflow.
    const two = fs.existsSync(photo) && ref !== photo && refs.length + 1 + (h.players.length - cast.length - 1) <= 16;
    if (two) refs.push(photo);
    const team = TEAMS[c.nfl];
    cast.push(`IMAGE${two ? `S ${refs.length - 1} AND ${refs.length}` : ` ${refs.length}`} = ${String(c.name || id).toUpperCase()}${c.pos ? ` (${c.pos})` : ''}${two ? ' (his cartoon portrait, then his real photo)' : ''}: draw him so a fan recognizes him instantly: exactly this face shape, skin tone, hair and facial hair.` +
      `${team ? ` He wears a ${team} uniform (no logos or numbers), not any other team's colors.` : ''}${c.pos === 'QB' ? ' Quarterbacks are bare-handed, no gloves.' : ''}`);
  }
  const prompt = `IMAGE 1 = STYLE REFERENCE ONLY. Copy its art style exactly: thick clean black outlines, flat cel shading (one base tone plus one hard shadow tone), slightly exaggerated angular features, simple eyes, chunky hair, bright saturated colors, smug reality-show attitude. Do not copy any face, jersey, number, logo, text or watermark from it.
${cast.join('\n')}
SCENE (a fantasy football league's front page, played for laughs): ${h.scene}
CUTOUT: draw only the characters (and anything they hold), cut out on a FULLY TRANSPARENT background: no ring, ropes, stadium, crowd, floor, shadow or scenery of any kind. The site puts its own stadium behind them. Wide landscape composition, characters large, centered and fully in frame. Each player in his own team's uniform colors as described above, with no logos or numbers. Absolutely no text, letters or numbers anywhere in the image.`;
  const form = new FormData();
  form.append('model', process.env.OPENAI_EDIT_MODEL || 'gpt-image-2.6-sunburst'); form.append('prompt', prompt); form.append('size', '1536x1024');
  form.append('quality', 'medium'); form.append('output_format', 'png'); form.append('background', 'transparent');
  for (const r of refs) form.append('image[]', new Blob([fs.readFileSync(r)], { type: r.endsWith('.png') ? 'image/png' : r.endsWith('.webp') ? 'image/webp' : 'image/jpeg' }), path.basename(r));
  const res = await fetch('https://api.openai.com/v1/images/edits', { method: 'POST', headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}` }, body: form });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.data?.[0]?.b64_json) throw new Error(body.error?.message || `HTTP ${res.status}`);
  if (fs.existsSync(imgFile)) throw new Error(`${imgFile} exists; give a new name for a re-roll`);
  fs.writeFileSync(imgFile, Buffer.from(body.data[0].b64_json, 'base64'));
  console.log(`Drew ${imgFile} (review it before publishing)`);
}

async function publish() {
  check();
  const autoFile = path.join(ROOT, 'docs', 'art-auto.js');
  const src = fs.readFileSync(autoFile, 'utf8');
  const ctx = { window: {} }; vm.createContext(ctx); vm.runInContext(src, ctx);
  const auto = ctx.window.RECORDS_ART_AUTO;
  const old = (auto.headlines || []).find(x => x.key === h.key);
  if (old && cmd !== 'reart') throw new Error(`a headline with key ${h.key} already exists (use reart to swap its art)`);
  if (!old && cmd === 'reart') throw new Error(`no published headline ${h.key} to swap art on`);
  let image = null, cutout = false;
  if (imgFile) {
    let n = 1, rel;
    do rel = `art/headlines/${h.key}${n > 1 ? '-v' + n : ''}.webp`; while (fs.existsSync(path.join(ROOT, 'docs', rel)) && ++n);
    const { execFileSync } = await import('node:child_process');
    // A transparent cutout keeps its transparency; Home puts the stadium banner behind it.
    cutout = execFileSync('python3', ['-c', 'import sys;from PIL import Image;im=Image.open(sys.argv[1]);a="A" in im.getbands() and im.getchannel("A").getextrema()[0]<250;(im.convert("RGBA") if a else im.convert("RGB")).save(sys.argv[2],"WEBP",quality=85,method=6);print(int(a))', imgFile, path.join(ROOT, 'docs', rel)]).toString().trim() === '1';
    image = rel;
  }
  const entry = { key: h.key, season: h.season, week: h.week, when: h.when || null, title: h.title, blurb: h.blurb, image, cutout: cutout || undefined, alt: image ? (h.alt || null) : null, link: h.link || undefined };
  auto.headlines = old ? auto.headlines.map(x => (x.key === h.key ? entry : x)) : [entry, ...(auto.headlines || [])];
  const head = src.slice(0, src.indexOf('window.RECORDS_ART_AUTO'));
  fs.writeFileSync(autoFile, `${head}window.RECORDS_ART_AUTO = ${JSON.stringify(auto, null, 2)};\n`);
  console.log(`Published "${h.title}"${image ? ` with ${image}` : ' without art'}.`);
}

try {
  if (cmd === 'check') check();
  else if (cmd === 'draw') { check(); await draw(); }
  else if (cmd === 'publish' || cmd === 'reart') await publish();
  else throw new Error('usage: check|draw|publish <headline.json> [image]');
} catch (e) { console.error(e.message); process.exit(1); }
