#!/usr/bin/env node
// Generate Record Book art with OpenAI's image API and wire it into the page.
//
//   OPENAI_API_KEY=sk-... node tools/records-art.mjs [--all] [--force] [--only <id,...|mascot>]
//
// Reads records/data.js (run `npm run records` first), works out which players the
// page features, and draws a cartoon portrait for each one that does not have art
// yet, plus the league mascot. Images land in docs/art/ and the list of them in
// records/art-auto.js, which the page loads. Anything in records/art.js (hand-made
// art) wins over generated art.
//
// Also draws a transparent cutout of the two players each side stands behind in
// this week's matchup preview (records/week.html); --only cutouts does just those.
//
// Default: the mascot, the all-time hi-score holder and the #1 at each position
// this season (about 6 images). --all draws every player who appears anywhere on
// the page (~60). Existing images are skipped unless --force.
//
// The model can be changed with OPENAI_IMAGE_MODEL (default gpt-image-2).

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REC = path.join(ROOT, 'docs');
const ART = path.join(REC, 'art');
const MODEL = process.env.OPENAI_IMAGE_MODEL || 'gpt-image-2';
const KEY = process.env.OPENAI_API_KEY;
// Cutouts need a transparent background, which gpt-image-2 does not support (2.6 does; 1.5 was retired Dec 2026).
const CUTOUT_MODEL = process.env.OPENAI_CUTOUT_MODEL || process.env.OPENAI_EDIT_MODEL || 'gpt-image-2.6-sunburst';

const args = process.argv.slice(2);
const ALL = args.includes('--all');
// --rosters: a portrait for every player on a team's current roster (starters, bench, taxi/IR).
const ROSTERS = args.includes('--rosters');
const FORCE = args.includes('--force');
const onlyAt = args.indexOf('--only');
const ONLY = onlyAt >= 0 ? new Set(args[onlyAt + 1].split(',')) : null;

if (!KEY) { console.error('Set OPENAI_API_KEY (an API key from platform.openai.com).'); process.exit(1); }

const load = (file, name) => {
  if (!fs.existsSync(file)) return null;
  const ctx = { window: {} }; vm.runInNewContext(fs.readFileSync(file, 'utf8'), ctx);
  return ctx.window[name];
};
const D = load(path.join(REC, 'data.js'), 'RECORDS');
if (!D) { console.error('docs/data.js is missing. Run `npm run records` first.'); process.exit(1); }
// Player cards live in their own file; --all draws everyone who has one.
{ const ctx = { window: { RECORDS: {} } }; const f = path.join(REC, 'cards.js');
  if (fs.existsSync(f)) { vm.runInNewContext(fs.readFileSync(f, 'utf8'), ctx); D.cards = ctx.window.RECORDS.cards; } }
const auto = load(path.join(REC, 'art-auto.js'), 'RECORDS_ART_AUTO') || { mascot: null, players: {} };

// ---------- prompts ----------
const STYLE = 'Bold cartoon illustration in a retro arcade / 90s sports-card style. Thick black outlines, ' +
  'cel shading, saturated colors, slight exaggeration. Dark navy night background with gold and lime-green ' +
  'accent lighting and a subtle stadium glow. No text, no words, no letters, no numbers, no team logos, no watermarks.';

const COLORS = {
  ARI: 'cardinal red and white', ATL: 'red and black', BAL: 'purple and black', BUF: 'royal blue and red',
  CAR: 'black and panther blue', CHI: 'navy and orange', CIN: 'black and orange', CLE: 'brown and orange',
  DAL: 'navy and silver', DEN: 'orange and navy', DET: 'Honolulu blue and silver', GB: 'green and gold',
  HOU: 'deep steel blue and red', IND: 'royal blue and white', JAX: 'teal and black', KC: 'red and gold',
  LAR: 'royal blue and gold', LA: 'royal blue and gold', LAC: 'powder blue and gold', LV: 'silver and black',
  MIA: 'aqua and orange', MIN: 'purple and gold', NE: 'navy and red', NO: 'black and gold', NYG: 'royal blue and red',
  NYJ: 'green and white', PHI: 'midnight green and silver', PIT: 'black and gold', SEA: 'navy and action green',
  SF: 'scarlet and gold', TB: 'red and pewter', TEN: 'navy and titans blue', WAS: 'burgundy and gold',
};
// Quarterbacks throw bare-handed: say so in every prompt, or the model gloves them.
const HANDS = p => p.pos === 'QB'
  ? ' Bare hands: no gloves of any kind, quarterbacks never wear gloves.'
  : ' No boxing gloves.';
const POS = { QB: 'quarterback', RB: 'running back', WR: 'wide receiver', TE: 'tight end', K: 'kicker' };

const mascotPrompt = `${STYLE} The mascot of a fantasy football league called City Boys Dynasty: a swaggering, ` +
  'muscular city pigeon wearing a gold football helmet with a lime-green stripe and a gold chain, spiking a football ' +
  'on a city rooftop at night. Neon-lit skyscrapers behind him, stadium lights in the distance. Confident, cocky grin. ' +
  'Wide landscape composition with the pigeon centered and breathing room at the edges.';
const playerPrompt = p => {
  const c = COLORS[p.nfl] || 'navy and gold';
  return `${STYLE} Head-and-shoulders cartoon portrait of NFL ${POS[p.pos] || 'player'} ${p.name} in a ${c} ` +
    `football uniform with no logos, fierce and confident, slightly turned toward the camera. Square crop, face in the ` +
    `upper middle of the frame, background a glowing ${c} gradient.` + HANDS(p);
};
// Fallback when the model will not draw a real person: same look, no name.
// Matchup cutouts: waist-up fighter pose on a transparent background, turned to the
// viewer's right (the page mirrors the ones on the right-hand side). The model doesn't always
// listen: check each new cutout and add it to cutoutsFaceLeft in docs/art.js if it faces left.
const cutoutPrompt = (p, named = true) => {
  const c = COLORS[p.nfl] || 'navy and gold';
  return 'Bold cartoon illustration in a retro arcade fighting-game style. Thick black outlines, cel shading, ' +
    'saturated colors. No text, no words, no letters, no numbers, no team logos, no watermarks. ' +
    `Waist-up cartoon of ${named ? `NFL ${POS[p.pos] || 'player'} ${p.name}` : `a fierce ${POS[p.pos] || 'football player'}`} ` +
    `in a ${c} football uniform with no logos and no helmet, in a confident fighting-game power stance, body turned ` +
    'three-quarters toward the right of the frame. Isolated figure on a fully transparent background, no floor, ' +
    'no shadow, nothing else in the frame. Tall portrait composition, figure filling the frame top to bottom.' + HANDS(p);
};
// Style (owner, 2026-12-09): the owner's favorite fighters are C.J. Stroud, Jaxon Smith-Njigba and
// James Cook; cutout-style.png is a sheet of those three (the older seven-fighter sheet is
// cutout-style-seven.png).
// Likeness: a Game of the Week fighter is drawn from two references, the player's
// real headshot (who he is) and tools/art-refs/cutout-style.png (how to draw him),
// with a prompt that keeps the two jobs apart. Headshots are Sleeper's public
// player photos (the same ones ESPN serves), cached in .cache/headshots.
const STYLE_REF = path.join(ROOT, 'tools', 'art-refs', 'cutout-style.png');
const likenessPrompt = p => {
  const c = COLORS[p.nfl] || 'navy and gold';
  return 'Image 1 is a STYLE sheet of several fighters, for style only: do not copy any of their faces. Image 2 is the IDENTITY reference only. ' +
    'Create ONE new figure, not a photo edit: a bold cartoon illustration exactly in the art style of the fighters in image 1, with the same balance ' +
    'of cartoon and recognizable likeness: clean, confident black ink outlines of medium weight (not heavy or chunky), cel shading ' +
    'with two or three soft tones, a detailed, true-to-life face drawn with care, rich deep uniform colors, natural athletic proportions ' +
    '(fit, not bulked-up or cartoonishly huge arms), waist-up power stance with ' +
    'fists up, body turned three-quarters toward the right. ' +
    `The person is NFL ${POS[p.pos] || 'player'} ${p.name} from image 2: keep his face shape, eyes, nose, mouth, skin tone, hair and ` +
    'facial hair so he is clearly recognizable, but drawn as a cartoon with ink lines, never photographic or painted. ' +
    'Keep it clearly cartoon, not realistic: simplified features, no skin texture or pores, no photographic lighting or soft airbrushed shading. ' +
    `${c} football uniform with no logos, no numbers, no text, no helmet.` + HANDS(p) +
    ' Fully transparent background, no floor, no shadow, nothing else in the frame. Tall composition, figure filling the frame.';
};
const PORTRAIT_STYLE_REF = path.join(ROOT, 'tools', 'art-refs', 'portrait-style.png');
const portraitLikenessPrompt = p => {
  const c = COLORS[p.nfl] || 'navy and gold';
  return 'Image 1 is the STYLE reference only. Image 2 is the IDENTITY reference only. Create a NEW drawing, not a photo edit: ' +
    'a head-and-shoulders portrait exactly in the art style of image 1: bold cartoon illustration in a retro arcade / 90s sports-card ' +
    'style, thick black ink outlines, cel shading, saturated colors, dramatic stadium-light background glow. ' +
    `The person is NFL ${POS[p.pos] || 'player'} ${p.name} from image 2: keep his face shape, eyes, nose, mouth, skin tone, hair and ` +
    'facial hair so he is clearly recognizable, but drawn as a cartoon with ink lines, never photographic or painted. ' +
    `${c} football uniform with no logos, no numbers, no text, no helmet, fierce and confident, slightly turned toward the camera. ` +
    `Square crop, face in the upper middle of the frame, background a glowing ${c} gradient.` + HANDS(p);
};
async function headshot(id) {
  const dir = path.join(ROOT, '.cache', 'headshots'), f = path.join(dir, `${id}.jpg`);
  if (fs.existsSync(f)) return f;
  fs.mkdirSync(dir, { recursive: true });
  const res = await fetch(`https://sleepercdn.com/content/nfl/players/${id}.jpg`);
  if (!res.ok) return null;
  fs.writeFileSync(f, Buffer.from(await res.arrayBuffer()));
  return f;
}
// Draw from reference images through the images edit endpoint.
async function drawFromRefs(prompt, size, refs, extra = {}) {
  for (let attempt = 1; ; attempt++) {
    const form = new FormData();
    form.append('model', CUTOUT_MODEL); form.append('prompt', prompt); form.append('size', size);
    form.append('quality', 'medium'); form.append('output_format', 'webp');
    for (const [k, v] of Object.entries(extra)) form.append(k, v);
    for (const r of refs) form.append('image[]', new Blob([fs.readFileSync(r)], { type: r.endsWith('.png') ? 'image/png' : 'image/jpeg' }), path.basename(r));
    let res;
    try { res = await fetch('https://api.openai.com/v1/images/edits', { method: 'POST', headers: { Authorization: `Bearer ${KEY}` }, body: form }); }
    catch (e) { if (attempt >= 6) throw e; await new Promise(r => setTimeout(r, 3000 * attempt)); continue; }
    const body = await res.json().catch(() => ({}));
    if (res.ok && body.data?.[0]?.b64_json) return Buffer.from(body.data[0].b64_json, 'base64');
    const msg = body.error?.message || `${res.status} ${res.statusText}`;
    const outOfCredit = /insufficient_quota|billing/i.test(`${body.error?.code} ${msg}`);
    if (outOfCredit || !(res.status === 429 || res.status >= 500) || attempt >= 6) {
      const err = new Error(msg); err.status = res.status; err.code = body.error?.code; err.fatal = outOfCredit; throw err;
    }
    await new Promise(r => setTimeout(r, (res.status === 429 ? 15000 : 3000) * attempt));
  }
}
const genericPrompt = p => `${STYLE} Head-and-shoulders cartoon portrait of a fierce, confident ${POS[p.pos] || 'football player'} ` +
  `in a ${COLORS[p.nfl] || 'navy and gold'} football uniform with no logos. Square crop, face in the upper middle of the frame.` + HANDS(p);

// ---------- who gets art ----------
const featured = new Map();
const add = p => p && p.id && p.pos !== 'D/ST' && !featured.has(p.id) && featured.set(p.id, p);
D.hiScore.forEach(add);
D.positions.forEach(pos => add(D.bestByPosition[pos][0]));
if (ALL) {
  [D.topScorers, D.seasonLeaders, D.biggestWeeks, D.mostPoints, D.bench, D.worstStarts,
   ...D.positions.map(p => D.bestByPosition[p])].flat().forEach(add);
  D.positionKings.forEach(k => Object.values(k.kings).forEach(add));
  Object.values(D.cards || {}).forEach(add); // everyone with a player card
}
if (ROSTERS) for (const t of Object.values(D.teams || {})) [...t.starters, ...t.bench, ...t.taxi].forEach(add);
// --starters: every current starter's portrait, drawn from his real headshot (forced).
const STARTERS = args.includes('--starters');
const starterIds = new Set();
if (STARTERS) for (const t of Object.values(D.teams || {})) for (const p of t.starters) if (p && p.pos !== 'D/ST') { add(p); starterIds.add(p.id); }

// ---------- OpenAI ----------
async function draw(prompt, size, extra = {}) {
  const model = extra.background === 'transparent' ? CUTOUT_MODEL : MODEL;
  for (let attempt = 1; ; attempt++) {
    let res;
    try {
      res = await fetch('https://api.openai.com/v1/images/generations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${KEY}` },
      body: JSON.stringify({ model, prompt, size, quality: 'medium', output_format: 'webp', output_compression: 85, n: 1, ...extra }),
    });
    } catch (e) { // dropped connection: wait and try again
      if (attempt >= 6) throw e;
      await new Promise(r => setTimeout(r, 3000 * attempt)); continue;
    }
    const body = await res.json().catch(() => ({}));
    if (res.ok && body.data?.[0]?.b64_json) return Buffer.from(body.data[0].b64_json, 'base64');
    const msg = body.error?.message || `${res.status} ${res.statusText}`;
    // Out of credit is final; a rate limit or server hiccup is worth waiting out.
    const outOfCredit = /insufficient_quota|billing/i.test(`${body.error?.code} ${msg}`);
    const retryable = !outOfCredit && (res.status === 429 || res.status >= 500);
    if (!retryable || attempt >= 6) {
      const err = new Error(msg); err.status = res.status; err.code = body.error?.code; err.fatal = outOfCredit; throw err;
    }
    await new Promise(r => setTimeout(r, (res.status === 429 ? 15000 : 3000) * attempt));
  }
}

const jobs = [];
if (!ONLY || ONLY.has('mascot')) jobs.push({ key: 'mascot', file: 'art/mascot.webp', size: '1536x1024', prompt: mascotPrompt });
for (const p of featured.values()) {
  if (ONLY && !ONLY.has(p.id)) continue;
  if (STARTERS && !starterIds.has(p.id)) continue;
  jobs.push({ key: p.id, name: p.name, file: `art/players/${p.id}.webp`, size: '1024x1024', prompt: playerPrompt(p), fallback: genericPrompt(p),
    portraitLikeness: STARTERS ? p : null, force: STARTERS });
}

// Every player standing in this week's matchup preview gets a cutout.
for (const g of D.preview?.games || []) for (const sd of [g.left, g.right]) for (const p of sd.top) {
  {
    if (ONLY && !ONLY.has('cutouts') && !ONLY.has('cut:' + p.id)) continue;
    if (jobs.some(j => j.key === 'cut:' + p.id)) continue;
    jobs.push({ key: 'cut:' + p.id, name: `${p.name} (cutout)`, file: `art/cutouts/${p.id}.webp`, size: '1024x1536',
      extra: { background: 'transparent' }, prompt: cutoutPrompt(p), fallback: cutoutPrompt(p, false), likeness: p });
  }
}

fs.mkdirSync(path.join(ART, 'players'), { recursive: true });
fs.mkdirSync(path.join(ART, 'cutouts'), { recursive: true });
let made = 0, skipped = 0, failed = 0, stop = false;
const saveAuto = () => fs.writeFileSync(path.join(REC, 'art-auto.js'),
  `// Generated by tools/records-art.mjs — do not edit by hand. Hand-made art goes in art.js.\nwindow.RECORDS_ART_AUTO = ${JSON.stringify(auto, null, 2)};\n`);
const CONCURRENCY = +(process.env.ART_CONCURRENCY || 3);
const queue = jobs.filter(j => { if (!FORCE && !j.force && fs.existsSync(path.join(REC, j.file))) { skipped++; record(j); return false; } return true; });
console.log(`${queue.length} images to draw, ${skipped} already there.`);
let next = 0, done = 0;
async function work(j) {
  const out = path.join(REC, j.file);
  try {
    let img;
    // Fighters: from his real headshot plus the style sheet; a player without a photo falls back to a plain prompt.
    const hs = j.likeness && fs.existsSync(STYLE_REF) ? await headshot(j.likeness.id) : null;
    const hp = j.portraitLikeness && fs.existsSync(PORTRAIT_STYLE_REF) ? await headshot(j.portraitLikeness.id) : null;
    try { img = hs ? await drawFromRefs(likenessPrompt(j.likeness), j.size, [STYLE_REF, hs], j.extra)
      : hp ? await drawFromRefs(portraitLikenessPrompt(j.portraitLikeness), j.size, [PORTRAIT_STYLE_REF, hp], j.extra)
      : await draw(j.prompt, j.size, j.extra); }
    catch (e) {
      // Only a content refusal (e.g. drawing a real person) earns the unnamed lookalike.
      if (!j.fallback || !/moderation|safety|content_policy/i.test(`${e.code} ${e.message}`)) throw e;
      process.stdout.write('(declined by name, drawing a lookalike) ');
      img = await draw(j.fallback, j.size, j.extra);
    }
    fs.writeFileSync(out, img); record(j); made++; saveAuto();
    console.log(`[${++done}/${queue.length}] ${j.name || j.key}: saved ${j.file} (${(img.length / 1024) | 0} KB)`);
  } catch (e) {
    failed++; console.log(`[${++done}/${queue.length}] ${j.name || j.key}: failed: ${e.message}`);
    if (e.status === 401 || e.status === 403 || e.fatal) stop = true; // bad key or out of credit: stop
  }
}
await Promise.all(Array.from({ length: CONCURRENCY }, async () => {
  while (!stop && next < queue.length) await work(queue[next++]);
}));
if (stop) console.log('Stopped early: the API key was refused or the account is out of credit.');
function record(j) {
  if (j.key === 'mascot') auto.mascot = j.file;
  else if (j.key.startsWith('cut:')) (auto.cutouts ||= {})[j.key.slice(4)] = j.file;
  else (auto.players ||= {})[j.key] = j.file;
}

// ---------- Smith Bowl prospects ----------
// --prospects draws a portrait of every college prospect on the lottery page's
// board (docs/prospects.js) in his school's colors.
if (args.includes('--prospects')) {
  const P = load(path.join(REC, 'prospects.js'), 'PROSPECTS');
  fs.mkdirSync(path.join(ART, 'prospects'), { recursive: true });
  for (const p of P?.board || []) {
    const file = `art/prospects/${p.id}.webp`;
    const skip = ONLY && !ONLY.has(p.id);
    if (skip || (!FORCE && fs.existsSync(path.join(REC, file)))) { if (fs.existsSync(path.join(REC, file))) (auto.prospects ||= {})[p.id] = file; continue; }
    const pos = POS[p.pos] || 'player';
    const prompt = `${STYLE} Head-and-shoulders cartoon portrait of college football ${pos} ${p.name} of ${p.school}${p.look ? ', ' + p.look : ''}, in a ${p.colors} ` +
      `football uniform with no logos, fierce and confident, slightly turned toward the camera. Square crop, face in the upper middle ` +
      `of the frame, background a glowing ${p.colors} gradient.` + HANDS({ pos: p.pos });
    process.stdout.write(`Drawing ${p.name}… `);
    try {
      let img;
      try { img = await draw(prompt, '1024x1024'); }
      catch (e) {
        if (!/moderation|safety|content_policy/i.test(`${e.code} ${e.message}`)) throw e;
        img = await draw(prompt.replace(`${p.name} of ${p.school}`, `from ${p.school}`), '1024x1024');
      }
      fs.writeFileSync(path.join(REC, file), img); (auto.prospects ||= {})[p.id] = file; made++; saveAuto();
      console.log('saved ' + file);
    } catch (e) { failed++; console.log('failed: ' + e.message); }
  }
}

// ---------- the weekly headline ----------
// Once per finished week: an OpenAI text model writes the front-page headline and
// blurb from the week's real numbers (data.home), then an image model draws the
// hero art for it. Kept newest-first in art-auto.js as `headlines`, so past ones
// stay browsable. Skipped when that week already has one (unless --force).
const TEXT_MODEL = process.env.OPENAI_TEXT_MODEL || 'gpt-5.4-mini';
async function headline() {
  const H = D.home; if (!H) return;
  const key = `${H.season}-w${H.week}`;
  auto.headlines ||= [];
  // Skip when the game-day runs already wrote a headline for this week or a later one
  // (their keys carry a slug, like 2026-w13-streak-snapped, so the bare key alone missed them).
  if (!FORCE && auto.headlines.some(h => h.key === key || (h.season === H.season && h.week >= H.week))) return;
  if (ONLY && !ONLY.has('headline')) return;
  // Headlines now come from the game-day runs (tools/gameday/PLAYBOOK.md).
  if (args.includes('--no-headline')) return;
  const o = id => (D.owners[id] || {}).name;
  const g = r => r && `${r.winner.team} (${o(r.winner.owner)}) ${r.winner.pts} beat ${r.loser.team} (${o(r.loser.owner)}) ${r.loser.pts}`;
  const facts = {
    league: 'City Boys Dynasty (10-team superflex dynasty, plays the median every week)', season: H.season, week: H.week,
    top_player: H.star && `${H.star.name} (${H.star.pos}, ${H.star.nfl}) scored ${H.star.pts} for ${H.star.team} (${o(H.star.owner)})` +
      (H.star.seasonHigh ? ', the highest single-player score in the league this season' : '') +
      (H.star.before ? `; his previous best this season was ${H.star.before.pts} in week ${H.star.before.week}` : ''),
    top_team: H.topTeam && `${H.topTeam.team} put up ${H.topTeam.pts}, the week's best team score`,
    results: H.results.map(g), biggest_blowout: g(H.blowout) + ` by ${H.blowout.margin}`, closest_game: g(H.close) + ` by ${H.close.margin}`,
    hot_streak: H.streak && `${H.streak.team} has won ${H.streak.n} straight, ${H.streak.w}-${H.streak.l} head-to-head`,
    luckiest_win: H.lucky && `${H.lucky.winner.team} won with only the ${H.lucky.rank}th-best score of the week`,
    bad_beat: H.badBeat && `${H.badBeat.loser.team} lost despite the ${H.badBeat.rank}th-best score`,
    next_week_main_event: D.preview?.games?.[0] && `${D.preview.games[0].left.team} vs ${D.preview.games[0].right.team}`,
  };
  process.stdout.write(`Writing the week ${H.week} headline… `);
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${KEY}` },
    body: JSON.stringify({ model: TEXT_MODEL, response_format: { type: 'json_object' }, messages: [
      { role: 'system', content: 'You write the front page of a fantasy football league website: punchy, funny, a little trash talk, like a sports tabloid. ' +
        'Use ONLY the facts given; never invent stats, players or results. Round points to one decimal. No profanity beyond the team names themselves.' },
      { role: 'user', content: 'Facts for this week:\n' + JSON.stringify(facts, null, 1) + '\n\nReturn JSON with: "title" (the headline, 2-5 words, ' +
        'ends with ! or ., about the single most dramatic story), "blurb" (1-2 sentences, under 45 words, with the key numbers), ' +
        '"subject_player" (the one NFL player the hero art should show, exactly as named in the facts, or null), ' +
        '"scene" (one sentence describing a dramatic cartoon scene for the hero art, no text or logos in it).' },
    ] }),
  });
  const body = await res.json();
  if (!res.ok) { console.log('failed: ' + (body.error?.message || res.status)); return; }
  const h = JSON.parse(body.choices[0].message.content);
  console.log(`"${h.title}"`);
  const pl = H.star && h.subject_player && h.subject_player.includes(H.star.name.split(' ').pop()) ? H.star : null;
  const file = `art/headlines/${key}.webp`;
  fs.mkdirSync(path.join(ART, 'headlines'), { recursive: true });
  const prompt = `${STYLE} Wide cinematic sports-poster scene for a fantasy football website front page: ${h.scene} ` +
    (pl ? `The hero is a cartoon of NFL ${POS[pl.pos] || 'player'} ${pl.name} in a ${COLORS[pl.nfl] || 'navy and gold'} football uniform with no logos.${HANDS(pl)} ` : '') +
    'Packed stadium at night, confetti and stadium lights, dynamic composition with the action centered.';
  process.stdout.write(`Drawing the headline art… `);
  try {
    const img = await draw(prompt, '1536x1024');
    fs.writeFileSync(path.join(REC, file), img); made++;
    console.log(`saved ${file}`);
  } catch (e) { failed++; console.log(`failed: ${e.message}`); }
  auto.headlines = [{ key, season: H.season, week: H.week, title: h.title, blurb: h.blurb,
    image: fs.existsSync(path.join(REC, file)) ? file : null }, ...auto.headlines.filter(x => x.key !== key)];
}
await headline();

// ---------- power ranking blurbs ----------
// Once per week, one text call writes a line or two for every team in the power
// rankings (data.power), in the headline's tabloid voice. Stored in art-auto.js
// as `power` keyed by season-week. --only power redoes just these.
// Every week's blurbs are kept in docs/power-blurbs.js, keyed "<season>-w<week>";
// any played week without them gets them (one text call per week).
const BLURBS_FILE = path.join(REC, 'power-blurbs.js');
const blurbArchive = load(BLURBS_FILE, 'RECORDS_POWER_BLURBS') || {};
if (auto.power?.key && !blurbArchive[auto.power.key]) blurbArchive[auto.power.key] = auto.power.blurbs;
async function powerBlurbs() {
  const P = D.power; if (!P || !P.weeks?.length) return;
  if (ONLY && !ONLY.has('power')) return;
  for (const W of P.weeks) {
    const key = `${P.season}-w${W.week}`;
    if (!FORCE && blurbArchive[key]) continue;
    await weekBlurbs(P.season, W, key);
  }
  fs.writeFileSync(BLURBS_FILE, `// Generated by tools/records-art.mjs: every week's power ranking blurbs, keyed "<season>-w<week>".\n` +
    `window.RECORDS_POWER_BLURBS = ${JSON.stringify(blurbArchive, null, 1)};\n`);
}
async function weekBlurbs(season, W, key) {
  const o = id => (D.owners[id] || {}).name;
  const team = id => (D.owners[id] || {}).team;
  const facts = W.list.map(p => {
    const g = p.last;
    const last = g ? `${g.won ? 'beat' : 'lost to'} ${team(g.oppOwner)} ${g.pts}-${g.opp}` : '';
    const mv = p.prev == null ? 'new' : p.prev > p.rank ? `moved UP ${p.prev - p.rank} from ${p.prev}` : p.prev < p.rank ? `moved DOWN ${p.rank - p.prev} from ${p.prev}` : `stayed at ${p.rank}`;
    return { rank: p.rank, movement_since_last_week: mv, team: p.team, owner: o(p.owner), record_counting_median_games: `${p.w}-${p.l}`, points_per_game: p.ppg,
      points_per_game_rank: p.ppgR, last_3_avg: p.last3, last_3_rank: p.l3R, record_rank: p.wpR, last_3_results: p.strip, this_week: last,
      ...(p.out ? { season_over: 'missed the playoffs' } : {}) };
  });
  process.stdout.write(`Writing week ${W.week} power ranking blurbs… `);
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${KEY}` },
    body: JSON.stringify({ model: TEXT_MODEL, response_format: { type: 'json_object' }, messages: [
      { role: 'system', content: 'You write weekly power rankings for a fantasy football league website: punchy, funny, a little trash talk, like a sports tabloid. ' +
        'Use ONLY the facts given; never invent stats, players or results. Round points to one decimal. No profanity beyond the team names themselves.' },
      { role: 'user', content: 'Power rankings facts (rank 1 is best):\n' + JSON.stringify(facts, null, 1) +
        `\n\nThese are the rankings after week ${W.week} of ${season}; write as of then. Do not mention rank numbers or whether a team moved up or down; the page shows that. Say why they sit where they do: how they've scored, how they've played lately and their record.` +
        ' A team marked season_over missed the playoffs: say its season is over. Never tell any team to tank or rebuild.' +
        '\nReturn JSON {"blurbs": {"<team name exactly as given>": "<one or two sentences, under 35 words>"}} with one blurb for every team.' },
    ] }),
  });
  const body = await res.json();
  if (!res.ok) { console.log('failed: ' + (body.error?.message || res.status)); return; }
  const b = JSON.parse(body.choices[0].message.content).blurbs || {};
  const byOwner = Object.fromEntries(W.list.map(p => [p.owner, b[p.team] || '']).filter(([, v]) => v));
  blurbArchive[key] = byOwner;
  console.log(`${Object.keys(byOwner).length} teams`);
}
await powerBlurbs();

fs.writeFileSync(path.join(REC, 'art-auto.js'),
  `// Generated by tools/records-art.mjs — do not edit by hand. Hand-made art goes in art.js.\n` +
  `window.RECORDS_ART_AUTO = ${JSON.stringify(auto, null, 2)};\n`);
console.log(`Done: ${made} drawn, ${skipped} already there, ${failed} failed. Model ${MODEL}.`);
if (failed) process.exitCode = 1;
