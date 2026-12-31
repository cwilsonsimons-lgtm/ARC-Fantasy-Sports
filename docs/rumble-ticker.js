// The Royal Rumble ticker, on every page but the Lottery page (that page is the full
// board). While the match is on, a crawl along the bottom lists every number:
// "#4 [logo], Rey Mysterio" once the wrestler is in, just "#4 [logo]" before, greyed
// out once eliminated. Above it, a "Next in" box shows the next number and the team
// that holds it; when that entrant is named, the box counts down 3, 2, 1 and reveals
// the name, which stays up for 15 seconds (less when the next one is already waiting).
// A big favorite's reveal goes gold, with a light sweep and sparks. A team's last
// entrant gets a red "Last entrant" tag. An elimination pops up beside it for a few
// seconds: the wrestler, then where their team stands. When that was the team's last
// wrestler, its pick is official: the box turns gold with the pick, and the draft
// order on the right of the bar fills in. Tapping any of it goes to the Rumble board.
//
// Before and after the match (from the champion being crowned until a week after the Rumble)
// the crawl sits under the site header instead, listing every lottery number (see startPre).
//
// It follows the lottery live from the site's database (lottery/live), so it only
// shows for viewers of the claude.ai preview. The site owner also sees their own
// practice runs (lottery/practice-<year>, touched in the last 3 hours).
(function(){
if (document.getElementById('rumble')) return;            // the Lottery page has the board itself
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const COUNT = 3, HOLD_MS = 15000, QUICK_MS = 3000, FAV_FLASH_MS = 3000, ELIM_NAME_MS = 3000, ELIM_TEAM_MS = 6000, ELIM_OFFICIAL_MS = 5000, NEW_PICK_MS = 8000, AFTER_MS = 60000, FRESH_MS = 3 * 3600e3, FINAL_MS = 12 * 3600e3, HREF = 'lottery.html#rumble';

const css = `
#rb-tk{position:fixed;left:0;right:0;bottom:0;z-index:55;pointer-events:none;font-family:var(--f-head);color:var(--ink,#F2F5FA)}
#rb-tk a{color:inherit;text-decoration:none;pointer-events:auto}
#rb-tk .tk-row{display:flex;gap:8px;align-items:flex-end;padding:0 8px 8px}
#rb-tk .tk-box{display:flex;align-items:center;gap:8px;min-width:0;max-width:340px;height:50px;padding:0 12px 0 0;border-radius:8px;background:#05070D;border:2px solid var(--gold,#F7C948);box-shadow:0 8px 24px rgba(0,0,0,.6);overflow:hidden}
#rb-tk .tk-box[hidden]{display:none}
#rb-tk .tk-sh{display:none}
#rb-tk .tk-tag{align-self:stretch;display:flex;align-items:center;padding:0 10px;background:var(--gold,#F7C948);color:#1A0500;font:700 11px var(--f-head);letter-spacing:1.2px;text-transform:uppercase;white-space:nowrap}
#rb-tk .tk-box b{font:700 17px var(--f-head);color:#fff;white-space:nowrap}
#rb-tk .tk-box .tk-n{font-family:var(--f-pixel,monospace);font-size:12px;color:var(--gold,#F7C948)}
#rb-tk .tk-box img{width:32px;height:32px;object-fit:contain;flex:none}
#rb-tk .tk-box .tk-tm,#rb-tk .tk-box .tk-tf{font-size:14px;color:var(--ink-2,#9AA6BA);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
#rb-tk .tk-box .tk-nm{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0;animation:tkpop .5s cubic-bezier(.2,1.6,.4,1)}
#rb-tk .tk-cd{font:700 30px var(--f-display,Impact);color:#FF4A3C;width:30px;text-align:center;animation:tkpop .45s cubic-bezier(.2,1.6,.4,1)}
#rb-tk .tk-box.on{border-color:#FF4A3C;box-shadow:0 0 22px rgba(255,74,60,.55)}
#rb-tk .tk-box.on .tk-tag{background:#FF4A3C;color:#fff}
#rb-tk .tk-x{border-color:#E0322B;animation:tkin .35s ease-out}
#rb-tk .tk-x .tk-tag{background:#E0322B;color:#fff}
#rb-tk .tk-x img{filter:grayscale(1)}
#rb-tk .tk-x b{color:#B8C0CC}
#rb-tk .tk-x.team img{filter:none}
#rb-tk .tk-st{font-size:15px;color:var(--ink,#F2F5FA);white-space:nowrap;animation:tkpop .45s cubic-bezier(.2,1.6,.4,1)}
#rb-tk .tk-x .tk-st b{color:#fff;font-size:17px}
/* A pick going official: the box turns gold. */
#rb-tk .tk-x.official{max-width:440px;border-color:#FFE27A;background:linear-gradient(90deg,#2A1E05,#05070D 75%);box-shadow:0 0 26px rgba(247,201,72,.7)}
#rb-tk .tk-x.official .tk-tag{background:linear-gradient(180deg,#FFE27A,var(--gold-2,#FF9F1C));color:#1A0500}
#rb-tk .tk-x.official .tk-st b{color:#FFE27A}
#rb-tk .tk-x.official .tk-tm{flex:0 1 auto;color:#fff}
/* The draft order, at the right end of the bar. */
#rb-ticker .tk-o{flex:none;display:flex;align-items:center;gap:8px;padding:0 12px;background:#0B1020;border-left:2px solid var(--gold,#F7C948)}
#rb-ticker .tk-o[hidden]{display:none}
#rb-ticker .tk-ol{font:700 11px var(--f-head);letter-spacing:1.2px;text-transform:uppercase;color:var(--gold,#F7C948);white-space:nowrap}
#rb-ticker .tk-os{display:inline-flex;align-items:center;gap:2px;border-radius:4px;padding:1px 2px}
#rb-ticker .tk-os small{font-size:10px;color:var(--ink-2,#9AA6BA)}
#rb-ticker .tk-os img{width:24px;height:24px;object-fit:contain}
#rb-ticker .tk-os i{display:inline-grid;place-items:center;width:22px;height:22px;border:1px dashed #34446A;border-radius:50%;font-style:normal;font-size:11px;color:#5F6B82}
#rb-ticker .tk-os .tk-tf{font-size:11px;color:var(--ink,#F2F5FA)}
#rb-ticker .tk-os.new{animation:tkslot .6s ease-in-out 8 alternate}
@keyframes tkslot{from{box-shadow:0 0 0 rgba(247,201,72,0);background:transparent}to{box-shadow:0 0 14px rgba(247,201,72,.9);background:rgba(247,201,72,.25)}}
#rb-tk .tk-box.last{border-color:#FF4A3C;box-shadow:0 0 18px rgba(255,74,60,.5)}
#rb-tk .tk-box.last .tk-tag{background:#E0322B;color:#fff}
#rb-tk .tk-box.on .tk-tag,#rb-tk .tk-box.last .tk-tag{flex-direction:column;justify-content:center;align-items:flex-start;line-height:1.1}
/* A big favorite's reveal: gold box, a light sweeping across, sparks; the bar flashes gold. */
#rb-tk .tk-box.fav{position:relative;border-color:#FFE27A;background:linear-gradient(90deg,#2A1E05,#05070D 70%);animation:tkfav 1.6s ease-out infinite alternate}
#rb-tk .tk-box.fav .tk-tag{flex-direction:column;justify-content:center;align-items:flex-start;line-height:1.1;background:linear-gradient(180deg,#FFE27A,var(--gold-2,#FF9F1C));color:#1A0500}
#rb-tk .tk-tag small{font-size:9px;letter-spacing:.5px}
#rb-tk .tk-box.fav b{color:#FFE27A;text-shadow:0 0 12px rgba(247,201,72,.8)}
#rb-tk .tk-shine{position:absolute;inset:0;pointer-events:none;background:linear-gradient(105deg,transparent 30%,rgba(255,240,180,.6) 48%,rgba(255,255,255,.85) 50%,rgba(255,240,180,.6) 52%,transparent 70%);transform:translateX(-110%);animation:tkshine 1.5s .15s ease-in-out 3 both}
@keyframes tkshine{to{transform:translateX(110%)}}
#rb-tk .tk-fx{position:absolute;left:70%;top:50%;pointer-events:none}
#rb-tk .tk-fx i{position:absolute;width:5px;height:5px;margin:-2.5px;border-radius:50%;background:#FFE27A;box-shadow:0 0 8px 2px rgba(247,201,72,.9);opacity:0;animation:tkspark 1.2s ease-out 2 both}
@keyframes tkspark{0%{opacity:1;transform:rotate(var(--a)) translateX(0) scale(1.4)}100%{opacity:0;transform:rotate(var(--a)) translateX(60px) scale(.3)}}
@keyframes tkfav{from{box-shadow:0 0 14px rgba(247,201,72,.5)}to{box-shadow:0 0 34px 6px rgba(247,201,72,.95)}}
#rb-ticker.favflash{border-top-color:#FFE27A;animation:tkbar .5s ease-in-out 6 alternate}
@keyframes tkbar{to{box-shadow:0 -6px 30px rgba(247,201,72,.75);background:#1E1604}}
#rb-ticker .tk-e.fav b:not(.tk-n){color:#FFE27A;text-shadow:0 0 10px rgba(247,201,72,.6)}
@keyframes tkpop{from{transform:scale(.3);opacity:0}to{transform:none;opacity:1}}
@keyframes tkin{from{transform:translateY(20px);opacity:0}to{transform:none;opacity:1}}
#rb-ticker{display:flex;align-items:stretch;height:42px;background:#05070D;border-top:2px solid #E0322B;box-shadow:0 -6px 24px rgba(0,0,0,.6);font:600 14px var(--f-head);cursor:pointer}
#rb-ticker .tk-l{flex:none;display:flex;align-items:center;padding:0 14px;background:#E0322B;color:#fff;font:700 13px var(--f-head);letter-spacing:1.5px;text-transform:uppercase;white-space:nowrap}
#rb-ticker .tk-w{flex:1;overflow:hidden;mask-image:linear-gradient(90deg,transparent,#000 24px,#000 calc(100% - 24px),transparent)}
#rb-ticker .tk-t{display:flex;width:max-content;height:100%;align-items:center;animation:tkcrawl 40s linear infinite}
#rb-ticker:hover .tk-t{animation-play-state:paused}
#rb-ticker .tk-c{display:flex;align-items:center;white-space:nowrap}
#rb-ticker .tk-e{display:inline-flex;align-items:center;gap:5px}
#rb-ticker .tk-e b{color:#fff} #rb-ticker .tk-e .tk-n{color:var(--gold,#F7C948)}
#rb-ticker .tk-e img{width:24px;height:24px;object-fit:contain}
#rb-ticker .tk-e .tk-tf{color:var(--ink-2,#9AA6BA)}
#rb-ticker .tk-e.out{filter:grayscale(1);opacity:.5}
/* The wrestler's head in front of the team logo, the way the board shows them. */
#rb-tk .tk-pl{position:relative;display:inline-flex;align-items:center;flex:none;padding-right:18px}
#rb-tk .tk-pl .tk-hd{position:absolute;right:0;bottom:-3px;width:30px;height:30px;border-radius:50%;background-color:#0B1020;background-repeat:no-repeat;border:2px solid #05070D;box-shadow:0 1px 4px rgba(0,0,0,.6)}
#rb-ticker .tk-e .tk-pl .tk-hd{width:27px;height:27px;bottom:-4px}
#rb-tk .tk-box .tk-pl{padding-right:24px} #rb-tk .tk-box .tk-pl .tk-hd{width:40px;height:40px;bottom:-6px}
#rb-tk .tk-x .tk-pl .tk-hd{filter:grayscale(1)}
#rb-ticker .tk-d{display:inline-block;width:2px;height:20px;margin:0 14px;background:#E0322B;border-radius:1px}
@keyframes tkcrawl{from{transform:translateX(0)}to{transform:translateX(-50%)}}
#rb-tk .tk-close{position:absolute;right:0;bottom:0;z-index:2;width:38px;height:42px;border:0;border-left:1px solid #1F2A40;background:#05070D;color:var(--ink-2,#9AA6BA);font:400 26px/1 system-ui,sans-serif;cursor:pointer;pointer-events:auto}
#rb-tk .tk-close:hover{color:#fff;background:#1A0A0A}
#rb-ticker{padding-right:38px}
#rb-tk-open{position:fixed;right:10px;bottom:10px;z-index:55;padding:7px 11px;border:1px solid #FF8A6B;border-radius:6px;background:#E0322B;color:#fff;font:700 11px var(--f-head);letter-spacing:1.2px;text-transform:uppercase;box-shadow:0 6px 18px rgba(0,0,0,.5);cursor:pointer}
body.has-ticker{padding-bottom:104px}
@media (max-width:560px){
  #rb-ticker{height:38px;font-size:13px}#rb-ticker .tk-l{padding:0 10px;font-size:11px;letter-spacing:1px}#rb-ticker .tk-e img{width:21px;height:21px}
  #rb-tk .tk-row{gap:6px;padding:0 6px 6px;flex-wrap:wrap-reverse}#rb-tk .tk-lt{display:none}#rb-tk .tk-sh{display:inline}
  #rb-tk .tk-box{flex:0 1 auto;max-width:none;height:46px;gap:6px;padding-right:8px}
  #rb-tk .tk-box b{font-size:15px}#rb-tk .tk-box img{width:26px;height:26px}#rb-tk .tk-box .tk-pl .tk-hd{width:34px;height:34px;bottom:-4px}#rb-ticker .tk-e .tk-pl .tk-hd{width:24px;height:24px}#rb-tk .tk-pl{padding-right:15px}#rb-tk .tk-tag{padding:0 7px;font-size:10px;letter-spacing:.8px}
  #rb-tk .tk-box .tk-tm{display:none}
  #rb-ticker .tk-o{gap:4px;padding:0 6px}#rb-ticker .tk-ol,#rb-ticker .tk-os.empty{display:none}#rb-ticker .tk-os img{width:20px;height:20px}
  #rb-tk .tk-close{width:34px;height:38px;font-size:24px}#rb-ticker{padding-right:34px}
  body.has-ticker{padding-bottom:96px}}
#rb-tk.tk-top{position:relative;left:auto;right:auto;bottom:auto;z-index:auto;pointer-events:auto}
#rb-tk.tk-top .tk-row{display:none}
#rb-tk.tk-top #rb-ticker{border-top:1px solid #E0322B;box-shadow:none}
@media (max-width:560px){#rb-tk.tk-top #rb-ticker{height:36px}#rb-tk.tk-top .tk-close{height:36px}}
@media (prefers-reduced-motion:reduce){#rb-ticker .tk-t{animation:none}#rb-ticker .tk-w{overflow-x:auto}#rb-ticker .tk-c+.tk-c{display:none}#rb-tk *{animation:none!important}}`;

// ---------- state ----------
// cur = what's on screen: { src, label, st: { nums, entrants, elims }, name(key), logo(key) }
let cur = null, prev = null, reveal = null, elimPop = null, timer = null;
const queue = [];
const ent = (st, n) => String((st.entrants || {})[n] || '').trim();
// A big favorite: the top of the odds, or at least a 15% chance (same rule as the
// Lottery page). Returns the chance to win in percent, or 0.
const norm = x => String(x || '').toLowerCase().replace(/^the\s+/, '').replace(/[^a-z0-9]/g, '');
const favsOf = st => (Array.isArray(st.favs) && (st.favs.length || st.teams) ? st.favs : st.odds && st.odds.list && st.odds.list.length ? st.odds.list : (window.RUMBLE && window.RUMBLE.favorites) || []);
// A practice run's favorites can be names only (no odds): every one counts, and this returns -1.
function bigFav(st, name){
  const k = norm(name), all = favsOf(st); if (!k || !all.length) return 0;
  const hit = all.find(f => norm(f[0]) === k); if (!hit) return 0;
  if (hit[1] == null) return -1;
  const list = all.filter(f => f[1] != null).sort((a, b) => a[1] - b[1]), p = 1 / hit[1];
  return list[0] === hit || p >= 0.15 ? Math.round(p * 100) : 0;
}
const drawnOf = st => Object.keys(st.nums || {}).map(Number).sort((a, b) => a - b);
// On once someone has entered and until one wrestler is left.
// Over: one wrestler left. A finished run keeps its ticker (the winner and the final
// draft order) for a while: a practice run while it's fresh, the real one for 12 hours.
function finished(st){
  const drawn = drawnOf(st), elims = st.elims || [];
  return drawn.length > 1 && drawn.some(n => ent(st, n)) && drawn.filter(n => !elims.includes(n)).length === 1;
}
const recent = (st, ms) => now() - Date.parse(st.updated || 0) < ms;
function underway(st){
  const drawn = drawnOf(st), elims = st.elims || [];
  if (!drawn.some(n => ent(st, n))) return false;
  return !(drawn.length > 1 && drawn.filter(n => !elims.includes(n)).length === 1);
}
const now = () => Date.now();
const ordn = n => n + (['th', 'st', 'nd', 'rd'][(n % 100 - 20) % 10] || ['th', 'st', 'nd', 'rd'][n % 100] || 'th');
// A team's standing: wrestlers still in the ring, entrants still to come, and once
// everyone is out, where it picks (the first team out picks last).
function teamNow(st, k){
  const drawn = drawnOf(st), elims = st.elims || [], nums = st.nums || {};
  const mine = drawn.filter(n => nums[n] === k), out = n => elims.includes(n);
  const inRing = mine.filter(n => ent(st, n) && !out(n)).length, toCome = mine.filter(n => !ent(st, n)).length;
  if (inRing || toCome) return { inRing, toCome };
  const keys = [...new Set(drawn.map(n => nums[n]))];
  const gone = keys.map(x => { const ns = drawn.filter(n => nums[n] === x); return ns.every(out) ? { x, at: Math.max(...ns.map(n => elims.indexOf(n))) } : null; })
    .filter(Boolean).sort((a, b) => a.at - b.at);
  return { inRing: 0, toCome: 0, pick: keys.length - gone.findIndex(g => g.x === k) };
}
// The draft order so far: picks[i] is the team with the (i+1)th pick, once it's official.
// A team's pick is official when all its wrestlers are out (the first team out picks
// last); when every team but one is out, the last one standing has the 1st pick.
function officialPicks(st){
  const drawn = drawnOf(st), elims = st.elims || [], nums = st.nums || {};
  const keys = [...new Set(drawn.map(n => nums[n]))], N = keys.length, picks = Array(N).fill(null);
  const gone = keys.map(x => { const ns = drawn.filter(n => nums[n] === x); return ns.length && ns.every(n => elims.includes(n)) ? { x, at: Math.max(...ns.map(n => elims.indexOf(n))) } : null; })
    .filter(Boolean).sort((a, b) => a.at - b.at);
  gone.forEach((g, i) => { picks[N - 1 - i] = g.x; });
  if (N > 1 && gone.length === N - 1) picks[0] = keys.find(x => !gone.some(g => g.x === x));
  return picks;
}
// Is n its team's last number to come (counting n itself, named or not)?
const lastOne = (st, n) => drawnOf(st).filter(x => st.nums[x] === st.nums[n] && (x === n || !ent(st, x))).length === 1;
const animating = () => !!(reveal || queue.length || (elimPop && now() - elimPop.t0 < elimPop.ms));
let endAt = 0;
const newPick = {};   // team -> when its pick became official (seen live)

function update(src, label, st, name, logo, keep){
  const fresh = !prev || prev.src !== src;
  const picks = officialPicks(st);
  if (fresh) { queue.length = 0; reveal = null; elimPop = null; endAt = 0; for (const k of Object.keys(newPick)) delete newPick[k]; }
  else {
    // Newly named entrants get the countdown, in number order; new eliminations pop up.
    for (const n of drawnOf(st)) if (ent(st, n) && !prev.ent[n] && !queue.includes(n) && !(reveal && reveal.n === n)) queue.push(n);
    const gone = (st.elims || []).filter(n => !prev.elims.includes(n));
    // Picks that just became official: the gold box, and the draft order slot lights up.
    const fresh1 = picks.map((k, i) => (k && prev.picks[i] !== k ? i : -1)).filter(i => i >= 0);
    fresh1.forEach(i => { newPick[picks[i]] = now(); });
    if (gone.length) {
      const n = gone[gone.length - 1], i = picks.indexOf((st.nums || {})[n]), first = picks[0] && fresh1.includes(0) && i !== 0 ? picks[0] : null;
      elimPop = { n, t0: now(), pick: i >= 0 && fresh1.includes(i) ? i + 1 : 0, first,
        ms: ELIM_NAME_MS + (i >= 0 && fresh1.includes(i) ? ELIM_OFFICIAL_MS : ELIM_TEAM_MS) + (first ? ELIM_OFFICIAL_MS : 0) };
    }
    if (prev.on && !underway(st)) { endAt = now(); setTimeout(render, AFTER_MS + 100); }
  }
  // A name taken back before its reveal comes off the queue.
  for (let i = queue.length - 1; i >= 0; i--) if (!ent(st, queue[i])) queue.splice(i, 1);
  if (reveal && !ent(st, reveal.n)) reveal = null;
  prev = { src, ent: Object.fromEntries(drawnOf(st).map(n => [n, ent(st, n)])), elims: [...(st.elims || [])], picks, on: underway(st) };
  cur = { src, label, st, name, logo, keep: keep || FRESH_MS };
  render();
}
function clear(){ cur = null; prev = null; queue.length = 0; reveal = null; elimPop = null; if (pre) return showPre(); render(); }

// ---------- before the match ----------
// Owner's request (2026-12-31): once this season's champion is crowned, the crawl runs under
// the site header (the league name and the banners) on every page, listing every lottery
// number and the team that holds it, from the saved copy (lottery-live.js). It stays until a
// week after the Rumble; once that copy has the wrestlers and eliminations, it shows those and
// the draft order too. While the match is on, the live ticker takes over at the bottom.
let pre = null;
function teamsOf(){
  const D = window.RECORDS, L = D.lottery, HAND = window.RECORDS_ART || {}, owner = id => (D.owners || {})[id] || {};
  const logoOf = id => (HAND.logos || {})[owner(id).name] || owner(id).logo || null;
  const T = Object.fromEntries(L.entries.map(t => [t.owner, t]));
  const via = t => t && t.holder && t.holder !== t.owner;
  return { name: k => { const t = T[k]; return !t ? '' : via(t) ? `${t.holderTeam} (via ${t.team})` : t.team; },
    logo: k => { const t = T[k]; return t ? logoOf(via(t) ? t.holder : t.owner) : null; } };
}
function showPre(){ if (!pre) return; const tm = teamsOf(); update('pre', pre.label, pre.st, tm.name, tm.logo, 0); }
function startPre(){
  const D = window.RECORDS, L = D && D.lottery;
  if (!L || !L.entries || !L.entries.length || !D.champions || !D.league) return;
  const ch = D.champions.find(c => c.season === D.league.season); if (!ch || !ch.done) return;
  const go = () => {
    const R = window.RUMBLE, LV = window.LOTTERY_LIVE; if (!R || !R.event || !LV) return;
    if (String(LV.season) !== String(L.season) || !Object.keys(LV.nums || {}).length) return;
    const at = Date.parse(R.event.at), until = at + 7 * 864e5; if (!(now() < until)) return;
    const day = new Date(at).toLocaleString('en-US', { timeZone: 'America/Chicago', month: 'short', day: 'numeric' });
    pre = { st: { season: LV.season, nums: LV.nums, entrants: LV.entrants || {}, elims: LV.elims || [], odds: LV.odds },
      label: now() < at ? `${L.season} Lottery · ${day}` : `${L.season} Lottery` };
    if (until - now() < 2 ** 31 - 1) setTimeout(() => { pre = null; if (cur && cur.src === 'pre') clear(); }, until - now());
    if (!cur) showPre();
  };
  const need = [!window.RUMBLE && 'rumble.js', !window.LOTTERY_LIVE && 'lottery-live.js'].filter(Boolean);
  if (!need.length) return go();
  let left = need.length;
  for (const f of need) { const sc = document.createElement('script'); sc.src = f; sc.async = true; sc.onload = () => { if (--left === 0) go(); }; document.head.appendChild(sc); }
}

// ---------- wrestler photos ----------
// The same pictures as the Rumble board: a past year's run shows each wrestler as they
// looked that year (rumble-past.js), otherwise the cartoon portrait or the head of the
// WWE render (rumble.js). Both are loaded only once the ticker has something to show.
let photosAsked = false;
function loadPhotos(){
  if (photosAsked) return; photosAsked = true;
  for (const f of ['rumble.js', 'rumble-past.js']) {
    if ((f === 'rumble.js' && window.RUMBLE) || (f === 'rumble-past.js' && window.RUMBLE_PAST)) continue;
    const sc = document.createElement('script'); sc.src = f; sc.async = true; sc.onload = () => { if (cur) render(); }; document.head.appendChild(sc);
  }
}
function headOf(st, w){
  const k = norm(w), P = window.RUMBLE_PAST, R = window.RUMBLE;
  const past = P && P.years && P.years[st.season] && Object.entries(P.years[st.season]).find(([n]) => norm(n) === k);
  if (past) { const i = past[1][0], c = P.cols, r = P.rows;
    return `background-image:url('${P.src}');background-size:${c * 100}% ${r * 100}%;background-position:${c > 1 ? (i % c) / (c - 1) * 100 : 0}% ${r > 1 ? Math.floor(i / c) / (r - 1) * 100 : 0}%`; }
  if (!R) return '';
  const pt = Object.entries(R.portraits || {}).find(([n]) => norm(n) === k);
  if (pt) return `background-image:url('${pt[1]}');background-size:cover;background-position:center top`;
  const S = R.renderSheet, names = Object.keys(R.renders || {}), i = names.findIndex(n => norm(n) === k);
  if (!S || i < 0) return '';
  const h = S.heads && S.heads[R.renders[names[i]]], [cw, ch] = S.cell || [330, 270];
  if (!h) return '';
  // Scaled in percent so the same cut fits any box size.
  const W = S.cols * cw, H = S.rows * ch, x = (i % S.cols) * cw + h[0], y = Math.floor(i / S.cols) * ch + h[1];
  return `background-image:url('${S.src}');background-size:${(W / h[2] * 100).toFixed(2)}% ${(H / h[2] * 100).toFixed(2)}%;background-position:${(x / (W - h[2]) * 100).toFixed(3)}% ${(y / (H - h[2]) * 100).toFixed(3)}%`;
}

// ---------- drawing ----------
function addCss(){ if (document.getElementById('rb-ticker-css')) return; const s = document.createElement('style'); s.id = 'rb-ticker-css'; s.textContent = css; document.head.appendChild(s); }
function root(){
  // Before and after the match it sits under the header; during it, along the bottom.
  const top = cur && cur.src === 'pre' ? document.querySelector('header.top') : null;
  let el = document.getElementById('rb-tk');
  if (el && el.dataset.top === (top ? '1' : '')) return el;
  if (el) { el.remove(); document.body.classList.remove('has-ticker'); }
  addCss(); loadPhotos();
  el = document.createElement('div'); el.id = 'rb-tk'; el.dataset.top = top ? '1' : '';
  el.innerHTML = `<div class="tk-row"><a class="tk-box tk-next" href="${HREF}" hidden></a><a class="tk-box tk-x" href="${HREF}" hidden></a></div>
    <a id="rb-ticker" href="${HREF}" aria-label="Royal Rumble ticker. Go to the Rumble board on the Lottery page"><span class="tk-l"></span><div class="tk-w" role="marquee"><div class="tk-t"></div></div><span class="tk-o" hidden></span></a>
    <button type="button" class="tk-close" aria-label="Hide the Rumble ticker" title="Hide the ticker">×</button>`;
  el.querySelector('.tk-close').addEventListener('click', e => { e.preventDefault(); setClosed(true); render(); });
  if (top) { el.classList.add('tk-top'); top.appendChild(el); }
  else { document.body.appendChild(el); document.body.classList.add('has-ticker'); }
  return el;
}
function hide(){ const el = document.getElementById('rb-tk'); if (el) el.remove(); pill(false); document.body.classList.remove('has-ticker'); clearInterval(timer); timer = null; }

// The X hides the ticker for this run (remembered on this device); a small tab in the
// corner brings it back.
const CLOSED_KEY = 'rb-ticker-closed', runId = () => (cur ? `${cur.src}:${cur.st.season}` : '');
function isClosed(){ try { return !!cur && localStorage.getItem(CLOSED_KEY) === runId(); } catch (e) { return false; } }
let closedHere = '';   // fallback when storage isn't available
function setClosed(on){ closedHere = on ? runId() : ''; try { on ? localStorage.setItem(CLOSED_KEY, runId()) : localStorage.removeItem(CLOSED_KEY); } catch (e) { /* this page only */ } }
function pill(on){
  let b = document.getElementById('rb-tk-open');
  if (!on) { if (b) b.remove(); return; }
  if (b) return;
  addCss();
  b = document.createElement('button'); b.type = 'button'; b.id = 'rb-tk-open'; b.textContent = 'Rumble ticker ▴';
  b.setAttribute('aria-label', 'Show the Rumble ticker');
  b.addEventListener('click', () => { setClosed(false); render(); });
  document.body.appendChild(b);
}

function render(){
  // On while the match is on, while something is animating, and for a minute after the end.
  if (!cur || !((cur.src === 'pre' && pre) || underway(cur.st) || animating() || (endAt && now() - endAt < AFTER_MS) || (finished(cur.st) && recent(cur.st, cur.keep)))) { hide(); return; }
  const { st, name, logo } = cur, t = now();
  // Move the reveal along: countdown, then the name for a moment, then the next one.
  if (reveal && t - reveal.t0 >= COUNT * 1000 + (queue.length ? QUICK_MS : HOLD_MS)) reveal = null;
  if (!reveal && queue.length) reveal = { n: queue.shift(), t0: t };
  if (elimPop && t - elimPop.t0 >= elimPop.ms) elimPop = null;
  const lit = Object.values(newPick).some(x => t - x < NEW_PICK_MS);
  // Hidden with the X: just the little tab to bring it back.
  if (isClosed() || closedHere === runId()) {
    clearInterval(timer); timer = null;
    const old = document.getElementById('rb-tk'); if (old) old.remove(); document.body.classList.remove('has-ticker');
    pill(true); return;
  }
  pill(false);
  const el = root();
  if ((animating() || lit) && !timer) timer = setInterval(render, 150);
  if (!(animating() || lit) && timer) { clearInterval(timer); timer = null; }

  const drawn = drawnOf(st), elims = st.elims || [], nums = st.nums || {};
  const hidden = new Set([...queue, ...(reveal && t - reveal.t0 < COUNT * 1000 ? [reveal.n] : [])]);
  // The team's logo, with the wrestler's head in front of it once they're revealed (w).
  const lg = (n, w) => { const s = logo(nums[n]), nm = name(nums[n]), h = w ? headOf(st, w) : '';
    const l = s ? `<img src="${esc(s)}" alt="${esc(nm)}" title="${esc(nm)}">` : `<span class="tk-tf">${esc(nm)}</span>`;
    return h ? `<span class="tk-pl">${l}<span class="tk-hd" aria-hidden="true" style="${h}"></span></span>` : l; };

  // The crawl: every number in order.
  el.querySelector('.tk-l').textContent = cur.label;
  const body = drawn.map(n => { const w = hidden.has(n) ? '' : ent(st, n);
    return `<span class="tk-e${elims.includes(n) ? ' out' : w && bigFav(st, w) ? ' fav' : ''}"><b class="tk-n">#${n}</b>${lg(n, w)}${w ? `<b>${esc(w)}</b>` : ''}</span>`; }).join('<span class="tk-d" aria-hidden="true"></span>');
  const bar = el.querySelector('#rb-ticker');
  if (bar.dataset.body !== body) fill(bar, body);

  // The draft order on the right, once a pick is official. Empty slots wait as "?".
  const picks = officialPicks(st), ob = bar.querySelector('.tk-o');
  const tl = k => { const s = logo(k), nm = name(k); return s ? `<img src="${esc(s)}" alt="${esc(nm)}" title="${esc(nm)}">` : `<span class="tk-tf">${esc(nm)}</span>`; };
  const ohtml = picks.some(Boolean) ? `<span class="tk-ol">Draft order</span>${picks.map((k, i) => `<span class="tk-os${k ? '' : ' empty'}${k && t - (newPick[k] || 0) < NEW_PICK_MS ? ' new' : ''}"><small>${ordn(i + 1)}</small>${k ? tl(k) : '<i>?</i>'}</span>`).join('')}` : '';
  if (ob.dataset.html !== ohtml) { ob.dataset.html = ohtml; ob.innerHTML = ohtml; }
  ob.hidden = !ohtml;

  // Next in: the number coming up and its team; on a reveal, the countdown then the name.
  const nx = el.querySelector('.tk-next');
  let html = '', key = '';
  let fav = 0, last = false;
  if (reveal) {
    const left = Math.ceil(COUNT - (t - reveal.t0) / 1000), n = reveal.n;
    fav = left > 0 ? 0 : bigFav(st, ent(st, n)); last = left > 0 && lastOne(st, n);
    key = left > 0 ? `cd${n}-${left}` : `in${n}${fav ? 'f' : ''}`;
    html = left > 0 ? `<span class="tk-tag">Entering${lastOne(st, n) ? '<small>Last entrant</small>' : ''}</span><b class="tk-n">#${n}</b>${lg(n)}<span class="tk-cd">${left}</span>`
      : fav ? `<span class="tk-tag">Favorite${fav > 0 ? `<small>${fav}% to win</small>` : ''}</span>${lg(n, ent(st, n))}<b class="tk-nm">${esc(ent(st, n))}</b><span class="tk-shine" aria-hidden="true"></span><span class="tk-fx" aria-hidden="true">${Array.from({ length: 12 }, (_, i) => `<i style="--a:${i * 30}deg"></i>`).join('')}</span>`
      : `<span class="tk-tag">#${n} is</span>${lg(n, ent(st, n))}<b class="tk-nm">${esc(ent(st, n))}</b>`;
    nx.classList.add('on');
  } else {
    // Once one wrestler is left, the box shows the winner instead of a next entrant.
    const alive = drawn.filter(x => !elims.includes(x)), won = drawn.length > 1 && alive.length === 1 ? alive[0] : null;
    const n = won != null ? null : drawn.find(x => !ent(st, x) && !elims.includes(x)); nx.classList.remove('on');
    if (won != null) { key = `won${won}`; fav = 1; html = `<span class="tk-tag">Winner</span><b class="tk-n">#${won}</b>${lg(won, ent(st, won))}<b class="tk-nm">${esc(ent(st, won))}</b>`; }
    last = n != null && lastOne(st, n);
    if (n != null) { key = `nx${n}${last ? 'l' : ''}`; html = `<span class="tk-tag">Next in${last ? '<small>Last entrant</small>' : ''}</span><b class="tk-n">#${n}</b>${lg(n)}${logo(nums[n]) ? `<span class="tk-tm">${esc(name(nums[n]))}</span>` : ''}`; }
  }
  if (cur.src === 'pre') { html = ''; key = ''; }
  if (nx.dataset.key !== key) { nx.dataset.key = key; nx.innerHTML = html; }
  nx.classList.toggle('fav', !!fav);
  nx.classList.toggle('last', last);
  bar.classList.toggle('favflash', !!fav && !!reveal && t - reveal.t0 - COUNT * 1000 < FAV_FLASH_MS);
  nx.hidden = !html;

  // Eliminated: only for a few seconds after it happens. First the wrestler, then where
  // their team stands: still in the ring and still to come (until the last number is in),
// or all out and where it picks.
  const xb = el.querySelector('.tk-x'), since = elimPop ? t - elimPop.t0 : 0;
  const phase = !elimPop ? 0 : since < ELIM_NAME_MS ? 1 : elimPop.first && since >= ELIM_NAME_MS + (elimPop.pick ? ELIM_OFFICIAL_MS : ELIM_TEAM_MS) ? 3 : 2;
  const xk = elimPop ? `x${elimPop.n}-${elimPop.t0}-${phase}` : '';
  if (xb.dataset.key !== xk) { xb.dataset.key = xk;
    const n = elimPop && elimPop.n, k = n && nums[n], tm = k && teamNow(st, k);
    const tag = '<span class="tk-tag"><span class="tk-lt">Eliminated</span><span class="tk-sh">Out</span></span>';
    const official = (key, pk, what) => `<span class="tk-tag">Official</span>${tl(key)}<span class="tk-tm">${esc(name(key))}</span><span class="tk-st">${what} <b>${ordn(pk)}</b> pick</span>`;
    xb.innerHTML = !elimPop ? ''
      : phase === 1 ? `${tag}<b class="tk-n">#${n}</b>${lg(n, ent(st, n))}<b class="tk-nm">${esc(ent(st, n))}</b>`
      : phase === 3 ? official(elimPop.first, 1, 'Gets the')
      : elimPop.pick ? official(k, elimPop.pick, 'Has the')
      : `${tag}${lg(n)}<span class="tk-tm">${esc(name(k))}</span><span class="tk-st">${tm.pick ? `All out · picks <b>${ordn(tm.pick)}</b>` : `<b>${tm.inRing}</b> in the ring${drawn.some(x => !ent(st, x)) ? ` · <b>${tm.toCome}</b> to come` : ''}`}</span>`;
    xb.classList.toggle('team', phase >= 2);
    xb.classList.toggle('official', phase === 3 || (phase === 2 && !!elimPop.pick)); }
  xb.hidden = !elimPop;
}
// New text keeps the crawl's place instead of jumping back to the start.
function fill(bar, body){
  const t = bar.querySelector('.tk-t'), a = t.getAnimations ? t.getAnimations()[0] : null;
  const dur0 = parseFloat(t.style.animationDuration) || 0;
  const frac = a && dur0 && a.currentTime != null ? (a.currentTime / 1000 % dur0) / dur0 : 0;
  bar.dataset.body = body;
  const end = '<span class="tk-d" aria-hidden="true"></span>';
  t.innerHTML = `<span class="tk-c">${body}${end}</span><span class="tk-c" aria-hidden="true">${body}${end}</span>`;
  const w = t.firstElementChild.offsetWidth || 1000, dur = Math.max(30, w / 50);
  t.style.animationDuration = dur + 's'; t.style.animationDelay = -(frac * dur) + 's';
}

// ---------- following the database ----------
async function follow(){
  const D = window.RECORDS, L = D && D.lottery;
  if (!L || !L.entries || !window.claude || typeof window.claude.use !== 'function') return;
  const db = await window.claude.use('db'); if (!db) return;
  const HAND = window.RECORDS_ART || {}, owner = id => (D.owners || {})[id] || {};
  const logoOf = id => (HAND.logos || {})[owner(id).name] || owner(id).logo || null;
  const live = teamsOf();
  const docs = {};
  // The real lottery first; otherwise the owner's most recent practice run.
  // A run that just ended stays on screen (its winner and final order) instead of the
  // ticker jumping to some other run.
  const holding = p => cur && cur.src === p && (animating() || (endAt && now() - endAt < AFTER_MS));
  const pick = () => {
    const lv = docs['lottery/live'];
    if (lv && String(lv.season) === String(L.season) && (underway(lv) || holding('lottery/live') || (finished(lv) && recent(lv, FINAL_MS))))
      return update('lottery/live', `${lv.season} Lottery`, lv, live.name, live.logo, FINAL_MS);
    // Practice: only the run touched most recently (in the last 3 hours), never an older one.
    const pr = Object.entries(docs).filter(([p, d]) => p !== 'lottery/live' && d && now() - Date.parse(d.updated || 0) < FRESH_MS)
      .sort((a, b) => Date.parse(b[1].updated) - Date.parse(a[1].updated))[0];
    if (!pr) return clear();
    const [p, d] = pr, tm = d.teams || {};
    update(p, `${d.season} Lottery`, d, k => (tm[k] && tm[k].name) || owner(k).team || '', k => (tm[k] ? tm[k].logo : logoOf(k)) || null);
  };
  const watch = p => db.doc(p).onSnapshot(snap => { docs[p] = snap.exists ? snap.data() : null; pick(); }, () => {});
  watch('lottery/live');
  try {
    const user = await window.claude.use('user');
    if (user && await user.isOwner()) for (let y = D.league.since || 2024; y <= (D.league.season || y); y++) watch('lottery/practice-' + y);
  } catch (e) { /* not signed in */ }
}
window.RumbleTicker = { underway };
const boot = () => { startPre(); follow(); };
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
