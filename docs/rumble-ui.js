// The Royal Rumble half of the Lottery page: who holds each entry number (1-30),
// the wrestler who came out at it, eliminations (which set the draft order),
// the betting favorites and the declared list, with a wrestler card on tap.
//
// The record lives in this site's claude.ai database (doc lottery/live). Everyone
// who can read it sees changes live; only the site's owner sees the edit
// controls and can write. Anyone else (signed out, or the site on GitHub Pages)
// sees the last saved copy, docs/lottery-live.js, refreshed by the Wednesday run.
//
//   RumbleUI.init({ L, owner, logoSrc, esc, onChange })   L = RECORDS.lottery
//   RumbleUI.numsFor(ownerId) -> the entry numbers that team holds
//   RumbleUI.html()           -> the section's markup (re-render on onChange)
(function(){
const R = window.RUMBLE || { wins: [], favorites: [], wrestlers: [], favAsOf: '' };
const norm = x => String(x || '').toLowerCase().replace(/^the\s+/, '').replace(/[^a-z0-9]/g, '');
const PIC = Object.fromEntries(Object.entries(R.portraits || {}).map(([n, f]) => [norm(n), f]));
const picOf = name => PIC[norm(name)] || null;
// Renders live in one sprite sheet (R.renderSheet), in RENDERS order.
const SHEET = R.renderSheet || null;
const REND = Object.fromEntries(Object.keys(R.renders || {}).map((n, i) => [norm(n), i]));
const renderOf = name => SHEET && norm(name) in REND ? REND[norm(name)] : null;
// A head-and-shoulders square cut from the sprite, `px` pixels wide (declared list).
const SLUGS = Object.values(R.renders || {});
const headStyle = (i, px) => { const h = SHEET.heads && SHEET.heads[SLUGS[i]], [cw, ch] = SHEET.cell || [330, 270];
  if (!h) return ''; const k = px / h[2], cx = (i % SHEET.cols) * cw + h[0], cy = Math.floor(i / SHEET.cols) * ch + h[1];
  return `background-image:url('${SHEET.src}');background-size:${(SHEET.cols * cw * k).toFixed(1)}px ${(SHEET.rows * ch * k).toFixed(1)}px;background-position:${(-cx * k).toFixed(1)}px ${(-cy * k).toFixed(1)}px`; };
// Small picture for a wrestler: the cartoon portrait if there is one, else the WWE render's head.
const thumb = (name, cls) => { const p = picOf(name), r = p ? null : renderOf(name), hs = r != null ? headStyle(r, 36) : '';
  return p ? `<span class="wpic ${cls}" data-wr="${esc(name)}"><img src="${esc(p)}" alt="" loading="lazy"></span>`
    : hs ? `<span class="wpic ${cls} hd" data-wr="${esc(name)}" style="${hs}"></span>` : ''; };
// Past years show each wrestler as they looked at that Rumble (docs/rumble-past.js), not today's render.
const PAST = window.RUMBLE_PAST || null;
const PASTN = PAST ? Object.fromEntries(Object.entries(PAST.years).map(([y, m]) => [y, Object.fromEntries(Object.entries(m).map(([n, v]) => [norm(n), v]))])) : {};
const pastOf = (year, name) => (year && name && PASTN[year] && PASTN[year][norm(name)]) || null;
const pastStyle = i => { const c = PAST.cols, r = PAST.rows;
  return `background-image:url('${PAST.src}');background-size:${c * 100}% ${r * 100}%;background-position:${c > 1 ? (i % c) / (c - 1) * 100 : 0}% ${r > 1 ? Math.floor(i / c) / (r - 1) * 100 : 0}%`; };
const rendStyle = i => { const c = SHEET.cols, r = SHEET.rows;
  return `background-image:url('${SHEET.src}');background-size:${c * 100}% ${r * 100}%;background-position:${c > 1 ? (i % c) / (c - 1) * 100 : 0}% ${r > 1 ? Math.floor(i / c) / (r - 1) * 100 : 0}%`; };
const CARD = Object.fromEntries(R.wrestlers.map(([n, about, move]) => [norm(n), { n, about, move }]));
const COLORS = ['#F7C948', '#4C8DFF', '#FF6A5E', '#8CE04A', '#C77DFF', '#5AE6B5'];
let L, owner, logoSrc, esc, onChange;
let S, TEAMS = [], TOTAL = 30;
let canWrite = false, editing = false, view = 'number', sel = null, dbRef = null, live = false, oddsOpen = false, cardOpen = null;
let handOpen = false, handVals = {};
// Practice: a past lottery run on this board (owner only), saved to lottery/practice-<year>
// and never touching the real one. P holds the real lottery's state while it runs.
let P = null, PRACTICE = [], dbRoot = null, pTok = 0;
let saveTimer = null, saving = Promise.resolve(), status = '';

const blank = () => ({ season: P ? P.year : +L.season, nums: {}, entrants: {}, elims: [], odds: null, declared: [], cards: {}, draws: [], revealAt: null, locked: false, at: { e: {}, x: {} } });
function cleanOdds(o){
  if (!o || !Array.isArray(o.list)) return null;
  const list = o.list.filter(x => Array.isArray(x) && typeof x[0] === 'string' && x[0].trim() && +x[1] > 1).map(x => [x[0].trim(), +x[1]]);
  return list.length ? { list, src: String(o.src || ''), date: String(o.date || '') } : null;
}
// The Rumble's size: 30 numbers, or 40 if WWE goes to a 40-man Rumble (the owner's
// switch in Edit lottery, saved as `size`). At 40 every team keeps its odds: its
// entries grow by a third (12, 9, 6, 3 become 16, 12, 8, 4), largest remainder first
// if they don't divide evenly.
const SIZES = [30, 40];
function applySize(sz){
  const base = L.entries, b0 = base.reduce((t, e) => t + e.balls, 0) || 30;
  if (sz !== 40 || b0 !== 30) { TEAMS = base; TOTAL = b0; return; }
  const raw = base.map(t => t.balls * sz / b0), bl = raw.map(Math.floor);
  let left = sz - bl.reduce((a, b) => a + b, 0);
  raw.map((r, i) => [r - bl[i], i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (left > 0) { bl[i]++; left--; } });
  TEAMS = base.map((t, i) => ({ ...t, balls: bl[i] })); TOTAL = sz;
}
function clean(o){
  // The real lottery's own size; a practice run of a past year keeps that year's teams.
  if (o ? String(o.season) === String(L.season) : !P) applySize(o && +o.size === 40 ? 40 : 30);
  const s = blank(); if (!P || (o && String(o.season) === String(L.season))) s.size = TOTAL;
  if (!o || typeof o !== 'object') return s;
  const keys = new Set(TEAMS.map(t => t.owner));
  for (const [n, k] of Object.entries(o.nums || {})) if (+n >= 1 && +n <= TOTAL && keys.has(k)) s.nums[+n] = k;
  for (const [n, v] of Object.entries(o.entrants || {})) if (+n >= 1 && +n <= TOTAL && typeof v === 'string' && v.trim()) s.entrants[+n] = v.trim().slice(0, 60);
  s.elims = (Array.isArray(o.elims) ? o.elims : []).map(Number).filter((n, i, a) => s.nums[n] && a.indexOf(n) === i);
  // Numbers drawn one at a time with "Draw next number", in the order they came out.
  s.draws = (Array.isArray(o.draws) ? o.draws : []).map(Number).filter((n, i, a) => s.nums[n] && a.indexOf(n) === i);
  // When the numbers get revealed (the owner sets it); the top of the page counts down to it.
  s.revealAt = typeof o.revealAt === 'string' && !isNaN(Date.parse(o.revealAt)) ? o.revealAt : null;
  // Locked: which team holds each number can't change (no draws, resets or re-entry) until
  // the owner unlocks. Wrestlers and eliminations stay editable for Rumble night.
  s.locked = o.locked === true;
  // When each wrestler came in (e) and went out (x), as they were recorded, so a replay
  // can play the night back in the order it happened.
  for (const w of ['e', 'x']) for (const [n, v] of Object.entries((o.at && o.at[w]) || {})) if (s.nums[n] && Number.isFinite(+v)) s.at[w][+n] = +v;
  s.odds = cleanOdds(o.odds);
  s.declared = (Array.isArray(o.declared) ? o.declared : []).filter(x => typeof x === 'string' && x.trim()).map(x => x.trim().slice(0, 60));
  for (const [k, v] of Object.entries(o.cards || {})) if (typeof v === 'string' && v.trim()) s.cards[norm(k)] = v.trim().slice(0, 400);
  return s;
}

const team = k => TEAMS.find(t => t.owner === k);
// Numbers belong to the lottery pick; show whoever owns that pick now.
const via = t => (t.holder && t.holder !== t.owner);
const tname = t => (t ? (via(t) ? `${t.holderTeam} (via ${t.team})` : t.team) : '');
const tlogo = t => (t ? logoSrc(via(t) ? t.holder : t.owner) : null);
// The holder's logo, with the original team's logo tucked in the corner when the pick was traded.
const tcrest = t => {
  const s = tlogo(t); if (!s) return '';
  const o = via(t) && logoSrc(t.owner);
  return `<span class="tlg"><img src="${esc(s)}" alt="">${o ? `<img class="tlv" src="${esc(o)}" alt="" title="Originally ${esc(t.team)}'s pick">` : ''}</span>`;
};
const colorOf = k => COLORS[Math.max(0, TEAMS.findIndex(t => t.owner === k)) % COLORS.length];
const numsFor = k => Object.keys(S.nums).map(Number).filter(n => S.nums[n] === k).sort((a, b) => a - b);
const isOut = n => S.elims.includes(n);
const entrant = n => (S.entrants[n] || '').trim();
const assigned = () => Object.keys(S.nums).length;
const winsAt = n => R.wins.filter(w => w[1] === n);
const ordn = n => n + (['th', 'st', 'nd', 'rd'][(n % 100 - 20) % 10] || ['th', 'st', 'nd', 'rd'][n % 100] || 'th');

// Draft order from the Rumble: a team is out once every one of its entrants is
// eliminated. First team out picks last; the last team standing picks 1st.
function standings(){
  const N = TEAMS.length, picks = Array(N).fill(null), out = [];
  TEAMS.forEach(t => {
    const ns = numsFor(t.owner);
    if (ns.length && ns.every(isOut)) { const at = Math.max(...ns.map(n => S.elims.indexOf(n))); out.push({ k: t.owner, at }); }
  });
  out.sort((a, b) => a.at - b.at).forEach((o, i) => (picks[N - 1 - i] = o.k));
  if (out.length === N - 1) picks[0] = TEAMS.find(t => !out.some(o => o.k === t.owner)).owner;
  const alive = Object.keys(S.nums).map(Number).filter(n => !isOut(n));
  return { picks, winner: assigned() === TOTAL && alive.length === 1 ? alive[0] : null };
}

// Betting favorites: the owner's own list, else the built-in one.
const favList = () => (S.odds && S.odds.list.length ? S.odds.list : R.favorites);
const favNote = () => (S.odds ? `${S.odds.src || 'Sportsbook'} odds, updated ${S.odds.date}` : R.favAsOf);
const american = d => (d >= 2 ? '+' + Math.round((d - 1) * 100) : '−' + Math.round(100 / (d - 1)));
// A big favorite (the top of the odds, or at least a 15% chance) gets a gold entrance.
// A practice run uses that year's favorites (names only, no odds: every one counts).
// Returns its chance to win in percent, -1 for a favorite with no odds, or 0.
// rumble-ticker.js uses the same rule.
const fxFavs = () => (P ? ((R.pastFavorites || {})[P.year] || []).map(n => [n, null]) : favList());
function bigFav(name){
  const k = norm(name), all = fxFavs(); if (!k || !all.length) return 0;
  const hit = all.find(f => norm(f[0]) === k); if (!hit) return 0;
  if (hit[1] == null) return -1;
  const list = all.filter(f => f[1] != null).sort((a, b) => a[1] - b[1]), p = 1 / hit[1];
  return list[0] === hit || p >= 0.15 ? Math.round(p * 100) : 0;
}
const favRank = name => { const k = norm(name); if (!k) return 0; return favList().findIndex(f => norm(f[0]) === k) + 1; };
function parseOdds(v){   // "+250" or "-150" (American) or "3.5" (decimal) -> decimal odds
  const t = String(v || '').trim().replace('−', '-'); if (!t) return null;
  if (/^[+-]\d+$/.test(t)) { const a = +t; return a > 0 ? 1 + a / 100 : 1 + 100 / -a; }
  const d = +t; return d > 1 ? d : null;
}
function whereIs(name){ const k = norm(name); if (!k) return null; for (const n of Object.keys(S.nums).map(Number)) if (norm(entrant(n)) === k) return n; return null; }
function statusPill(name, declared){
  const n = whereIs(name), st = standings();
  if (!n) return declared ? '<span class="pill dec">Declared</span>' : '';
  const t = team(S.nums[n]);
  return st.winner === n ? `<span class="pill won">Won from #${n}</span>`
    : isOut(n) ? `<span class="pill out">Out · #${n}</span>`
    : `<span class="pill in">In at #${n} · ${esc(tname(t))}</span>`;
}
function cardFor(name){
  const k = norm(name); if (!k) return null;
  const base = CARD[k] || null, custom = S.cards[k];
  return { n: base ? base.n : String(name).trim(), about: custom || (base && base.about) || '', move: base ? base.move : '', custom: !!custom,
    wins: R.wins.filter(w => norm(w[2]) === k).map(w => w[0]), fav: favRank(name) };
}
// Past Rumble winners who entered at a number (shown on hover or tap).
const histHTML = n => {
  const w = winsAt(n);
  return `<div class="th">#${n}: ${w.length ? `${w.length} Rumble win${w.length > 1 ? 's' : ''}` : 'never won'}</div>` +
    (w.length ? `<ol>${w.map(x => `<li><span>${x[0]}</span><em>${esc(x[2])}</em></li>`).join('')}</ol>`
      : '<p>Nobody has won the Rumble from this number yet.</p>');
};
let tipFor = null;
function showTip(el){
  const tip = document.getElementById('rb-tip'); if (!tip) return;
  tipFor = +el.dataset.rn; tip.innerHTML = histHTML(tipFor); tip.hidden = false;
  const r = el.getBoundingClientRect(), tw = tip.offsetWidth, th = tip.offsetHeight;
  let x = r.left + r.width / 2 - tw / 2; x = Math.max(8, Math.min(x, innerWidth - tw - 8));
  let y = r.top - th - 8; if (y < 70) y = r.bottom + 8;
  tip.style.left = x + 'px'; tip.style.top = y + 'px';
}
function hideTip(){ const tip = document.getElementById('rb-tip'); if (tip) tip.hidden = true; tipFor = null; }
const wlink = name => `<span class="wlink" data-wr="${esc(name)}" tabindex="0" role="button">${esc(name)}</span>`;

// ---------- saving ----------
let pendingSave = null;   // a save still waiting out its short delay
const flushSave = () => { if (pendingSave) pendingSave(); };
function changed(){
  if (P && P.replay) return;   // a replay is read-only
  S.updated = new Date().toISOString();
  onChange();
  if (!dbRef || !canWrite) return;
  status = 'Saving…'; clearTimeout(saveTimer);
  const ref = dbRef;
  saveTimer = setTimeout(pendingSave = () => {
    clearTimeout(saveTimer); pendingSave = null;
    const body = JSON.parse(JSON.stringify(S));
    // A practice run carries its teams' names and logos, so the ticker on the other pages can show it.
    if (P) body.teams = Object.fromEntries(TEAMS.map(t => [t.owner, { name: tname(t), logo: tlogo(t) }]));
    body.favs = fxFavs();   // so the ticker knows the favorites
    saving = saving.then(() => ref.set(body)).then(() => { status = 'Saved'; onChange(); },
      e => { status = e && e.code === 'invalid_argument' ? 'Only the site owner can save changes.' : 'Not saved. Try again in a moment.'; if (e && e.code === 'invalid_argument') canWrite = false; onChange(); });
  }, 350);
}

// ---------- entrances and eliminations ----------
// A new entrant gets the Rumble clock: the number's box counts down from ENTRY_SECS,
// then the wrestler is revealed. An elimination slams a big red X over the box. Viewers
// watching live see both. Animations carry a negative delay for the time already
// passed, so a re-render mid-animation doesn't restart them.
const ENTRY_SECS = 3, ANIM_MS = 1600, X_MS = 1500, FAV_MS = 4500;
const entering = {}, entered = {}, justOut = {};
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
// Only the newest entrant counts down: starting one ends any other countdown.
function startEntry(n){ if (calm()) return; for (const k of Object.keys(entering)) delete entering[k]; entering[n] = Date.now() + ENTRY_SECS * 1000; tickEntries(); }
function markOut(n){ if (calm()) return; justOut[n] = Date.now(); setTimeout(onChange, X_MS + 50); }
const entryLeft = n => (entering[n] ? Math.ceil((entering[n] - Date.now()) / 1000) : 0);
// Switching runs or years: nothing carries over mid-animation.
function resetFx(){ for (const m of [entering, entered, justOut]) for (const k of Object.keys(m)) delete m[k]; clearTimeout(entryTimer); }
const since = (m, n) => (m[n] ? Date.now() - m[n] : Infinity);
// What a live update added since the last state this page saw.
// A batch of changes at once (loading a saved run, catching up after a dropped
// connection) isn't someone entering, so only a single new entrant or elimination animates.
function animateDiff(a, b){
  const ins = Object.entries(b.entrants).filter(([n, v]) => v && !a.entrants[n] && b.nums[n]).map(([n]) => +n);
  const outs = b.elims.filter(n => !a.elims.includes(n));
  if (ins.length === 1) startEntry(ins[0]);
  if (outs.length === 1) markOut(outs[0]);
}
let entryTimer = null;
function tickEntries(){
  clearTimeout(entryTimer);
  let redraw = false;
  for (const n of Object.keys(entering)) {
    const left = entryLeft(n);
    if (left <= 0) { delete entering[n]; entered[n] = Date.now(); redraw = true; continue; }
    document.querySelectorAll(`[data-entct="${n}"]`).forEach(el => { if (el.textContent !== String(left)) el.textContent = left; });
  }
  if (redraw) onChange();
  if (Object.keys(entering).length) entryTimer = setTimeout(tickEntries, 200);
}

// ---------- markup ----------
function tile(n){
  const k = S.nums[n], t = k && team(k), nm = entrant(n), st = standings();
  const past = P ? pastOf(P.year, nm) : null, rend = nm && !past ? renderOf(nm) : null, logo = t && tlogo(t), orig = t && via(t) && logoSrc(t.owner);
  const left = k ? entryLeft(n) : 0, ent = since(entered, n), xo = since(justOut, n);
  const fav = nm && !left && ent < FAV_MS ? bigFav(nm) : 0;
  // The owner knocks a wrestler out straight from the box (Undo is next to Edit lottery).
  const qx = quickX() && k && nm && !left && !isOut(n) && !st.winner;
  const RS = P && P.replay, hit = RS && RS.i > 0 && RS.i < RS.steps.length && RS.steps[RS.i - 1].n === n;
  const cls = ['rt', hit ? 'hit' : '', qx ? 'hasqx' : '', k ? 'has' : 'open', (rend != null || past) && !left ? 'hasr' : '', orig ? 'hasv' : '', isOut(n) ? 'out' : '', st.winner === n ? 'win' : '', sel === n ? 'sel' : '', left ? 'entering' : '', ent < ANIM_MS ? 'entered' : '', fav ? 'favin' : ''].join(' ');
  // A big favorite's entrance: gold sweep, a burst of sparks and a badge with its chance to win.
  const favfx = fav ? `<span class="rfx" aria-hidden="true">${Array.from({ length: 12 }, (_, i) => `<i style="--a:${i * 30}deg"></i>`).join('')}</span><span class="rshine" aria-hidden="true"></span><span class="rfav"><span class="fl">Favorite${fav > 0 ? ` · ${fav}% to win` : ''}</span><span class="fs">Fav${fav > 0 ? ` · ${fav}%` : 'orite'}</span></span>` : '';
  // The red X only flashes when the elimination happens; after that the box is just grayed out.
  const xmark = isOut(n) && xo < X_MS ? `<span class="rx slam" aria-hidden="true" style="--xd:-${xo}ms"><svg viewBox="0 0 100 100" preserveAspectRatio="none"><path pathLength="1" d="M14 14 L86 86"/><path pathLength="1" d="M86 14 L14 86"/></svg></span>` : '';
  if (left) return `<button type="button" class="${cls}" data-rn="${n}" style="--tc:${colorOf(k)}" aria-label="Number ${n}, entrant coming in ${left}">
    <span class="rn num">${n}</span><span class="sr">${esc(via(t) ? `${t.holderTeam}, via ${t.team}` : t.team)}</span>
    ${logo ? `<span class="rbg" aria-hidden="true"><img src="${esc(logo)}" alt=""></span>` : ''}<span class="rcd" aria-hidden="true"><b class="num" data-entct="${n}">${left}</b><small>Next entrant</small></span></button>`;
  return `<button type="button" class="${cls}" data-rn="${n}" style="--tc:${k ? colorOf(k) : '#2A3550'}${ent < FAV_MS ? `;--ed:-${ent}ms` : ''}" aria-label="Number ${n}${winsAt(n).length ? `, ${winsAt(n).length} past Rumble win${winsAt(n).length > 1 ? 's' : ''}` : ''}">
    <span class="rn num">${n}</span>
    ${k ? `<span class="sr">${esc(via(t) ? `${t.holderTeam}, via ${t.team}` : t.team)}</span>` : '<span class="rtm none">Not drawn</span>'}
    ${logo ? `<span class="rbg" aria-hidden="true"><img src="${esc(logo)}" alt=""></span>` : ''}${orig ? `<img class="rorig" src="${esc(orig)}" alt="" title="Originally ${esc(t.team)}'s pick">` : ''}${past ? `<span class="rrend rbust" aria-hidden="true" style="${pastStyle(past[0])}"></span>` : rend != null ? `<span class="rrend" aria-hidden="true" style="${rendStyle(rend)}"></span>` : nm && picOf(nm) ? `<img class="rpic" src="${esc(picOf(nm))}" alt="" loading="lazy">` : ''}<span class="rw${nm ? '' : ' empty'}">${nm ? esc(nm) : (k ? 'Wrestler TBA' : '')}</span>${winsAt(n).length ? `<span class="rwins" aria-hidden="true">${'★'.repeat(Math.min(winsAt(n).length, 5))}</span>` : ''}${favfx}${xmark}${qx ? `<span class="rqx" role="button" data-qx="${n}" aria-label="Eliminate #${n} ${esc(nm)}" title="Eliminate ${esc(nm)}"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg></span>` : ''}</button>`;
}
const quickX = () => canWrite && !(P && (P.replay || P.still));
function eliminate(n){ if (!n || isOut(n)) return; S.elims.push(n); S.at.x[n] = Date.now(); markOut(n); changed(); }
function undoElim(){ const n = S.elims.pop(); if (n == null) return; delete S.at.x[n]; delete justOut[n]; changed(); }
// Names once each, ignoring case and punctuation (first spelling wins).
const uniqNames = a => { const seen = new Set(); return a.filter(x => { const k = norm(x); if (!k || seen.has(k)) return false; seen.add(k); return true; }); };
function editor(){
  if (!editing || !sel) return '';
  const n = sel, k = S.nums[n] || '', nm = entrant(n);
  const left = t => t.balls - numsFor(t.owner).length + (k === t.owner ? 1 : 0);
  // Suggestions leave out anyone already entered at another number.
  const taken = new Set(Object.entries(S.entrants).filter(([x, v]) => +x !== n && v).map(([, v]) => norm(v)));
  const names = uniqNames([...S.declared, ...favList().map(f => f[0]), ...R.wrestlers.map(w => w[0])]).filter(x => !taken.has(norm(x)));
  return `<div class="rb-ed" id="rb-ed">
    <div class="rb-edn num" style="--tc:${k ? colorOf(k) : '#2A3550'}">#${n}</div>
    <label class="fld"><span>Team</span><select id="rb-team"${S.locked ? ' disabled title="Numbers are locked"' : ''}><option value="">Not drawn yet</option>${TEAMS.map(t => `<option value="${esc(t.owner)}"${t.owner === k ? ' selected' : ''}${left(t) <= 0 ? ' disabled' : ''}>${esc(tname(t))} (${Math.max(0, left(t) - (t.owner === k ? 1 : 0))} left)</option>`).join('')}</select></label>
    <label class="fld"><span>Wrestler</span><input id="rb-name" type="text" maxlength="60" value="${esc(nm)}" placeholder="Who came out?" list="rb-names" autocomplete="off" enterkeyhint="done"${k ? '' : ' disabled'}></label>
    <datalist id="rb-names">${names.map(x => `<option value="${esc(x)}"></option>`).join('')}</datalist>
    <div class="rb-edb">
      <button type="button" class="rbtn${isOut(n) ? '' : ' red'}" data-act="elim"${k ? '' : ' disabled'}>${isOut(n) ? 'Bring back' : 'Eliminate'}</button>
      <button type="button" class="rbtn" data-act="prev">◀</button><button type="button" class="rbtn" data-act="next">▶</button>
      <button type="button" class="rbtn gold" data-act="done">Done</button></div>
    <p class="rb-edc rb-edh">${winsAt(n).length ? `<b>Won from #${n}:</b> ${winsAt(n).map(x => `${x[2]} (${x[0]})`).map(esc).join(', ')}` : `Nobody has won the Rumble from #${n} yet.`}</p>
    ${nm && cardFor(nm) && cardFor(nm).about ? `<p class="rb-edc"><b>${esc(cardFor(nm).n)}:</b> ${esc(cardFor(nm).about)}</p>` : ''}
  </div>`;
}
function board(){
  if (view === 'team') return `<div class="rb-teams">${TEAMS.map(t => {
    const ns = numsFor(t.owner), st = standings(), pk = st.picks.indexOf(t.owner);
    return `<div class="rb-trow" style="--tc:${colorOf(t.owner)}"><div class="rb-tl">${tcrest(t)}<div><b>${esc(tname(t))}</b><small>${t.balls} entries · ${ns.length} of ${t.balls} numbers drawn</small></div><span class="rb-pk${pk === 0 ? ' first' : ''}">${pk >= 0 ? ordn(pk + 1) : '—'}</span></div>
      <div class="rb-tt">${ns.length ? ns.map(tile).join('') : '<p class="rb-none">No numbers yet</p>'}</div></div>`;
  }).join('')}</div>`;
  // While a replay is running, phones get a compact board (6 across, faces only) so all
  // 30 fit on one screen and no entry or elimination happens out of sight.
  const R = P && P.replay, mid = R && (R.playing || (R.i > 0 && R.i < R.steps.length));
  return `<div class="rb-board n${TOTAL}${mid ? ' compact' : ''}">${Array.from({ length: TOTAL }, (_, i) => tile(i + 1)).join('')}</div>`;
}
function order(){
  const st = P && P.still ? { picks: P.se.order } : standings();
  return `<div class="rb-order">${st.picks.map((k, i) => `<span class="rb-chip${k ? ' set' : ''}${i === 0 && k ? ' first' : ''}"><b>${ordn(i + 1)}</b>${k ? esc(tname(team(k))) : 'TBD'}</span>`).join('')}</div>`;
}
function favs(){
  const F = favList(); if (!F.length) return '';
  const top = 1 / F[0][1], dec = new Set(S.declared.map(norm));
  return `<div class="sh"><h2>Favorites to win · ${S.season} Royal Rumble</h2>${canWrite ? '<button type="button" class="rbtn" data-act="odds">Update odds</button>' : ''}</div>
  <ol class="rb-favs">${F.map(([name, d], i) => { const p = 1 / d; return `<li class="${picOf(name) ? 'hp' : ''}"><span class="rk">${i + 1}</span>${picOf(name) ? `<span class="wpic" data-wr="${esc(name)}"><img src="${esc(picOf(name))}" alt="" loading="lazy"></span>` : ''}<span class="who">${wlink(name)} ${statusPill(name, dec.has(norm(name)))}</span>
    <span class="od num"><b>${american(d)}</b> · ${Math.round(p * 100)}%</span><span class="bar"><i style="width:${(p / top * 100).toFixed(1)}%"></i></span></li>`; }).join('')}</ol>
  <p class="srcs">${esc(favNote())}. The percentage is the bookmaker's implied chance (1 ÷ decimal odds); odds this far out move a lot.</p>`;
}
function oddsEditor(){
  if (!oddsOpen) return '';
  const rows = (favList().length ? favList() : [['', 0]]).map(([n, d]) => `<div class="rb-or"><input type="text" class="on" maxlength="60" value="${esc(n)}" placeholder="Wrestler"><input type="text" class="oo num" maxlength="8" value="${d ? esc(american(d)) : ''}" placeholder="+250"><button type="button" class="rbtn" data-act="odel" aria-label="Remove">×</button></div>`).join('');
  return `<div class="rb-modal" id="rb-odds"><form class="rb-box" data-form="odds" autocomplete="off"><h3>Update the odds</h3>
    <p class="srcs">Type each wrestler's odds the way the sportsbook shows them, like <b>+250</b> or <b>-150</b>. The list sorts itself, favorite first.</p>
    <div class="rb-ors">${rows}</div><button type="button" class="rbtn" data-act="oadd">+ Add a wrestler</button>
    <label class="fld"><span>Sportsbook</span><input type="text" id="rb-osrc" maxlength="40" value="${esc(S.odds ? S.odds.src : '')}" placeholder="Sportsbet"></label>
    <p class="rb-err" id="rb-oerr" hidden></p>
    <div class="rb-edb"><button type="submit" class="rbtn gold">Save odds</button><button type="button" class="rbtn" data-act="oreset">Use the built-in odds</button><button type="button" class="rbtn" data-act="oclose">Cancel</button></div></form></div>`;
}
// Enter the numbers by hand, team by team (to put them back after an accidental reset),
// or restore everything from before the last reset on this device, or from the site's
// last saved copy (docs/lottery-live.js).
const BK_KEY = () => 'rb-backup-' + S.season;
function saveBackup(){
  if (!assigned()) return;
  try { localStorage.setItem(BK_KEY(), JSON.stringify({ nums: S.nums, entrants: S.entrants, elims: S.elims, draws: S.draws, at: new Date().toISOString() })); } catch (e) {}
}
function backup(){
  let b = null; try { b = JSON.parse(localStorage.getItem(BK_KEY()) || 'null'); } catch (e) {}
  if (b && b.nums && Object.keys(b.nums).length) return { ...b, src: `from before the reset on ${new Date(b.at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}` };
  const lv = window.LOTTERY_LIVE;
  if (lv && String(lv.season) === String(S.season) && lv.nums && Object.keys(lv.nums).length) return { ...lv, src: "from the site's last saved copy" };
  return null;
}
function handEditor(){
  if (!handOpen) return '';
  const b = backup(), bn = b ? clean({ ...S, ...b }) : null;
  const same = bn && JSON.stringify(bn.nums) === JSON.stringify(S.nums) && JSON.stringify(bn.entrants) === JSON.stringify(S.entrants) && JSON.stringify(bn.elims) === JSON.stringify(S.elims);
  return `<div class="rb-modal" id="rb-hand"><form class="rb-box" data-form="hand" autocomplete="off"><h3>Enter numbers by hand</h3>
    <p class="srcs">Type each team's numbers, separated by commas. Leave a team blank if it has none yet. Wrestlers and eliminations stay on any number that keeps its team.</p>
    ${bn && !same ? `<div class="rb-bk"><p>${Object.keys(bn.nums).length} numbers saved ${esc(b.src)}${Object.keys(bn.entrants).length ? `, with ${Object.keys(bn.entrants).length} wrestlers` : ''}${bn.elims.length ? ` and ${bn.elims.length} eliminations` : ''}.</p><button type="button" class="rbtn gold" data-act="hrestore">Restore all of it</button></div>` : ''}
    <div class="rb-hrs">${TEAMS.map(t => `<label class="fld"><span>${esc(tname(t))} · ${t.balls} ${t.balls === 1 ? 'entry' : 'entries'}</span><input type="text" class="hn num" data-k="${esc(t.owner)}" inputmode="numeric" value="${esc(handVals[t.owner] ?? numsFor(t.owner).join(', '))}" placeholder="e.g. 4, 17, 29"></label>`).join('')}</div>
    <p class="rb-err" id="rb-herr" hidden></p>
    <div class="rb-edb"><button type="submit" class="rbtn gold">Save numbers</button><button type="button" class="rbtn" data-act="hclose">Cancel</button></div></form></div>`;
}
function saveHand(f){
  if (S.locked) { handOpen = false; onChange(); return; }
  const err = document.getElementById('rb-herr'), nums = {};
  const fail = m => { err.textContent = m; err.hidden = false; };
  for (const inp of f.querySelectorAll('.hn')) {
    const t = team(inp.dataset.k), raw = inp.value.trim();
    const bad = raw.split(/[\s,]+/).filter(x => x && !/^\d+$/.test(x));
    if (bad.length) return fail(`${tname(t)}: "${bad[0]}" isn't a number.`);
    const ns = raw.split(/[\s,]+/).filter(Boolean).map(Number);
    for (const n of ns) {
      if (n < 1 || n > TOTAL) return fail(`${tname(t)}: #${n} isn't between 1 and ${TOTAL}.`);
      if (nums[n]) return fail(`#${n} is listed for both ${nums[n] === t.owner ? 'this team twice' : tname(team(nums[n])) + ' and ' + tname(t)}.`);
      nums[n] = t.owner;
    }
    if (ns.length > t.balls) return fail(`${tname(t)} has ${ns.length} numbers but only ${t.balls} ${t.balls === 1 ? 'entry' : 'entries'}.`);
  }
  for (const n of Object.keys(S.nums).map(Number)) if (nums[n] !== S.nums[n]) delete S.entrants[n];
  S.elims = S.elims.filter(n => nums[n] === S.nums[n]); S.draws = S.draws.filter(n => nums[n] === S.nums[n]);
  S.nums = nums; sel = null; handOpen = false; handVals = {}; changed();
}
function declared(){
  const rows = S.declared.map((name, i) => ({ name, i, n: whereIs(name) }));
  const order = r => (!r.n ? 1 : isOut(r.n) ? 2 : 0);
  const inN = rows.filter(r => r.n && !isOut(r.n)).length, outN = rows.filter(r => r.n && isOut(r.n)).length;
  return `<div class="sh"><h2>Declared for the Rumble</h2><span>${rows.length ? `${rows.length} declared · ${rows.length - inN - outN} yet to enter · ${inN} in · ${outN} out` : ''}</span></div>
  ${canWrite ? '<form class="rb-dadd" data-form="declare" autocomplete="off"><input type="text" id="rb-dname" maxlength="60" placeholder="Wrestler who declared" list="rb-names2"><button type="submit" class="rbtn">Add</button></form>' : ''}
  <datalist id="rb-names2">${uniqNames([...favList().map(f => f[0]), ...R.wrestlers.map(w => w[0])]).filter(x => !S.declared.some(d => norm(d) === norm(x))).map(x => `<option value="${esc(x)}"></option>`).join('')}</datalist>
  ${rows.length ? `<ul class="rb-dec">${rows.sort((a, b) => order(a) - order(b) || a.i - b.i).map(r => `<li class="${r.n && isOut(r.n) ? 'out' : ''}">${thumb(r.name, 'sm')}<span class="who">${favRank(r.name) ? `<span class="star" title="Betting favorite #${favRank(r.name)}">★</span>` : ''}${wlink(r.name)}</span>${r.n ? statusPill(r.name, true) : '<span class="pill yet">Yet to enter</span>'}${canWrite ? `<button type="button" class="rbtn x" data-undeclare="${r.i}" aria-label="Remove ${esc(r.name)}">×</button>` : ''}</li>`).join('')}</ul>`
    : `<p class="srcs">${canWrite ? 'Nobody has declared yet. Add wrestlers here as they officially declare.' : 'Nobody has officially declared yet. Names show up here as they do.'}</p>`}`;
}
function cardModal(){
  if (!cardOpen) return '';
  const c = cardFor(cardOpen); if (!c) return '';
  const n = whereIs(c.n);
  const pic = picOf(c.n);
  return `<div class="rb-modal" id="rb-card"><div class="rb-box">${pic ? `<img class="rb-cpic" src="${esc(pic)}" alt="${esc(c.n)}">` : ''}<h3>${c.fav ? '<span class="star">★</span>' : ''}${esc(c.n)}${c.fav ? ` <small>#${c.fav} favorite</small>` : ''}</h3>
    ${n ? `<p>${statusPill(c.n, false)}</p>` : ''}
    ${c.about ? `<p class="rb-about">${esc(c.about)}</p>` : '<p class="srcs">No bio yet.</p>'}
    ${c.move ? `<p class="rb-meta"><span>Finisher</span>${esc(c.move)}</p>` : ''}
    <p class="rb-meta"><span>Rumble wins</span>${c.wins.length ? c.wins.join(', ') : 'none yet'}</p>
    ${canWrite ? `<form data-form="bio" autocomplete="off"><label class="fld"><span>Bio (everyone sees this)</span><textarea id="rb-bio" rows="3" maxlength="400" placeholder="Who are they? A line or two for people who don't watch.">${esc(c.custom ? c.about : '')}</textarea></label>
      <div class="rb-edb"><button type="submit" class="rbtn gold">Save bio</button>${c.custom ? '<button type="button" class="rbtn" data-act="bioreset">Use the built-in bio</button>' : ''}<button type="button" class="rbtn" data-act="cardclose">Close</button></div></form>`
      : '<div class="rb-edb"><button type="button" class="rbtn" data-act="cardclose">Close</button></div>'}</div></div>`;
}
// ---------- countdown to the Royal Rumble itself ----------
// Counts down to the show (R.event), says it's on during the show, and goes away after.
function evParts(){
  const ms = R.event ? Date.parse(R.event.at) - Date.now() : NaN;
  if (!(ms > 0)) return null;
  const s = Math.floor(ms / 1000);
  return [[Math.floor(s / 86400), 'days'], [Math.floor(s / 3600) % 24, 'hours'], [Math.floor(s / 60) % 60, 'min'], [s % 60, 'sec']];
}
const evCells = () => { const p = evParts(); return p ? p.map(([v, k]) => `<span class="cd-c"><b class="num">${k === 'days' ? v : String(v).padStart(2, '0')}</b><small>${k}</small></span>`).join('') : ''; };
function eventCd(){
  const E = R.event; if (!E || isNaN(Date.parse(E.at))) return '';
  const start = Date.parse(E.at), now = Date.now();
  if (now > start + (E.hours || 5) * 3600e3) return '';
  const when = new Date(start).toLocaleString('en-US', { weekday: 'long', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' });
  const on = now >= start;
  return `<div class="cd ev${on ? ' now' : ''}"><div class="cd-h">${on ? `${esc(E.name)} is on now` : `${esc(E.name)} starts in`}</div>
    ${on ? '<p class="cd-live">The match decides the draft order. Watch the numbers below.</p>' : `<div class="cd-t" data-ecd role="timer" aria-live="off">${evCells()}</div>`}
    <p class="cd-w">${esc(when)} · ${esc(E.venue)}</p></div>`;
}
// ---------- countdown to the reveal ----------
let cdEdit = false;
const pad2 = n => String(n).padStart(2, '0');
function cdParts(){
  const ms = Date.parse(S.revealAt) - Date.now();
  if (ms <= 0) return null;
  const s = Math.floor(ms / 1000);
  return [[Math.floor(s / 86400), 'days'], [Math.floor(s / 3600) % 24, 'hours'], [Math.floor(s / 60) % 60, 'min'], [s % 60, 'sec']];
}
const cdCells = () => { const p = cdParts(); return p ? p.map(([v, k]) => `<span class="cd-c"><b class="num">${k === 'days' ? v : pad2(v)}</b><small>${k}</small></span>`).join('') : ''; };
const whenText = () => new Date(S.revealAt).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' });
const localInput = iso => { const d = new Date(iso); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`; };
function countdown(){
  const done = assigned();
  if (done >= TOTAL && !cdEdit) return '';
  const form = cdEdit && canWrite ? `<form class="cd-form" data-form="reveal" autocomplete="off"><label class="fld"><span>Reveal date and time (your time zone)</span><input type="datetime-local" id="rb-when" value="${S.revealAt ? localInput(S.revealAt) : ''}" required></label>
    <div class="rb-edb"><button type="submit" class="rbtn gold">Save</button>${S.revealAt ? '<button type="button" class="rbtn" data-act="cdclear">Clear the date</button>' : ''}<button type="button" class="rbtn" data-act="cdcancel">Cancel</button></div></form>` : '';
  const setBtn = canWrite && !cdEdit ? `<button type="button" class="rbtn" data-act="cdset">${S.revealAt ? 'Change the date' : 'Set the reveal date'}</button>` : '';
  if (!S.revealAt) return canWrite ? `<div class="cd none"><div class="cd-h">Countdown to the reveal</div><p class="srcs">No reveal date yet. Set one and everyone sees a countdown here.</p>${form || setBtn}</div>` : '';
  const live = !cdParts();
  return `<div class="cd${live ? ' now' : ''}"><div class="cd-h">${live ? (done ? 'The numbers are being revealed' : 'Reveal time') : 'Numbers revealed in'}</div>
    ${live ? `<p class="cd-live">${done ? `${done} of ${TOTAL} numbers out. Stay on this page: each one pops up as it's drawn.` : "It's time. Stay on this page: each number pops up as it's drawn."}</p>` : `<div class="cd-t" data-cd role="timer" aria-live="off">${cdCells()}</div>`}
    <p class="cd-w">${esc(whenText())}</p>${form || `<div class="cd-btns">${setBtn}${autoHtml()}</div>`}</div>`;
}
// Auto-reveal: with it on, this device draws the numbers by itself once the countdown
// hits zero, one every AUTO_GAP, while the page stays open (the owner can walk away).
// It's a setting for this device only (localStorage), and it keeps the screen awake
// where the browser allows it. Turn it on on one device.
const AUTO_GAP = 15000, AUTO_KEY = () => `cbd-lottery-auto-${L.season}`;
let auto = false, lastAuto = 0, wake = null;
function loadAuto(){ try { auto = localStorage.getItem(AUTO_KEY()) === '1'; } catch (e) { auto = false; } }
function setAuto(on){
  auto = on; try { on ? localStorage.setItem(AUTO_KEY(), '1') : localStorage.removeItem(AUTO_KEY()); } catch (e) {}
  if (on) keepAwake(); else if (wake) { wake.release().catch(() => {}); wake = null; }
  onChange();
}
async function keepAwake(){
  if (!auto || !canWrite || wake || !('wakeLock' in navigator) || document.visibilityState !== 'visible') return;
  try { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); } catch (e) {}
}
document.addEventListener('visibilitychange', keepAwake);
function autoTick(){
  if (!auto || !canWrite || S.locked || !S.revealAt || Date.parse(S.revealAt) > Date.now()) return;
  if (assigned() >= TOTAL) { setAuto(false); return; }
  if (drawing || Date.now() - lastAuto < AUTO_GAP) return;
  lastAuto = Date.now(); drawNext();
}
const autoHtml = () => !canWrite || !S.revealAt ? '' :
  `<button type="button" class="rbtn${auto ? ' gold' : ''}" data-act="auto" aria-pressed="${auto}">Auto-reveal: ${auto ? 'On' : 'Off'}</button>` +
  (auto ? `<p class="cd-auto">On for this device: at the countdown it draws a number every ${AUTO_GAP / 1000} seconds by itself. Keep this page open on screen and the device plugged in and awake. Turn it on on one device only.</p>` : '');

// Tick the clock without re-rendering the section (so editing isn't interrupted).
setInterval(() => {
  if (S) autoTick();
  const ev = document.querySelector('[data-ecd]');
  if (ev) { if (evParts()) ev.innerHTML = evCells(); else { onChange(); return; } }
  else if (R.event && Date.now() >= Date.parse(R.event.at) && document.querySelector('.cd.ev:not(.now)')) { onChange(); return; }
  if (R.event && document.querySelector('.cd.ev.now') && Date.now() > Date.parse(R.event.at) + (R.event.hours || 5) * 3600e3) { onChange(); return; }
  const el = document.querySelector('[data-cd]'); if (!el || !S || !S.revealAt) return;
  if (!cdParts()) { onChange(); return; }
  el.innerHTML = cdCells();
}, 1000);

// ---------- practice runs ----------
// Runs fn against the real lottery while a practice run is on screen.
function withLive(fn){
  if (!P) return fn();
  const keep = [S, TEAMS, TOTAL];
  S = P.live.S; TEAMS = P.live.TEAMS; TOTAL = P.live.TOTAL;
  try { return fn(); } finally { P.live.S = S; P.live.TEAMS = TEAMS; P.live.TOTAL = TOTAL; [S, TEAMS, TOTAL] = keep; }
}
function practice(year){
  flushSave();   // a run's last taps are saved before the board changes
  const se = PRACTICE.find(x => x.year === +year); if (!se || !canWrite) return;
  if (P && P.replay) { clearTimeout(P.replay.timer); P.replay = null; }
  closeDraw(); hideTip();
  if (!P) P = { live: { S, TEAMS, TOTAL, dbRef } };
  P.year = se.year; P.se = se; P.still = false; resetFx();
  TEAMS = se.teams; TOTAL = TEAMS.reduce((t, e) => t + e.balls, 0) || 30;
  S = clean(null); S.cards = { ...P.live.S.cards };
  dbRef = dbRoot ? dbRoot.doc('lottery/practice-' + se.year) : null;
  editing = true; sel = null; handOpen = false; cdEdit = false; status = ''; seen = drawKey();
  const tok = ++pTok; let pFirst = true;
  if (dbRef) dbRef.onSnapshot(snap => {
    if (tok !== pTok || !P || !snap.exists || snap.metadata.hasPendingWrites) { pFirst = false; return; }
    const d = snap.data(); if (+d.season !== P.year) return;
    // The first copy is the saved run loading: show it as it stands, no animations.
    const old = S; S = clean(d); if (!pFirst && old.season === S.season) animateDiff(old, S); pFirst = false; seen = drawKey(); onChange();
  }, () => {});
  onChange();
}
function leavePractice(){
  flushSave();   // a run's last taps are saved before the board changes
  if (!P) return;
  if (P.replay) { clearTimeout(P.replay.timer); P.replay = null; }
  pTok++; closeDraw(); hideTip(); resetFx();
  S = P.live.S; TEAMS = P.live.TEAMS; TOTAL = P.live.TOTAL; dbRef = P.live.dbRef; P = null;
  editing = false; sel = null; handOpen = false; status = ''; seen = drawKey();
  onChange();
}
// ---------- replays ----------
// A finished run of a past Rumble (the owner's practice run for that year, which is
// the record of how it went) played back on the board: each entrant counts down and
// comes in, eliminations happen between them, picks go official, until the winner.
// Anyone can watch. With recorded times the events come in the order they happened;
// without them, at a real Rumble's pace (ELIM_PACE), keeping the order they went out.
const RES = {};          // year -> the finished run, from the database (preview viewers)
const finishedRun = d => { if (!d) return false; const ns = Object.keys(d.nums || {}); const out = new Set((d.elims || []).map(Number));
  return ns.length > 1 && ns.every(n => String((d.entrants || {})[n] || '').trim()) && ns.filter(n => !out.has(+n)).length === 1; };
// The record of a year's Rumble: the database's finished run, else the copy saved with the site.
// Facts the owner remembers about a Rumble recorded without times ("after": wrestler's
// number -> the last number in when they went out) live in the saved copy and apply
// to the database's run too.
function result(year){
  // While a year is being re-recorded (the database's run unfinished), the saved copy stands.
  const saved = (window.RUMBLE_RESULTS || {})[year], r = finishedRun(RES[year]) ? RES[year] : saved;
  return finishedRun(r) ? (saved && saved.after && r !== saved ? { ...r, after: saved.after } : r) : null;
}
// How many entrants are in when the k-th elimination (of 29) happens, from the two
// Rumbles recorded with times (2024 and 2026, averaged): a few early ones, most from
// the teens on, and the last six or seven after #30 is in.
const ELIM_PACE = [3, 7, 8, 8, 8, 12, 14, 14, 15, 15, 19, 20, 20, 21, 21, 22, 23, 23, 24, 26, 27, 29, 29, 30, 30, 30, 30, 30, 30];
function replaySteps(r){
  const ns = Object.keys(r.nums).map(Number).sort((a, b) => a - b), elims = r.elims.map(Number), at = r.at || {};
  const E = { ...(at.e || {}) }, X = at.x || {};
  // Times recorded for every elimination: the replay follows them. An entrant whose
  // time is missing (the first two are often in before recording starts) comes in
  // just before the next one recorded, and before their own elimination.
  if (elims.length && elims.every(n => X[n]) && ns.some(n => E[n])) {
    for (let i = ns.length - 1; i >= 0; i--) {
      const n = ns[i]; if (E[n]) continue;
      const next = i + 1 < ns.length ? +E[ns[i + 1]] : Infinity;
      E[n] = Math.min(next, X[n] ? +X[n] : Infinity) - 1;
      if (!Number.isFinite(E[n])) E[n] = Math.max(...elims.map(m => +X[m])) + 1;
    }
    for (let i = 1; i < ns.length; i++) if (+E[ns[i]] < +E[ns[i - 1]]) E[ns[i]] = +E[ns[i - 1]];
    return [...ns.map(n => ({ t: 'e', n, at: +E[n] })), ...elims.map(n => ({ t: 'x', n, at: +X[n] }))].sort((a, b) => a.at - b.at || (a.t === 'e' ? -1 : 1));
  }
  // No times: keep the order they went out, at a real Rumble's pace (ELIM_PACE),
  // never before the wrestler has come in.
  // A remembered fact (r.after) puts that elimination right before the next entrant:
  // those before it in the order go no later, and those after it wait for that entrant.
  const steps = [], idx = n => ns.indexOf(n), scale = ns.length / 30, hint = r.after || {}; let ei = 0, after = 0;
  const due = k => Math.max(after, idx(elims[k]) + 1, +hint[elims[k]] || 0, Math.round((ELIM_PACE[Math.round(k * 28 / Math.max(1, elims.length - 1))] || 30) * scale));
  ns.forEach((n, i) => {
    steps.push({ t: 'e', n });
    const c = i + 1; let force = -1;
    elims.forEach((m, j) => { if (j >= ei && hint[m] && +hint[m] <= c) force = j; });
    while (ei < elims.length && (ei <= force || due(ei) <= c)) {
      const m = elims[ei++]; after = c; steps.push({ t: 'x', n: m });
      if (hint[m]) { after = c + 1; if (ei > force) break; }
    }
  });
  while (ei < elims.length) steps.push({ t: 'x', n: elims[ei++] });
  return steps;
}
const REPLAY_MS = { e: 5000, x: 2600 }, SPEEDS = [1, 2, 4];
function replay(year, atEnd){
  const se = PRACTICE.find(x => x.year === +year), r = result(+year); if (!se || !r) return;
  closeDraw(); hideTip();
  if (!P) P = { live: { S, TEAMS, TOTAL, dbRef } };
  pTok++; P.year = se.year; P.se = se; resetFx();
  TEAMS = se.teams; TOTAL = TEAMS.reduce((t, e) => t + e.balls, 0) || 30;
  dbRef = null; editing = false; sel = null; handOpen = false; status = '';
  const full = clean({ ...r, season: se.year });
  if (P.replay) clearTimeout(P.replay.timer);
  P.still = false;
  P.replay = { full, steps: replaySteps(full), i: 0, playing: !atEnd, speed: (P.replay && P.replay.speed) || 1, timer: null };
  if (atEnd) P.replay.i = P.replay.steps.length;
  frame(); seen = drawKey(); onChange(); schedule();
}
// A past year on the board: its finished run (ready to replay), else the numbers and
// wrestlers as saved, with the real draft order (no eliminations were recorded).
function showYear(year){
  flushSave();   // a run's last taps are saved before the board changes
  year = +year;
  if (!PRACTICE.some(x => x.year === year)) { leavePractice(); return; }
  if (result(year)) { replay(year, true); return; }
  const se = PRACTICE.find(x => x.year === year);
  closeDraw(); hideTip();
  if (!P) P = { live: { S, TEAMS, TOTAL, dbRef } };
  if (P.replay) { clearTimeout(P.replay.timer); P.replay = null; }
  pTok++; P.year = se.year; P.se = se; P.still = true; resetFx();
  TEAMS = se.teams; TOTAL = TEAMS.reduce((t, e) => t + e.balls, 0) || 30;
  dbRef = null; editing = false; sel = null; handOpen = false; status = '';
  S = clean({ season: se.year, nums: se.nums, entrants: se.entrants, elims: [] }); S.cards = { ...P.live.S.cards };
  seen = drawKey(); onChange();
}
function stillBanner(){
  return `<div class="rb-prac rb-still"><b>${P.year} ${esc(P.se.what)}</b><span>The numbers and wrestlers from that night. The eliminations weren't recorded${canWrite ? '; record them as you rewatch it and this year gets its full result and a replay.' : '.'}</span>
    ${canWrite ? `<button type="button" class="rbtn gold" data-act="prec">Record the ${P.year} Rumble</button>` : ''}</div>`;
}
// The board as it stood after the first i steps.
function frame(){
  const R = P.replay, s = clean({ season: P.year, nums: R.full.nums, entrants: {}, elims: [] });
  s.cards = { ...P.live.S.cards };
  for (const st of R.steps.slice(0, R.i)) { if (st.t === 'e') s.entrants[st.n] = R.full.entrants[st.n]; else s.elims.push(st.n); }
  S = s;
}
function schedule(){
  const R = P && P.replay; if (!R) return;
  clearTimeout(R.timer);
  if (!R.playing || R.i >= R.steps.length) { R.playing = false; return; }
  R.timer = setTimeout(() => step(1, true), (R.i === 0 ? 800 : REPLAY_MS[R.steps[R.i - 1].t]) / R.speed);
}
function step(d, animate){
  const R = P && P.replay; if (!R) return;
  const i = Math.max(0, Math.min(R.steps.length, R.i + d)); if (i === R.i) { schedule(); return; }
  R.i = i; frame();
  const st = R.steps[i - 1];
  if (d > 0 && animate && st) {
    if (st.t === 'x') markOut(st.n);
    else if (R.speed === 1) startEntry(st.n); else entered[st.n] = Date.now();
  }
  onChange(); schedule();
}
function replayAct(act, a){
  const R = P && P.replay; if (!R) return false;
  if (act === 'rplay') { if (R.i >= R.steps.length) { R.i = 0; frame(); } R.playing = true; onChange(); schedule(); }
  else if (act === 'rpause') { R.playing = false; clearTimeout(R.timer); onChange(); }
  else if (act === 'rrestart') { R.i = 0; frame(); onChange(); schedule(); }
  else if (act === 'rback') { R.playing = false; clearTimeout(R.timer); step(-1); }
  else if (act === 'rfwd') { R.playing = false; clearTimeout(R.timer); step(1, true); }
  else if (act === 'rend') { R.playing = false; clearTimeout(R.timer); R.i = R.steps.length; frame(); onChange(); }
  else if (act === 'rspeed') { R.speed = +a.dataset.speed || 1; onChange(); schedule(); }
  else if (act === 'rleave') { clearTimeout(R.timer); P.replay = null; leavePractice(); }
  else if (act === 'rjump') { const t = document.querySelector(`.rb-board [data-rn="${a.dataset.n}"]`); if (t) t.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
  else return false;
  return true;
}
function replayBanner(){
  const R = P.replay, ins = R.steps.slice(0, R.i).filter(s => s.t === 'e').length, outs = R.i - ins, done = R.i >= R.steps.length;
  const st = standings(), last = R.steps[R.i - 1];
  const what = !R.i ? 'Ready' : done ? (st.winner ? `#${st.winner} ${esc(entrant(st.winner))} wins it` : 'Final') : last.t === 'e' ? `#${last.n} ${esc(entrant(last.n))} comes in` : `#${last.n} ${esc(entrant(last.n))} is out`;
  const jump = R.i && !done ? ` role="button" tabindex="0" data-act="rjump" data-n="${last.n}" title="Show #${last.n}"` : '';
  return `<div class="rb-prac rb-replay${R.playing || (R.i && !done) ? ' going' : ''}"><b>${P.year} ${esc(P.se.what)}</b><span${jump}>${what} · ${ins} of ${TOTAL} in · ${outs} out</span>
    <span class="rb-rc" role="group" aria-label="Replay controls">
      <button type="button" class="rbtn" data-act="rrestart" aria-label="Start over" title="Start over">⏮</button>
      <button type="button" class="rbtn" data-act="rback" aria-label="Step back" title="Step back"${R.i ? '' : ' disabled'}>◀</button>
      ${R.playing ? '<button type="button" class="rbtn gold" data-act="rpause">Pause</button>' : `<button type="button" class="rbtn gold" data-act="rplay">${done ? '▶ Watch the Rumble' : 'Play'}</button>`}
      <button type="button" class="rbtn" data-act="rfwd" aria-label="Step forward" title="Step forward"${done ? ' disabled' : ''}>▶</button>
      <button type="button" class="rbtn" data-act="rend" aria-label="Skip to the end" title="Skip to the end"${done ? ' disabled' : ''}>⏭</button>
      ${SPEEDS.map(x => `<button type="button" class="rbtn rb-sp" data-act="rspeed" data-speed="${x}" aria-pressed="${R.speed === x}">${x}×</button>`).join('')}
    </span>
    ${canWrite ? `<button type="button" class="rbtn" data-act="prec">Edit the ${P.year} run</button>` : ''}
    <span class="rb-prog" aria-hidden="true"><i style="width:${(R.i / R.steps.length * 100).toFixed(1)}%"></i></span></div>`;
}
// Every viewer of the preview reads the owner's runs from the database; finished ones
// are the record of their year.
function watchResults(){
  if (!dbRoot) return;
  for (const se of PRACTICE) dbRoot.doc('lottery/practice-' + se.year).onSnapshot(snap => {
    const d = snap.exists ? snap.data() : null, had = !!result(se.year);
    RES[se.year] = d && +d.season === se.year ? d : null;
    if (P && P.still && P.year === se.year && result(se.year)) { replay(se.year, true); return; }
    if (!!result(se.year) !== had || RES[se.year]) onChange();
  }, () => {});
}

function practiceBar(){
  if (!canWrite || (P && P.replay)) return '';
  return '';
}
// Recording a past year while rewatching it: the wrestlers are known already, so one tap
// brings in the next number and the X on a wrestler puts them out. The replay plays
// these back in the order they were tapped.
const knownNames = () => { const r = result(P.year); return { ...(P.se.entrants || {}), ...((r && r.entrants) || {}) }; };
const nextIn = () => { const names = knownNames(); return Object.keys(S.nums).map(Number).sort((a, b) => a - b).find(n => !S.entrants[n] && String(names[n] || '').trim()); };
const lastIn = () => { let best = null; for (const [n, t] of Object.entries(S.at.e)) if (S.entrants[n] && !isOut(+n) && (!best || t > S.at.e[best])) best = n; return best && +best; };
function practiceBanner(){
  if (!P || P.replay) return '';
  const st = standings(), real = P.se.order, done = st.picks.every(Boolean), same = done && st.picks.every((k, i) => k === real[i]);
  const nx = nextIn(), li = lastIn(), started = Object.keys(S.entrants).length || S.elims.length;
  return `<div class="rb-prac"><b>Recording · ${P.year} ${esc(P.se.what)}</b><span>Rewatch it and tap as it happens: the next entrant when they come out, the X on a wrestler when they're eliminated. Only the order counts, not the timing. Once it's finished, it's this year's result and replay. Nothing here touches the real ${esc(L.season)} lottery.</span>
    ${nx ? `<button type="button" class="rbtn gold" data-act="pnext">Next in: #${nx} ${esc(knownNames()[nx])}</button>` : ''}
    ${li ? `<button type="button" class="rbtn" data-act="punent" title="Take #${li} back out of the ring">Undo entry #${li}</button>` : ''}
    ${started ? `<button type="button" class="rbtn" data-act="predo">Start the order over</button>` : ''}
    <button type="button" class="rbtn" data-act="preal"${S.locked ? ' disabled' : ''}>Use the real ${P.year} numbers</button>
    <button type="button" class="rbtn gold" data-act="pdone">Done recording</button></div>
    <p class="rb-real">Real ${P.year} draft order: ${real.map((k, i) => `<b>${ordn(i + 1)}</b> ${esc(tname(team(k)))}`).join(' · ')}${done ? ` · <span class="${same ? 'ok' : 'no'}">${same ? 'Your Rumble matches it.' : "Your Rumble doesn't match it."}</span>` : ''}</p>`;
}

function html(){
  const done = assigned(), st = standings();
  const big = Object.keys(S.nums).some(n => +n > 30);
  const sizeSw = !P ? `<span class="rb-size" role="group" aria-label="Rumble size"><span>Rumble size</span>${SIZES.map(z => `<button type="button" data-act="size" data-size="${z}" aria-pressed="${TOTAL === z}"${(z === 30 && big && S.locked) || (S.locked && z !== TOTAL) ? ' disabled' : ''}>${z}-man</button>`).join('')}</span>` : '';
  const tools = editing ? `<div class="rb-tools">${sizeSw}
      <button type="button" class="rbtn" data-act="undo"${S.elims.length ? '' : ' disabled'}>Undo last elimination</button>
      ${S.locked ? `<span class="rb-lock">Numbers locked: draws, resets and team changes are off. Wrestlers and eliminations still work.</span>
      <button type="button" class="rbtn" data-act="unlock">Unlock numbers</button>` : `<button type="button" class="rbtn" data-act="undodraw"${S.draws.length ? '' : ' disabled'}>Undo last draw</button>
      <button type="button" class="rbtn" data-act="fill"${done < TOTAL ? '' : ' disabled'}>Draw the rest at random</button>
      <button type="button" class="rbtn" data-act="hand">Enter numbers by hand</button>
      <button type="button" class="rbtn" data-act="clearall">Reset numbers</button>
      <button type="button" class="rbtn gold" data-act="lock"${done ? '' : ' disabled'}>Lock numbers</button>`}</div>` : '';
  const RP = !!(P && P.replay), own = canWrite && !RP && !(P && P.still);
  return `${P ? '' : eventCd()}${RP ? replayBanner() : P && P.still ? stillBanner() : P ? practiceBanner() : countdown()}<div class="sh"><h2>${P ? `${P.year} Rumble numbers` : 'Royal Rumble numbers'}</h2><span class="rb-hd">${practiceBar()}
      <span class="rb-flow" role="group" aria-label="View"><button type="button" data-view="number" aria-pressed="${view === 'number'}">By number</button><button type="button" data-view="team" aria-pressed="${view === 'team'}">By team</button></span>
      ${own && done < TOTAL && !S.locked ? '<button type="button" class="rbtn gold" data-act="drawnext">Draw next number</button>' : ''}
      ${own && !editing && S.elims.length ? `<button type="button" class="rbtn" data-act="undo" title="Bring back #${S.elims[S.elims.length - 1]} ${esc(entrant(S.elims[S.elims.length - 1]) || '')}">Undo elimination</button>` : ''}
      ${own && !P ? `<button type="button" class="rbtn${editing ? ' gold' : ''}" data-act="edit">${editing ? 'Done editing' : 'Edit lottery'}</button>` : ''}</span></div>
    <p class="srcs rb-stat">${editing ? '' : 'Hover or tap a number to see who has won the Rumble from it. ★ = past wins. '}${done ? `${done} of ${TOTAL} numbers drawn${lastDrawn()} · ${S.elims.length} eliminated${st.winner ? ` · <b>#${st.winner} ${esc(entrant(st.winner) || '')} wins it</b>` : ''}` : `Numbers are drawn at the lottery: ${TEAMS.map(t => `${esc(tname(t))} ${t.balls}`).join(', ')} entries.`}${editing ? ` · Tap a number to set its team, wrestler or elimination.${status ? ` <b>${esc(status)}</b>` : ''}` : ''}${!live && !canWrite && !P ? ' · Last saved copy' : ''}</p>
    ${order()}${tools}${editor()}${board()}
    ${oddsEditor()}${handEditor()}${cardModal()}<div class="rb-tip" id="rb-tip" role="tooltip" hidden></div>`;
}
// The betting favorites and the declared list, right under the numbers.
const moreHtml = () => (P ? '' : favs() + declared());

// ---------- actions ----------
function setTeam(n, k){
  if (S.locked) { onChange(); return; }
  if (!k) { delete S.nums[n]; delete S.entrants[n]; S.elims = S.elims.filter(x => x !== n); S.draws = S.draws.filter(x => x !== n); }
  else S.nums[n] = k;
  changed();
}
// The next number comes out, counting down from 30: the highest number nobody holds yet goes to a team
// drawn at random from the entries still left (a team with 12 entries left is
// 12 times as likely as a team with 1). Same odds as "Draw the rest at random",
// one number at a time.
const pickRandom = n => crypto.getRandomValues(new Uint32Array(1))[0] % n;
const drawKey = () => S.draws.length + ':' + (S.draws[S.draws.length - 1] || '');
function lastDrawn(){
  const n = S.draws[S.draws.length - 1], t = n && S.nums[n] && team(S.nums[n]);
  return t && assigned() < TOTAL ? ` · last drawn: <b>#${n} to ${esc(tname(t))}</b>` : '';
}
function drawNext(){
  if (!canWrite || drawing || S.locked) return;
  const pool = [];
  for (const t of TEAMS) for (let i = numsFor(t.owner).length; i < t.balls; i++) pool.push(t.owner);
  const n = Array.from({ length: TOTAL }, (_, i) => TOTAL - i).find(x => !S.nums[x]);
  if (!n || !pool.length) return;
  const k = pool[pickRandom(pool.length)];
  S.nums[n] = k; S.draws.push(n); seen = drawKey();
  reveal(n, k, true); changed();
}
function undoDraw(){
  if (S.locked) return;
  const n = S.draws.pop(); if (!n) return;
  delete S.nums[n]; delete S.entrants[n]; S.elims = S.elims.filter(x => x !== n);
  seen = drawKey(); closeDraw(); changed();
}

// The reveal: number first, then the team names shuffle and land on the winner.
// It lives outside the section (which re-renders on every change) so the shuffle
// isn't cut off. Viewers watching live see the same reveal when the owner draws.
let seen = '', drawing = false, drawTimer = null;
function closeDraw(){ clearTimeout(drawTimer); drawing = false; const ov = document.getElementById('rb-draw'); if (ov) ov.remove(); }
function reveal(n, k, animate){
  closeDraw();
  const t = team(k); if (!t) return;
  const ov = document.createElement('div'); ov.id = 'rb-draw'; ov.className = 'rb-modal rb-draw';
  ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', `Number ${n} drawn`);
  const crestOf = x => { const s = tlogo(x); return s ? `<img src="${esc(s)}" alt="">` : ''; };
  const name = x => esc(via(x) ? x.holderTeam : x.team);
  ov.innerHTML = `<div class="rb-box rb-dbox" style="--tc:${colorOf(k)}">
    <div class="rb-dk">Number</div><div class="rb-dn num">${n}</div><div class="rb-dk">goes to</div>
    <div class="rb-dt" aria-live="polite"><span class="rb-dlg"></span><b></b></div><div class="rb-dv"></div>
    <p class="rb-dl"></p>
    <div class="rb-edb">${canWrite ? '<button type="button" class="rbtn gold" data-d="next" hidden>Draw next number</button>' : ''}<button type="button" class="rbtn" data-d="close">Close</button></div></div>`;
  document.body.appendChild(ov);
  const box = ov.querySelector('.rb-dbox'), nm = ov.querySelector('.rb-dt b'), lg = ov.querySelector('.rb-dlg');
  const show = x => { nm.innerHTML = name(x); lg.innerHTML = crestOf(x); box.style.setProperty('--tc', colorOf(x.owner)); };
  const land = () => {
    drawing = false; show(t); box.classList.add('won');
    ov.querySelector('.rb-dv').textContent = via(t) ? `via ${t.team}${/s$/i.test(t.team) ? '’' : '’s'} pick` : '';
    const left = TOTAL - assigned(), mine = numsFor(k).length;
    ov.querySelector('.rb-dl').textContent = `${mine} of ${t.balls} entries drawn · ${left ? `${left} number${left === 1 ? '' : 's'} left` : 'every number is drawn'}`;
    const nx = ov.querySelector('[data-d="next"]'); if (nx && left) { nx.hidden = false; nx.focus(); }
  };
  ov.addEventListener('click', e => {
    if (e.target.closest('[data-d="next"]')) drawNext();
    else if (e.target === ov || e.target.closest('[data-d="close"]')) closeDraw();
  });
  if (!animate || TEAMS.length < 2 || matchMedia('(prefers-reduced-motion: reduce)').matches) { land(); return; }
  // Shuffle through the teams that still had entries, slowing down, then land.
  const pool = TEAMS.filter(x => x.owner === k || numsFor(x.owner).length < x.balls);
  let i = pickRandom(pool.length), wait = 60; drawing = true;
  const step = () => {
    if (wait > 380) { land(); return; }
    i = (i + 1) % pool.length; show(pool[i]); wait *= 1.17;
    drawTimer = setTimeout(step, wait);
  };
  step();
}
if (!window.__rbDrawKey) { window.__rbDrawKey = 1; addEventListener('keydown', e => { if (e.key === 'Escape' && document.getElementById('rb-draw')) closeDraw(); }); }

function fillRandom(){
  if (S.locked) return;
  const pool = [];
  for (const t of TEAMS) for (let i = numsFor(t.owner).length; i < t.balls; i++) pool.push(t.owner);
  const open = Array.from({ length: TOTAL }, (_, i) => i + 1).filter(n => !S.nums[n]);
  for (const n of open) { if (!pool.length) break; S.nums[n] = pool.splice(pickRandom(pool.length), 1)[0]; }
  changed();
}
let armed = null;
function confirmTwice(btn, act, fn){
  if (armed === act) { armed = null; fn(); return; }
  armed = act; btn.textContent = 'Tap again to confirm'; btn.classList.add('red');
  setTimeout(() => { if (armed === act) { armed = null; onChange(); } }, 3000);
}
function onClick(e){
  const root = e.currentTarget, t = e.target;
  const wl = t.closest('[data-wr]'); if (wl) { cardOpen = wl.dataset.wr; onChange(); return; }
  const v = t.closest('[data-view]'); if (v) { view = v.dataset.view; onChange(); return; }
  const qx = t.closest('[data-qx]'); if (qx) { e.stopPropagation(); hideTip(); if (quickX()) eliminate(+qx.dataset.qx); return; }
  const tl0 = t.closest('[data-rn]'); if (tl0 && !editing) { if (tipFor === +tl0.dataset.rn) hideTip(); else showTip(tl0); return; }
  const tl = t.closest('[data-rn]'); if (tl && editing) { sel = +tl.dataset.rn; onChange(); const f = document.getElementById(S.nums[sel] ? 'rb-name' : 'rb-team'); f && f.focus(); return; }
  const ud = t.closest('[data-undeclare]'); if (ud && canWrite) { S.declared.splice(+ud.dataset.undeclare, 1); changed(); return; }
  if (t.closest('.rb-modal') && t.classList.contains('rb-modal')) { oddsOpen = false; handOpen = false; cardOpen = null; onChange(); return; }
  const a = t.closest('[data-act]'); if (!a) return;
  const act = a.dataset.act;
  if (act === 'cardclose') { cardOpen = null; onChange(); return; }
  if (replayAct(act, a)) return;
  if (act === 'prec' && canWrite && P) { practice(P.year); return; }
  if (!canWrite || (P && (P.replay || P.still))) return;
  if (act === 'edit') { editing = !editing; sel = null; onChange(); }
  else if (act === 'pleave') leavePractice();
  else if (act === 'pdone') showYear(P.year);
  else if (act === 'pnext') { const n = nextIn(); if (!n) return; S.entrants[n] = String(knownNames()[n]).trim(); S.at.e[n] = Date.now(); changed(); }   // no countdown: the X is ready at once
  else if (act === 'punent') { const n = lastIn(); if (!n) return; delete S.entrants[n]; delete S.at.e[n]; for (const m of [entering, entered]) delete m[n]; changed(); }
  else if (act === 'predo') confirmTwice(a, act, () => { saveBackup(); S.entrants = {}; S.elims = []; S.at = { e: {}, x: {} }; sel = null; resetFx(); changed(); });
  else if (act === 'preal') { if (!P || S.locked) return; S.nums = { ...P.se.nums }; S.entrants = {}; S.elims = []; S.at = { e: {}, x: {} }; S.draws = []; sel = null; closeDraw(); seen = drawKey(); changed(); }
  else if (act === 'auto') setAuto(!auto);
  else if (act === 'cdset') { cdEdit = true; onChange(); const f = document.getElementById('rb-when'); f && f.focus(); }
  else if (act === 'cdcancel') { cdEdit = false; onChange(); }
  else if (act === 'cdclear') { S.revealAt = null; cdEdit = false; changed(); }
  else if (act === 'done') { sel = null; onChange(); }
  else if (act === 'prev' || act === 'next') { sel = ((sel - 1 + (act === 'next' ? 1 : -1) + TOTAL) % TOTAL) + 1; onChange(); }
  else if (act === 'elim') { if (isOut(sel)) { S.elims = S.elims.filter(x => x !== sel); delete S.at.x[sel]; changed(); } else eliminate(sel); }
  else if (act === 'undo') undoElim();
  else if (act === 'size') {
    const z = +a.dataset.size; if (S.locked || z === TOTAL || !SIZES.includes(z)) return;
    // Going back to 30 takes numbers 31 and up back out (saved first, so Enter numbers by hand can restore them).
    const drop = () => { saveBackup(); for (const n of Object.keys(S.nums).map(Number).filter(n => n > z)) { delete S.nums[n]; delete S.entrants[n]; delete S.at.e[n]; delete S.at.x[n]; }
      S.elims = S.elims.filter(n => n <= z); S.draws = S.draws.filter(n => n <= z); };
    const go = () => { if (z < TOTAL) drop(); applySize(z); S.size = TOTAL; sel = null; closeDraw(); changed(); };
    if (z < TOTAL && Object.keys(S.nums).some(n => +n > z)) confirmTwice(a, act, go); else go();
  }
  else if (act === 'lock') { S.locked = true; handOpen = false; setAuto(false); closeDraw(); changed(); }
  else if (act === 'unlock') confirmTwice(a, act, () => { S.locked = false; changed(); });
  else if (S.locked && /^(drawnext|undodraw|fill|clearall|hand|hrestore|auto)$/.test(act)) onChange();
  else if (act === 'drawnext') drawNext();
  else if (act === 'undodraw') confirmTwice(a, act, undoDraw);
  else if (act === 'fill') confirmTwice(a, act, fillRandom);
  else if (act === 'clearall') confirmTwice(a, act, () => { saveBackup(); S.nums = {}; S.entrants = {}; S.elims = []; S.draws = []; sel = null; closeDraw(); changed(); });
  else if (act === 'hand') { handOpen = true; handVals = {}; onChange(); const f = document.querySelector('#rb-hand .hn'); f && f.focus(); }
  else if (act === 'hclose') { handOpen = false; handVals = {}; onChange(); }
  else if (act === 'hrestore') confirmTwice(a, act, () => { const b = backup(); if (!b) return; saveBackup(); const r = clean({ ...S, ...b }); S.nums = r.nums; S.entrants = r.entrants; S.elims = r.elims; S.draws = r.draws; sel = null; handOpen = false; changed(); });
  else if (act === 'odds') { oddsOpen = true; onChange(); }
  else if (act === 'oclose') { oddsOpen = false; onChange(); }
  else if (act === 'oadd') { const box = root.querySelector('.rb-ors'); box.insertAdjacentHTML('beforeend', '<div class="rb-or"><input type="text" class="on" maxlength="60" placeholder="Wrestler"><input type="text" class="oo num" maxlength="8" placeholder="+250"><button type="button" class="rbtn" data-act="odel" aria-label="Remove">×</button></div>'); box.lastElementChild.querySelector('input').focus(); }
  else if (act === 'odel') a.closest('.rb-or').remove();
  else if (act === 'oreset') { S.odds = null; oddsOpen = false; changed(); }
  else if (act === 'bioreset') { delete S.cards[norm(cardOpen)]; changed(); }
}
function onChangeEvt(e){
  if (e.target.id === 'rb-mode') { const v = e.target.value; e.target.blur(); setTimeout(() => { if (v) practice(+v); else leavePractice(); }); return; }
  if (!canWrite || !editing || !sel) return;
  if (e.target.id === 'rb-team') { const v = e.target.value; e.target.blur(); setTeam(sel, v); setTimeout(() => { const f = document.getElementById('rb-name'); f && !f.disabled && f.focus(); }); }
  else if (e.target.id === 'rb-name') { const v = e.target.value.trim().slice(0, 60), had = S.entrants[sel]; if (v) S.entrants[sel] = v; else delete S.entrants[sel];
    if (v && !had) S.at.e[sel] = Date.now(); else if (!v) delete S.at.e[sel];
    if (v && !had && S.nums[sel]) startEntry(sel); changed(); }
}
function onSubmit(e){
  const f = e.target.closest('[data-form]'); if (!f || !canWrite) return;
  e.preventDefault();
  if (f.dataset.form === 'reveal') {
    const v = document.getElementById('rb-when').value, t = Date.parse(v);
    if (!isNaN(t)) { S.revealAt = new Date(t).toISOString(); cdEdit = false; changed(); }
  } else if (f.dataset.form === 'declare') {
    const v = document.getElementById('rb-dname').value.trim().slice(0, 60);
    if (v && !S.declared.some(x => norm(x) === norm(v))) { S.declared.push(v); changed(); }
  } else if (f.dataset.form === 'bio') {
    const v = document.getElementById('rb-bio').value.trim().slice(0, 400);
    if (v) S.cards[norm(cardOpen)] = v; else delete S.cards[norm(cardOpen)];
    changed();
  } else if (f.dataset.form === 'hand') { saveHand(f);
  } else if (f.dataset.form === 'odds') {
    const list = [], err = document.getElementById('rb-oerr');
    for (const r of f.querySelectorAll('.rb-or')) {
      const n = r.querySelector('.on').value.trim(), o = r.querySelector('.oo').value.trim();
      if (!n && !o) continue;
      const d = parseOdds(o);
      if (!n || !d) { err.textContent = `Check ${n || 'the row with ' + o}: odds look like +250 or -150.`; err.hidden = false; return; }
      list.push([n, Math.round(d * 1000) / 1000]);
    }
    if (!list.length) { err.textContent = 'Add at least one wrestler.'; err.hidden = false; return; }
    list.sort((a, b) => a[1] - b[1]);
    S.odds = { list, src: document.getElementById('rb-osrc').value.trim().slice(0, 40), date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) };
    oddsOpen = false; changed();
  }
}
function onKey(e){
  if (e.key === 'Escape' && (oddsOpen || handOpen || cardOpen)) { oddsOpen = false; handOpen = false; cardOpen = null; onChange(); return; }
  const wl = e.target.closest && e.target.closest('[data-wr]');
  if (wl && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); cardOpen = wl.dataset.wr; onChange(); }
  if (e.target.id === 'rb-name' && e.key === 'Enter') { e.preventDefault(); e.target.blur(); }
}

function init(o){
  ({ L, owner, logoSrc, esc, onChange } = o); PRACTICE = o.practice || [];
  applySize(30);
  S = clean(window.LOTTERY_LIVE && String(window.LOTTERY_LIVE.season) === String(L.season) ? window.LOTTERY_LIVE : null);
  seen = drawKey(); loadAuto();
  // The live record, when this view can reach the site's database.
  (async () => {
    if (!window.claude || typeof window.claude.use !== 'function') return;
    const db = await window.claude.use('db'); if (!db) return;
    dbRoot = db; dbRef = db.doc('lottery/live'); watchResults();
    let first = true;
    dbRef.onSnapshot(snap => {
      live = true;
      if (snap.exists && !snap.metadata.hasPendingWrites && P) { const d = snap.data(); if (String(d.season) === String(L.season)) { withLive(() => { S = clean(d); }); onChange(); } first = false; return; }
      if (snap.exists && !snap.metadata.hasPendingWrites) { const d = snap.data(); if (String(d.season) === String(L.season)) {
        const before = S.draws.length, old = S; S = clean(d); if (!first) animateDiff(old, S); onChange();
        // A new number came out while this page was open: show the reveal here too.
        if (first) seen = drawKey();
        else if (drawKey() !== seen) { seen = drawKey(); if (S.draws.length > before) { const n = S.draws[S.draws.length - 1]; reveal(n, S.nums[n], true); } else closeDraw(); }
      } }
      first = false;
    }, () => {});
    const user = await window.claude.use('user');
    canWrite = !!(user && await user.isOwner());
    keepAwake();
    onChange();
  })();
}
function bind(root){
  if (root.dataset.rumble) return; root.dataset.rumble = '1';
  // Mouse hover shows it; a tap (touch or pen) toggles it in onClick instead.
  root.addEventListener('pointerover', e => { if (e.pointerType !== 'mouse') return; const tl = e.target.closest('[data-rn]'); if (tl && tipFor !== +tl.dataset.rn) showTip(tl); });
  root.addEventListener('pointerout', e => { if (e.pointerType !== 'mouse') return; const tl = e.target.closest('[data-rn]'); if (tl && !tl.contains(e.relatedTarget)) hideTip(); });
  root.addEventListener('focusin', e => { const tl = e.target.closest('[data-rn]'); if (tl && tl.matches(':focus-visible')) showTip(tl); });
  root.addEventListener('focusout', e => { if (e.target.closest('[data-rn]')) hideTip(); });
  // Keep the tip next to its number when the page scrolls.
  if (!window.__rbTipScroll) { window.__rbTipScroll = 1; addEventListener('scroll', () => { if (tipFor) { const el = document.querySelector(`[data-rn="${tipFor}"]`); el ? showTip(el) : hideTip(); } }, { passive: true }); }
  document.addEventListener('click', e => { if (tipFor && !e.target.closest('[data-rn]')) hideTip(); });
  root.addEventListener('click', onClick); root.addEventListener('change', onChangeEvt);
  // Keep what's typed in the hand-entry form when a save or a live update redraws the section.
  root.addEventListener('input', e => { if (e.target.classList.contains('hn')) handVals[e.target.dataset.k] = e.target.value; });
  root.addEventListener('submit', onSubmit); root.addEventListener('keydown', onKey);
}
window.RumbleUI = { size: () => withLive(() => TOTAL), balls: k => withLive(() => { const t = team(k); return t ? t.balls : 0; }), init, bind, html, moreHtml, practice, replay, result, view: showYear, leave: () => leavePractice(), year: () => (P ? P.year : null), canWrite: () => canWrite,
  replaying: () => !!(P && P.replay),
  numsFor: k => withLive(() => numsFor(k)), elims: () => withLive(() => S.elims), entrant: n => withLive(() => entrant(n)), standings: () => withLive(() => standings()) };
})();
