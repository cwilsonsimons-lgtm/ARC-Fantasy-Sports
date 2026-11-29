// Find each Smith Bowl prospect on ESPN (college football, matching school) and
// save his ESPN headshot to .cache/espn/<prospect id>.png, as the likeness
// reference for cartoon portraits. Prints what it matched so it can be checked.
//   NODE_USE_ENV_PROXY=1 node tools/espn-headshots.mjs
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const ctx = { window: {} }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'docs', 'prospects.js'), 'utf8'), ctx);
const dir = path.join(ROOT, '.cache', 'espn'); fs.mkdirSync(dir, { recursive: true });
const J = async u => { const r = await fetch(u); if (!r.ok) throw new Error(`${r.status} ${u}`); return r.json(); };
const norm = s => String(s || '').toLowerCase().replace(/[^a-z]/g, '');

for (const p of ctx.window.PROSPECTS.board) {
  const s = await J(`https://site.web.api.espn.com/apis/common/v3/search?query=${encodeURIComponent(p.name)}&limit=10&type=player`);
  const cands = (s.items || []).filter(i => i.league === 'college-football');
  let hit = null;
  for (const c of cands) {
    const a = (await J(`https://site.web.api.espn.com/apis/common/v3/sports/football/college-football/athletes/${c.id}`).catch(() => ({}))).athlete || {};
    const school = a.team?.location || a.team?.displayName || '';
    if (norm(school).includes(norm(p.school)) || norm(p.school).includes(norm(a.team?.location))) { hit = { id: c.id, school: a.team?.displayName, pos: a.position?.abbreviation, img: a.headshot?.href }; break; }
  }
  if (!hit) { console.log(`${p.name}: no ESPN match at ${p.school} (${cands.length} college players by that name)`); continue; }
  const img = hit.img || `https://a.espncdn.com/i/headshots/college-football/players/full/${hit.id}.png`;
  const r = await fetch(img);
  if (!r.ok) { console.log(`${p.name}: ESPN ${hit.id} (${hit.school}) has no headshot`); continue; }
  fs.writeFileSync(path.join(dir, `${p.id}.png`), Buffer.from(await r.arrayBuffer()));
  console.log(`${p.name}: ESPN ${hit.id}, ${hit.pos} ${hit.school} -> .cache/espn/${p.id}.png`);
}
