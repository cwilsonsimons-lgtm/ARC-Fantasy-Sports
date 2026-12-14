// The Royal Rumble ticker: a TV-style crawl along the bottom of the screen while the
// match is on (someone has entered and there's no winner yet). Who's in the ring, how
// many are left, who's next, the last one in and out, the iron man, each team's
// survivors, the draft order so far and number history. Tapping it goes to the
// Lottery page's Rumble board.
//
// On the Lottery page, rumble-ui.js drives it (practice runs included). Every other
// page follows the real lottery live from the site's database (lottery/live), so it
// only shows there for viewers of the claude.ai preview.
(function(){
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ordn = n => n + (['th', 'st', 'nd', 'rd'][(n % 100 - 20) % 10] || ['th', 'st', 'nd', 'rd'][n % 100] || 'th');

const css = `
#rb-ticker{position:fixed;left:0;right:0;bottom:0;z-index:55;display:flex;align-items:stretch;height:42px;background:#05070D;border-top:2px solid #E0322B;box-shadow:0 -6px 24px rgba(0,0,0,.6);font:600 14px var(--f-head);color:var(--ink);text-decoration:none;cursor:pointer}
#rb-ticker .tk-l{flex:none;display:flex;align-items:center;padding:0 14px;background:#E0322B;color:#fff;font:700 13px var(--f-head);letter-spacing:1.5px;text-transform:uppercase;white-space:nowrap}
#rb-ticker .tk-w{flex:1;overflow:hidden;position:relative;mask-image:linear-gradient(90deg,transparent,#000 24px,#000 calc(100% - 24px),transparent)}
#rb-ticker .tk-t{display:flex;width:max-content;height:100%;align-items:center;animation:tkcrawl 40s linear infinite}
#rb-ticker:hover .tk-t{animation-play-state:paused}
#rb-ticker .tk-c{display:flex;align-items:center;white-space:nowrap;padding-left:20px}
#rb-ticker .tk-i em{font-style:normal;color:var(--gold);text-transform:uppercase;letter-spacing:1px;margin-right:6px}
#rb-ticker .tk-i b{color:#fff} #rb-ticker .tk-i i{font-style:normal;color:var(--ink-2)}
#rb-ticker .tk-lg{display:inline-block;width:24px;height:24px;object-fit:contain;vertical-align:middle;margin:0 1px 0 5px}
#rb-ticker .tk-s{color:#E0322B;margin:0 16px;font-size:11px}
@keyframes tkcrawl{from{transform:translateX(0)}to{transform:translateX(-50%)}}
body.has-ticker{padding-bottom:42px}
@media (max-width:560px){#rb-ticker{height:38px;font-size:13px}#rb-ticker .tk-l{padding:0 10px;font-size:11px;letter-spacing:1px}#rb-ticker .tk-lg{width:21px;height:21px}body.has-ticker{padding-bottom:38px}}
@media (prefers-reduced-motion:reduce){#rb-ticker .tk-t{animation:none}#rb-ticker .tk-w{overflow-x:auto}#rb-ticker .tk-c+.tk-c{display:none}}`;
function addCss(){ if (document.getElementById('rb-ticker-css')) return; const s = document.createElement('style'); s.id = 'rb-ticker-css'; s.textContent = css; document.head.appendChild(s); }

// st = { nums: {n: key}, entrants: {n: name}, elims: [n...] }; teams = [{ owner, balls }];
// name(key) and logo(key) describe the team holding a number; winsAt(n) = past Rumble wins.
function items(st, teams, name, logo, winsAt){
  const nums = st.nums || {}, ent = n => String((st.entrants || {})[n] || '').trim(), elims = st.elims || [], out = n => elims.includes(n);
  const drawn = Object.keys(nums).map(Number).sort((a, b) => a - b), total = teams.reduce((t, x) => t + (x.balls || 0), 0) || drawn.length;
  const numsOf = k => drawn.filter(n => nums[n] === k);
  // Draft order: a team is out once all its entrants are; first out picks last.
  const N = teams.length, picks = Array(N).fill(null), gone = [];
  teams.forEach(t => { const ns = numsOf(t.owner); if (ns.length && ns.every(out)) gone.push({ k: t.owner, at: Math.max(...ns.map(n => elims.indexOf(n))) }); });
  gone.sort((a, b) => a.at - b.at).forEach((o, i) => { picks[N - 1 - i] = o.k; });
  // "#4 [logo], Rey Mysterio": the number, the logo of the team holding it (its name
  // when there's no logo), then the wrestler.
  const num = n => { const lg = logo(nums[n]), nm = name(nums[n]);
    return `<b>#${n}</b>${lg ? `<img class="tk-lg" src="${esc(lg)}" alt="${esc(nm)}" title="${esc(nm)}">` : ` <i>(${esc(nm)})</i>`}`; };
  const who = n => `${num(n)}, <b>${esc(ent(n))}</b>`;
  const inRing = drawn.filter(n => ent(n) && !out(n)), toCome = drawn.filter(n => !ent(n));
  const L = [];
  L.push(`<em>In the ring (${inRing.length})</em> ${inRing.map(who).join(' · ') || 'nobody'}`);
  L.push(`<em>Entrants left</em> <b>${toCome.length}</b> still to come`);
  if (toCome.length) L.push(`<em>Next in</em> ${num(toCome[0])}`);
  const lastIn = drawn.filter(n => ent(n)).pop(); if (lastIn) L.push(`<em>Last in</em> ${who(lastIn)}`);
  const lastOut = elims[elims.length - 1]; if (lastOut) L.push(`<em>Last eliminated</em> ${who(lastOut)} · ${elims.length} of ${total} gone`);
  if (inRing.length > 1) L.push(`<em>Iron man</em> ${who(inRing[0])} · in since number ${inRing[0]}`);
  for (const t of teams) {
    const alive = numsOf(t.owner).filter(n => !out(n)), pk = picks.indexOf(t.owner);
    L.push(`<em>${esc(name(t.owner))}</em> ${pk >= 0 && !alive.length ? `out, picks ${ordn(pk + 1)}` : `${alive.filter(ent).length} in the ring, ${alive.filter(n => !ent(n)).length} to come`}`);
  }
  const set = picks.map((k, i) => (k ? `${ordn(i + 1)} ${esc(name(k))}` : '')).filter(Boolean);
  if (set.length) L.push(`<em>Draft order so far</em> ${set.join(' · ')}`);
  if (winsAt) for (const n of inRing) { const w = winsAt(n); if (w.length) L.push(`<em>History</em> Number ${n} has produced ${w.length} Rumble winner${w.length > 1 ? 's' : ''}, last ${esc(w[w.length - 1][2])} in ${w[w.length - 1][0]}`); }
  return L;
}
// On if someone has entered at a drawn number and there's no winner yet.
function underway(st){
  const nums = st.nums || {}, ent = st.entrants || {}, elims = st.elims || [];
  const drawn = Object.keys(nums).map(Number), entered = drawn.filter(n => String(ent[n] || '').trim());
  if (!entered.length) return false;
  const alive = drawn.filter(n => !elims.includes(n));
  return !(drawn.length > 1 && alive.length === 1);
}

// Lottery page: scroll to the board. Elsewhere: go to the Lottery page.
const onLottery = () => !!document.getElementById('rumble');
function show(label, list){
  addCss();
  const body = list.map(x => `<span class="tk-i">${x}</span>`).join('<span class="tk-s" aria-hidden="true">◆</span>');
  let el = document.getElementById('rb-ticker');
  if (!el) {
    el = document.createElement('a'); el.id = 'rb-ticker'; el.href = 'lottery.html#rumble';
    el.setAttribute('aria-label', 'Royal Rumble ticker. Go to the Rumble board on the Lottery page');
    el.innerHTML = `<span class="tk-l"></span><div class="tk-w" role="marquee"><div class="tk-t"></div></div>`;
    el.addEventListener('click', e => { const r = document.getElementById('rumble'); if (r) { e.preventDefault(); r.scrollIntoView({ behavior: 'smooth', block: 'start' }); } });
    document.body.appendChild(el); document.body.classList.add('has-ticker');
  }
  el.querySelector('.tk-l').textContent = label;
  if (el.dataset.body !== body) fill(el, body);
}
// New text keeps the crawl's place instead of jumping back to the start.
function fill(el, body){
  const t = el.querySelector('.tk-t'), a = t.getAnimations ? t.getAnimations()[0] : null;
  const dur0 = parseFloat(t.style.animationDuration) || 0;
  const frac = a && dur0 && a.currentTime != null ? (a.currentTime / 1000 % dur0) / dur0 : 0;
  el.dataset.body = body;
  t.innerHTML = `<span class="tk-c">${body}<span class="tk-s" aria-hidden="true">◆</span></span><span class="tk-c" aria-hidden="true">${body}<span class="tk-s">◆</span></span>`;
  const w = t.firstElementChild.offsetWidth || 1000, dur = Math.max(30, w / 50);
  t.style.animationDuration = dur + 's'; t.style.animationDelay = -(frac * dur) + 's';
}
function hide(){ const el = document.getElementById('rb-ticker'); if (el) el.remove(); document.body.classList.remove('has-ticker'); }
window.RumbleTicker = { items, underway, show, hide };

// ---------- every page but the Lottery page ----------
async function follow(){
  if (onLottery() || window.RumbleUI) return;
  const D = window.RECORDS, L = D && D.lottery;
  if (!L || !L.entries || !window.claude || typeof window.claude.use !== 'function') return;
  const db = await window.claude.use('db'); if (!db) return;
  const HAND = window.RECORDS_ART || {}, owner = id => (D.owners || {})[id] || {};
  const logoOf = id => (HAND.logos || {})[owner(id).name] || owner(id).logo || null;
  const T = Object.fromEntries(L.entries.map(t => [t.owner, t]));
  const via = t => t && t.holder && t.holder !== t.owner;
  const name = k => { const t = T[k]; return !t ? '' : via(t) ? `${t.holderTeam} (via ${t.team})` : t.team; };
  const logo = k => { const t = T[k]; return t ? logoOf(via(t) ? t.holder : t.owner) : null; };
  const R = window.RUMBLE, winsAt = R && R.wins ? n => R.wins.filter(w => w[1] === n) : null;
  db.doc('lottery/live').onSnapshot(snap => {
    if (!snap.exists) { hide(); return; }
    const d = snap.data();
    if (String(d.season) !== String(L.season) || !underway(d)) { hide(); return; }
    show('Royal Rumble live', items(d, L.entries, name, logo, winsAt));
  }, () => {});
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', follow); else follow();
})();
