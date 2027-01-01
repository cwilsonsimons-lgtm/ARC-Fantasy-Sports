// Player cards, shared by every Record Book page (index.html, week.html).
// Any element with data-pid="<Sleeper player id>" opens that player's card when
// clicked or activated from the keyboard, and #p<id> in the address opens it on load.
// Needs data.js and, optionally, art-auto.js / art.js loaded first.
(function(){
const D=window.RECORDS;
if(!D||!D.cards) return;
const L=D.league;
const AUTO=window.RECORDS_ART_AUTO||{}, HAND=window.RECORDS_ART||{};
const ART={players:{...AUTO.players,...HAND.players}};
const TEAM_COLOR={ARI:'#97233F',ATL:'#A71930',BAL:'#241773',BUF:'#00338D',CAR:'#0085CA',CHI:'#C83803',CIN:'#FB4F14',CLE:'#FF3C00',DAL:'#003594',DEN:'#FB4F14',DET:'#0076B6',GB:'#203731',HOU:'#03202F',IND:'#002C5F',JAX:'#006778',KC:'#E31837',LAR:'#003594',LA:'#003594',LAC:'#0080C6',LV:'#A5ACAF',MIA:'#008E97',MIN:'#4F2683',NE:'#002244',NO:'#D3BC8D',NYG:'#0B2265',NYJ:'#125740',PHI:'#004C54',PIT:'#FFB612',SEA:'#69BE28',SF:'#AA0000',TB:'#D50A0A',TEN:'#4B92DB',WAS:'#5A1414'};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const owner=id=>D.owners[id]||{name:'?',team:'?'};
const initials=s=>String(s).replace(/[^A-Za-z0-9 ]/g,'').split(/\s+/).filter(Boolean).slice(0,2).map(w=>w[0]).join('').toUpperCase()||'?';
const hue=s=>{let h=0;for(const c of String(s))h=(h*31+c.charCodeAt(0))%360;return h;};
const headshot=p=>ART.players[p.id]||`https://sleepercdn.com/content/nfl/players/thumb/${p.id}.jpg`;
const imgFail="this.parentNode.textContent=this.parentNode.dataset.fb||''";

const style=document.createElement('style');
style.textContent=`/* ---------- player card ---------- */
.tap{cursor:pointer}
.r.tap:hover{background:rgba(255,255,255,.04)}
.pos-top.tap:hover .nm,.kings td.tap:hover .nm,.who.tap:hover{color:var(--gold)}
.veil{position:fixed;inset:0;z-index:50;background:rgba(3,5,10,.78);backdrop-filter:blur(4px);display:grid;place-items:start center;overflow-y:auto;
  padding:max(24px,env(safe-area-inset-top,0px)) max(12px,env(safe-area-inset-right,0px)) max(24px,env(safe-area-inset-bottom,0px)) max(12px,env(safe-area-inset-left,0px))}
.pcard{width:100%;max-width:980px;border:2px solid #3B63D9;border-radius:14px;overflow:hidden;background:var(--panel-2);box-shadow:0 0 0 4px rgba(59,99,217,.12),0 30px 80px rgba(0,0,0,.6)}
.pc-top{position:relative;display:grid;grid-template-columns:200px minmax(0,1fr);align-items:end;gap:20px;min-height:210px;padding:0 24px 0 0;
  background:repeating-conic-gradient(from 0deg at 18% 100%,rgba(255,255,255,.04) 0 4deg,transparent 4deg 12deg),
  linear-gradient(110deg,var(--tc,#243049) 0%,#0B1736 55%,#123A8A 100%);border-bottom:2px solid #05070D}
.pc-pic{width:200px;height:210px;display:grid;place-items:center;font-family:var(--f-display);font-size:64px;align-self:stretch}
.pc-pic img{width:100%;height:100%;object-fit:cover;object-position:top;display:block;-webkit-mask-image:linear-gradient(90deg,#000 75%,transparent);mask-image:linear-gradient(90deg,#000 75%,transparent)}
.pc-name{font-family:var(--f-display);font-style:italic;text-transform:uppercase;font-size:clamp(32px,5vw,52px);line-height:.95;letter-spacing:1px;padding-bottom:6px;
  background:linear-gradient(180deg,#FFF3B0,var(--gold) 50%,var(--gold-2));-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 3px 0 #6B2A00)}
.pc-sub{font-family:var(--f-head);font-weight:600;font-size:15px;letter-spacing:2px;text-transform:uppercase;color:var(--gold);padding-bottom:22px}
.pc-close{position:absolute;top:16px;right:16px;width:48px;height:48px;border-radius:8px;border:2px solid var(--gold);background:#05070D;color:var(--ink);font-size:22px;cursor:pointer;display:grid;place-items:center}
.pc-close:hover{box-shadow:0 0 14px var(--gold-glow)}
.pc-body{padding:20px 24px 22px}
.pc-tabs{display:flex;gap:6px;margin-bottom:16px;flex-wrap:wrap}
.pc-tabs button{font-family:var(--f-pixel);font-size:10px;padding:9px 12px;border-radius:6px;border:1px solid var(--line);background:var(--panel);color:var(--ink-2);cursor:pointer}
.pc-tabs button[aria-pressed="true"]{border-color:var(--gold);color:var(--gold);box-shadow:0 0 10px var(--gold-glow) inset}
.tiles{display:grid;grid-template-columns:1fr 1.3fr 1fr 1fr 1fr;gap:10px}
.tile{border:1px solid var(--line);background:linear-gradient(180deg,#121B30,#0A1020);border-radius:8px;padding:14px 10px 12px;text-align:center;display:grid;gap:6px;align-content:center;min-width:0}
.tile.hot{border:2px solid var(--gold)}
.tile.blu{border:2px solid #3B63D9}
.tile .v{font-family:var(--f-pixel);font-size:clamp(15px,2.4vw,22px);color:var(--gold);text-shadow:0 0 12px var(--gold-glow);line-height:1.3;overflow-wrap:anywhere}
.tile .v.word{font-size:clamp(10px,1.45vw,15px);overflow-wrap:normal;white-space:nowrap;letter-spacing:-.5px}  /* one long word: smaller so it never breaks */
.tile .n{font-family:var(--f-head);font-size:14px;color:var(--ink-2);line-height:1.2}
.tile .k{font-family:var(--f-head);font-weight:600;font-size:12px;letter-spacing:2px;text-transform:uppercase;color:var(--ink)}
.log{margin-top:18px;overflow-x:auto}
.log table{width:100%;border-collapse:collapse;min-width:640px}
.log th{font-family:var(--f-head);font-weight:600;font-size:12px;letter-spacing:1.5px;text-transform:uppercase;color:var(--ink-2);text-align:right;padding:8px 10px;border-bottom:1px solid var(--line);white-space:nowrap}
.log td{padding:9px 10px;border-bottom:1px solid #161F33;text-align:right;font-weight:600;font-size:15px;white-space:nowrap}
.log th:nth-child(-n+2),.log td:nth-child(-n+2),.log th:nth-child(4),.log td:nth-child(4),.log th:nth-child(5),.log td:nth-child(5){text-align:left}
.log td.pp{font-family:var(--f-pixel);font-size:12px;color:var(--gold)}
.log tr.off td{color:var(--ink-3)}
.log tr.off td.pp{color:var(--ink-3)}
.chip{display:inline-block;font-family:var(--f-head);font-weight:700;font-size:12px;letter-spacing:1px;text-transform:uppercase;padding:3px 8px;border-radius:4px;color:#fff;max-width:140px;overflow:hidden;text-overflow:ellipsis;vertical-align:middle}
.fa{font-style:italic;color:var(--ink-2);font-weight:600;font-size:13px}
.used{font-family:var(--f-head);font-weight:700;font-size:12px;letter-spacing:1.5px}
.log td .out{color:#FF6A5E}
.log td .pbt{display:inline-block;font-family:var(--f-head);font-weight:700;font-size:10px;letter-spacing:1px;text-transform:uppercase;padding:1px 6px;margin-left:6px;border-radius:3px;background:rgba(91,168,255,.16);color:#9CC8FF;border:1px solid rgba(91,168,255,.45);vertical-align:1px}
.log td .pot{display:inline-block;font-family:var(--f-head);font-weight:700;font-size:10px;letter-spacing:1px;text-transform:uppercase;padding:1px 6px;margin-left:6px;border-radius:3px;background:rgba(140,224,74,.12);color:#B7F08A;border:1px solid rgba(140,224,74,.4);vertical-align:1px}
.log td .pot.fin{background:rgba(247,201,72,.14);color:var(--gold);border-color:rgba(247,201,72,.5)}
.log td .pot.bye{background:rgba(160,170,190,.1);color:var(--ink-2);border-color:rgba(160,170,190,.35)}
.log td .wip{font-family:var(--f-head);font-size:10px;letter-spacing:1px;text-transform:uppercase;color:var(--ink-3)}
.log td .wip.on{color:#FF6A5E}
.log tr.wk-now td{background:rgba(247,201,72,.06)}
.log tr.mvrow td{padding:6px 10px 8px;border-top:0;text-align:left;white-space:normal;font-size:12.5px;line-height:1.45;color:var(--ink-2);background:rgba(59,99,217,.08)}
.log tr.mvrow .mk{display:inline-block;font-family:var(--f-head);font-weight:700;font-size:10.5px;letter-spacing:1px;text-transform:uppercase;padding:1px 6px;margin-right:6px;border-radius:3px;background:#1B2C66;color:#C9D6FF}
.log tr.mvrow .mk.w{background:#14532D;color:#B7F7C4} .log tr.mvrow .mk.t{background:#5B3A0A;color:#FFE08A} .log tr.mvrow .mk.d{background:#5A1A14;color:#FFB4A8}
.log tr.mvrow b{color:var(--ink)} .log tr.mvrow .tlink{color:var(--gold);font-weight:700;white-space:nowrap} .log tr.mvrow .bids{display:block;margin-top:2px}
.log tr.mvrow + tr.mvrow td{padding-top:0}
.log tr.mvrow .mvt{position:sticky;left:10px;max-width:min(620px,calc(100vw - 72px))}  /* stays in view when the table scrolls sideways */
.lgst{margin-right:4px;font-family:initial}
.used.S{color:var(--green)} .used.B{color:var(--gold-2)}
.pc-txt{min-width:0;padding-top:22px}
.pc-streak{-webkit-text-fill-color:initial;color:initial;filter:none;font-style:normal;font-size:.7em;vertical-align:.15em}
.streak{-webkit-text-fill-color:initial;color:initial;filter:none;text-shadow:none;font-style:normal;margin-left:.25em;font-size:.95em;line-height:1;text-decoration:none;display:inline-block}
.pc-name{overflow-wrap:anywhere}
[data-tip]{cursor:help}
.tipbox{position:fixed;z-index:9999;max-width:min(270px,calc(100vw - 24px));padding:9px 11px;border-radius:9px;background:#0A1020;border:1px solid #F7C948;box-shadow:0 8px 22px rgba(0,0,0,.55);color:#F2F5FA;font:500 13px/1.4 system-ui,-apple-system,'Segoe UI',sans-serif;letter-spacing:0;text-transform:none;text-align:left;pointer-events:none;white-space:normal}
.tipbox b{display:block;margin-bottom:3px;font-weight:700;color:#F7C948}
.tipbox[hidden]{display:none}
.bdgs{display:flex;flex-wrap:wrap;gap:6px;padding-bottom:10px}
.bdg{display:inline-flex;align-items:center;gap:5px;font-family:var(--f-head);font-weight:700;font-size:12px;letter-spacing:1px;text-transform:uppercase;padding:4px 9px 4px 6px;border-radius:999px;border:1px solid rgba(247,201,72,.55);background:rgba(5,7,13,.72);color:var(--ink);cursor:pointer}
.bdg i{font-style:normal;font-size:14px;line-height:1}
.bdg.pb i img{display:block;width:20px;height:20px;object-fit:contain;margin:-3px 0}
.pc-pb{display:inline-block;width:1.05em;height:1.05em;object-fit:contain;vertical-align:-.12em;margin-left:.22em;filter:drop-shadow(0 2px 4px rgba(0,0,0,.6))}
.bdg:hover,.bdg[aria-expanded="true"]{border-color:var(--gold);box-shadow:0 0 10px var(--gold-glow);color:var(--gold)}
.bdg.gold{background:linear-gradient(180deg,#5A4300,#2A1E00);border-color:var(--gold)}
.bdg-note{margin:0 0 14px;font-size:13.5px;line-height:1.4;color:#E7ECF7;background:rgba(5,7,13,.72);border-left:3px solid var(--gold);padding:7px 10px;border-radius:0 6px 6px 0}
.pc-foot{margin-top:12px;color:var(--ink-3);font-size:12.5px;line-height:1.5}
@media (max-width:760px){
  .pc-top{grid-template-columns:110px minmax(0,1fr);min-height:140px;gap:12px;padding-right:70px}
  .pc-pic{width:110px;height:140px;font-size:40px}
  .pc-sub{font-size:12px;letter-spacing:1px;padding-bottom:14px}
  .pc-txt{padding-top:14px}
  .pc-name{font-size:clamp(24px,7.5vw,32px)}
  .bdgs{gap:4px;padding-bottom:8px}
  .bdg{font-size:10px;letter-spacing:.5px;padding:3px 7px 3px 5px;gap:3px}
  .bdg i{font-size:11px}
  .bdg-note{font-size:12.5px}
  .pc-close{top:10px;right:10px;width:42px;height:42px}
  .pc-body{padding:16px 14px}
  .tiles{grid-template-columns:repeat(2,minmax(0,1fr))}
  .tiles .tile:first-child{grid-column:1/-1}
}`;
document.head.appendChild(style);
// ---------- player card ----------
// Why his team changed that week: a waiver claim (with every bid), a free-agent
// pickup, a drop or a trade (with what went the other way).
const tn=id=>`<b>${esc(owner(id).team)}</b>`;
function moveText(m){
  const MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'], d=m.c?new Date(m.c):null;
  const wk=m.pre?`Offseason${d?` (${MON[d.getMonth()]} ${d.getDate()})`:''}`:`Week ${m.l}`;
  if(m.k==='w'){
    const seen=new Set(), others=(m.o||[]).filter(([o])=>o!==m.to&&!seen.has(o)&&seen.add(o)).map(([o,b,note])=>`${esc(owner(o).team)} $${b}${note?` (${esc(note.replace(/\.$/,''))})`:''}`);
    return `<span class="mk w">Waiver claim</span>${wk}: ${tn(m.to)} won him for <b>$${m.bid}</b>.<span class="bids">${others.length?`Also bid: ${others.join(', ')}.`:'No other bids.'}</span>`;
  }
  if(m.k==='f') return `<span class="mk">Free agent</span>${wk}: ${tn(m.to)} picked him up (no waiver bid).`;
  if(m.k==='d') return `<span class="mk d">Dropped</span>${wk}: ${tn(m.from)} let him go.`;
  if(m.k==='t') return `<span class="mk t">Trade</span>${wk}: ${m.from?tn(m.from):'A team'} traded him to ${tn(m.to)}${m.g&&m.g.length?` for ${m.g.map(esc).join(', ')}`:''}.${m.id?` <a class="tlink" href="trades.html#t${esc(m.id)}">See the trade</a>`:''}`;
  return '';
}
const ownerChip=id=>{const o=owner(id);return `<span class="chip" title="${esc(o.team)}" style="background:hsl(${hue(o.name)} 55% 38%)">${esc(o.name)}</span>`;};
const COLS={
  QB:[['C/A',s=>`${s.pass_cmp||0}/${s.pass_att||0}`],['Pass',s=>s.pass_yd||0],['TD',s=>(s.pass_td||0)+(s.rush_td||0)],['Int',s=>s.pass_int||0],['Rush',s=>s.rush_yd||0]],
  RB:[['Att',s=>s.rush_att||0],['Rush',s=>s.rush_yd||0],['Rec',s=>s.rec||0],['Rec yd',s=>s.rec_yd||0],['TD',s=>(s.rush_td||0)+(s.rec_td||0)]],
  WR:[['Tgt',s=>s.rec_tgt||0],['Rec',s=>s.rec||0],['Yds',s=>s.rec_yd||0],['TD',s=>(s.rec_td||0)+(s.rush_td||0)],['Rush',s=>s.rush_yd||0]],
};
COLS.TE=COLS.WR; COLS.K=[]; COLS['D/ST']=[];
const ordinalPos=(pos,n)=>pos==='D/ST'?`DST${n}`:`${pos}${n}`;
let lastFocus=null, pageHash='';
const streakOf=c=>(c&&c.badges||[]).find(b=>b.k==='hot'||b.k==='cold')||null;
// What each icon means, for its tooltip (heading, then the explanation).
const tipFor={
  hot:s=>['🔥 Hot Streak',`Three straight games, each higher than the one before, light it up, and it stays lit until he has a lower game. ${s.text}.`],
  cold:s=>['❄️ Cold Streak',`Three straight games, each lower than the one before, set it off, and it stays until he has a higher game. ${s.text}.`],
  teamHot:s=>['🔥 On fire',`At least 5 wins in the last six games (the last three weeks, median games included). Right now: ${String(s.text).split(',')[0]}.`],
  teamCold:s=>['❄️ Ice cold',`At least 5 losses in the last six games (the last three weeks, median games included). Right now: ${String(s.text).split(',')[0]}.`]
};
const setTip=(el,[h,t])=>{el.dataset.tipH=h;el.dataset.tip=t;el.removeAttribute('title');};
// The owner's order for badges on the card: the streak first,
// then Pro Bowler, Title MVP, Record Breaker, Ring Bearer, Bench Mob, Waiver Wire Gem, Homie Hopper, Day One.
const BADGE_ORDER=['hot','cold','probowl','mvp','record','ring','bench','gem','hopper','dayone'];
const bRank=k=>{const i=BADGE_ORDER.indexOf(k);return i<0?99:i;};
const badgesOf=c=>[...(c&&c.badges||[])].sort((a,b)=>bRank(a.k)-bRank(b.k));

// 🔥 / ❄️ after a player's name where the page shows him now (sections marked
// data-now: this week, current rosters, this season's leaders; not inside data-nomark, like article text), never in history
// like old box scores, trades or records. It goes right after his name.
function markStreaks(root){
  // Teams: 🔥 for 5+ wins in the last six games (three weeks, medians included), ❄️ for
  // 1 or fewer (data.teamStreaks), on team names (data-owner / data-team) in current sections.
  (root.querySelectorAll?root:document).querySelectorAll('[data-now] [data-owner],[data-now] [data-team]').forEach(el=>{
    if(el.dataset.tstreak||el.closest('[data-nomark]')) return; el.dataset.tstreak='1';
    const o=el.dataset.owner||el.dataset.team, s=D.teamStreaks&&D.teamStreaks[o]; if(!s) return;
    const i=document.createElement('i'); i.className='streak'; i.textContent=s.icon; setTip(i,(s.k==='hot'?tipFor.teamHot:tipFor.teamCold)(s)); i.setAttribute('aria-label',`${s.name}: ${s.text}`);
    const name=(D.owners[o]||{}).team, w=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);
    let t; while((t=w.nextNode())){ if(name&&t.nodeValue.includes(name)){ t.parentNode.insertBefore(i,t.nextSibling); return; } }
    const h=el.querySelector('h1'); if(h){ (h.lastElementChild||h).appendChild(i); i.style.fontSize='.55em'; i.style.verticalAlign='.25em'; return; }       // team page title (name split in two)
    const lot=el.querySelector('.lotto'); lot?el.insertBefore(i,lot):el.appendChild(i);
  });
  (root.querySelectorAll?root:document).querySelectorAll('[data-now] [data-pid],[data-now][data-pid]').forEach(el=>{
    if(el.closest('#veil')||el.closest('[data-nomark]')||el.dataset.streak) return;
    el.dataset.streak='1';
    const s=streakOf(D.cards&&D.cards[el.dataset.pid]); if(!s) return;
    const name=D.cards[el.dataset.pid].name, sp=name.indexOf(' ');
    const names=[name]; if(sp>0) names.push(name[0]+'. '+name.slice(sp+1)); // "J. Allen" style too
    const w=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);
    let t; while((t=w.nextNode())){ if(t.nodeValue.trim()&&names.some(n=>t.nodeValue.includes(n))){
      const i=document.createElement('i'); i.className='streak'; i.textContent=s.icon; setTip(i,tipFor[s.k](s)); i.setAttribute('aria-label',`${s.name}: ${s.text}`);
      t.parentNode.insertBefore(i,t.nextSibling); break; } }
  });
}
markStreaks(document);
// Tooltips on the little icons ([data-tip]: 🔥 ❄️ 💍): on hover with a mouse, on tap with a finger.
// A tap on an icon shows its tooltip instead of opening the player card it sits in.
const tipBox=document.createElement('div'); tipBox.className='tipbox'; tipBox.setAttribute('role','tooltip'); tipBox.hidden=true;
document.body.appendChild(tipBox);
let tipEl=null, lastPtr='mouse';
function showTip(el){
  tipEl=el; tipBox.textContent='';
  if(el.dataset.tipH){const b=document.createElement('b');b.textContent=el.dataset.tipH;tipBox.appendChild(b);}
  tipBox.appendChild(document.createTextNode(el.dataset.tip||''));
  tipBox.hidden=false;
  const r=el.getBoundingClientRect(), w=tipBox.offsetWidth, h=tipBox.offsetHeight, vw=document.documentElement.clientWidth;
  let x=Math.max(12,Math.min(vw-w-12,r.left+r.width/2-w/2)), y=r.top-h-8; if(y<8) y=r.bottom+8;
  tipBox.style.left=x+'px'; tipBox.style.top=y+'px';
}
function hideTip(){tipEl=null;tipBox.hidden=true;}
document.addEventListener('pointerdown',e=>{lastPtr=e.pointerType||'mouse';},true);
document.addEventListener('pointerover',e=>{if(e.pointerType!=='mouse')return;const t=e.target.closest&&e.target.closest('[data-tip]');if(t&&t!==tipEl)showTip(t);});
document.addEventListener('pointerout',e=>{if(e.pointerType!=='mouse'||!tipEl)return;const to=e.relatedTarget;if(!to||!tipEl.contains(to))hideTip();});
document.addEventListener('click',e=>{
  const t=e.target.closest&&e.target.closest('[data-tip]');
  if(t&&lastPtr!=='mouse'){e.preventDefault();e.stopPropagation();if(tipEl===t)hideTip();else showTip(t);return;}
  if(!t&&tipEl&&lastPtr!=='mouse') hideTip();
},true);
addEventListener('scroll',()=>{if(tipEl)hideTip();},{passive:true,capture:true});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&tipEl)hideTip();},true);
new MutationObserver(ms=>{ if(ms.some(m=>m.addedNodes.length)) markStreaks(document); }).observe(document.body,{childList:true,subtree:true});

function openCard(pid,season){
  const c=D.cards&&D.cards[pid]; if(!c||!c.seasons.length) return;
  if(c.badges) c.badges=badgesOf(c);   // the owner's badge order on the card too
  const S=c.seasons.find(x=>x.season===season)||c.seasons[0];
  const d=c.draft;
  const acquired=d?`<div class="v num">${d.round}.${String(d.pick).padStart(2,'0')}</div><div class="n">${d.season} ${d.kind} draft · ${esc(owner(d.by).name)}</div>`
                  :`<div class="v word">Undrafted</div><div class="n">Waiver pickup</div>`;
  const cols=COLS[c.pos]||COLS.WR;
  const nflThen=(S.log.find(r=>r.nfl)||{}).nfl||c.nfl;
  const mvRow=m=>`<tr class="mvrow"><td colspan="${5+cols.length}"><div class="mvt">${moveText(m)}</div></td></tr>`;
  const rows=S.log.map(r=>{
    const pre=(r.mv||[]).filter(m=>m.pre), post=(r.mv||[]).filter(m=>!m.pre);  // offseason moves go above week 1
    const off=r.pts==null;
    const opp=r.bye?'BYE':(off&&!r.pending)?'—':`${r.away?'@':'vs'} ${esc(r.opp)}`;
    const pbTag=r.pb&&r.pts!=null?` <span class="pbt" title="${r.pb===1?'Played in the Pro Bowl':`Played in the Pro Bowl for ${esc(r.pb)}`}">Pro Bowl</span>`:'';
    const poTag=r.po&&!r.pb&&(r.pts!=null||(r.po==='Playoff bye'&&!r.pending))?` <span class="pot${r.po==='Final'?' fin':r.po==='Playoff bye'?' bye':''}" title="${esc(r.po==='Final'?'Championship game':r.po==='Semis'?'Playoff semifinal':r.po==='Playoff bye'?'His team had a first-round playoff bye: his points did not count this week':'Playoff play-in round')}">${esc(r.po)}</span>`:'';
    const used=r.used&&!r.bye?`<span class="used ${r.used}">${r.used==='S'?'Started':'Bench'}</span>`:'<span class="dim">–</span>';
    const stats=off?cols.map(()=>'<td>–</td>').join(''):cols.map(([,f])=>`<td class="num">${f(r.s||{})}</td>`).join('');
    return pre.map(mvRow).join('')+`<tr class="${off&&!r.pending?'off':''}${r.wip?' wk-now':''}"><td class="num">${r.w}</td><td>${opp}${pbTag}${poTag}</td><td class="pp num">${r.st?`<span class="lgst" data-tip-h="${r.st==='hot'?'🔥 Hot Streak starts':'❄️ Cold Streak starts'}" data-tip="${r.st==='hot'?'His third game in a row higher than the one before: the Hot Streak was earned this week.':'His third game in a row lower than the one before: the Cold Streak was earned this week.'}" aria-label="${r.st==='hot'?'Hot Streak earned this week':'Cold Streak earned this week'}">${r.st==='hot'?'🔥':'❄️'}</span>`:''}${r.pending?'<span class="wip">Upcoming</span>':off?(r.bye?'':r.out?'<span class="out">OUT</span>':'DNP'):Number(r.pts).toFixed(2)+(r.wip==='live'?' <span class="wip on">Live</span>':'')}</td>
      <td>${r.owner?ownerChip(r.owner):'<span class="fa">Free agent</span>'}</td><td>${used}</td>${stats}</tr>`+post.map(mvRow).join('');
  }).join('');
  const posName={QB:'QBs',RB:'RBs',WR:'WRs',TE:'TEs',K:'kickers','D/ST':'defenses'}[c.pos]||'players';
  const html=`<div class="veil" id="veil"><article class="pcard" role="dialog" aria-modal="true" aria-labelledby="pc-name">
    <div class="pc-top" style="--tc:${TEAM_COLOR[nflThen]||'#243049'}">
      <div class="pc-pic" data-fb="${esc(initials(c.name))}"><img src="${esc(headshot(c))}" alt="" onerror="${imgFail}"></div>
      <div class="pc-txt"><h2 class="pc-name" id="pc-name">${esc(c.name)}${(c.badges||[]).some(b=>b.k==='probowl')&&HAND.proBowlLogo?`<img class="pc-pb" src="${esc(HAND.proBowlLogo)}" alt="Pro Bowler" data-tip-h="Pro Bowler" data-tip="${esc(c.badges.find(b=>b.k==='probowl').text)}">`:''}${streakOf(c)?`<span class="pc-streak" data-tip-h="${esc(tipFor[streakOf(c).k](streakOf(c))[0])}" data-tip="${esc(tipFor[streakOf(c).k](streakOf(c))[1])}"> ${streakOf(c).icon}</span>`:''}</h2>
        ${(c.badges||[]).length?`<div class="bdgs" role="group" aria-label="Badges">${c.badges.map((b,i)=>`<button type="button" class="bdg${b.k==='probowl'?' pb':''}${b.k==='probowl'||b.k==='mvp'||b.k==='record'||b.k==='dayone'||b.k==='hot'?' gold':''}" data-bdg="${i}" aria-expanded="false" title="${esc(b.text)}"><i aria-hidden="true">${b.k==='probowl'&&HAND.proBowlLogo?`<img src="${esc(HAND.proBowlLogo)}" alt="">`:b.icon}</i>${esc(b.name)}</button>`).join('')}</div>`:''}
        <div class="pc-sub">${esc(c.pos)} · ${esc(nflThen||'FA')} · ${S.owners} owner${S.owners===1?'':'s'} ${S.season===L.season?'this season':'in '+S.season}</div></div>
      <button class="pc-close" id="pc-close" aria-label="Close player card">✕</button>
    </div>
    <div class="pc-body">
      ${(c.badges||[]).length?'<div class="bdg-note" id="bdg-note" hidden></div>':''}
      ${c.seasons.length>1?`<div class="pc-tabs" role="group" aria-label="Season">${c.seasons.map(x=>`<button type="button" data-season="${x.season}" aria-pressed="${x.season===S.season}">${x.season}</button>`).join('')}</div>`:''}
      <div class="tiles">
        <div class="tile hot">${S.rank?`<div class="v num">${ordinalPos(c.pos,S.rank)}</div><div class="n">of ${S.of} ${posName} rostered</div>`:'<div class="v">—</div><div class="n">Not rostered</div>'}<div class="k">League rank</div></div>
        <div class="tile blu">${acquired}<div class="k">Acquired</div></div>
        <div class="tile"><div class="v num">${Number(S.pts).toFixed(1)}</div><div class="k">Season pts</div></div>
        <div class="tile"><div class="v num">${S.games?(S.pts/S.games).toFixed(1):'—'}</div><div class="k">Per game</div></div>
        <div class="tile"><div class="v num">${S.games}/${S.log.filter(r=>!r.bye&&!r.pending).length}</div><div class="k">Games</div></div>
      </div>
      <div class="log"><table>
        <thead><tr><th>Wk</th><th>Opp</th><th>Pts</th><th>With</th><th>Used</th>${cols.map(([h])=>`<th>${h}</th>`).join('')}</tr></thead>
        <tbody>${rows}</tbody></table></div>
      <p class="pc-foot">Points use City Boys scoring, whether or not anyone had him. WITH is whose roster he was on that week; USED is whether they started him. 🔥/❄️ marks the week he caught fire (third straight game up) or went ice cold (third straight down). BYE means his NFL team was off; OUT means his team played without him (injury, inactive or suspension). Rank is among ${posName} on a league roster in ${S.season}, by total points.</p>
    </div></article></div>`;
  closeCard(true);
  document.body.insertAdjacentHTML('beforeend',html);
  document.body.style.overflow='hidden';
  const v=document.getElementById('veil');
  v.addEventListener('click',e=>{
    if(e.target===v||e.target.closest('#pc-close')) return closeCard();
    const bg=e.target.closest('[data-bdg]');
    if(bg){const n=document.getElementById('bdg-note'),open=bg.getAttribute('aria-expanded')==='true';
      v.querySelectorAll('[data-bdg]').forEach(x=>x.setAttribute('aria-expanded','false'));
      if(open){n.hidden=true;}else{const x=c.badges[+bg.dataset.bdg];bg.setAttribute('aria-expanded','true');n.innerHTML=`<b>${x.icon} ${esc(x.name)}:</b> ${esc(x.text)}`;n.hidden=false;}
      return;}
    const b=e.target.closest('[data-season]'); if(b) openCard(pid,+b.dataset.season);
  });
  document.getElementById('pc-close').focus();
  if(!location.hash.startsWith('#p')) pageHash=location.hash;
  if(location.hash!=='#p'+pid) history.replaceState(null,'','#p'+pid);
}
function closeCard(quiet){
  const v=document.getElementById('veil'); if(!v) return;
  v.remove(); document.body.style.overflow=document.querySelector('[aria-modal="true"]')?'hidden':'';  // another pop-up still open underneath
  if(!quiet){ if(location.hash.startsWith('#p')) history.replaceState(null,'',location.pathname+location.search+pageHash); if(lastFocus&&lastFocus.focus) lastFocus.focus(); }
}
document.addEventListener('click',e=>{const t=e.target.closest('[data-pid]'); if(t&&!t.closest('#veil')){lastFocus=t;openCard(t.dataset.pid);}});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape') return closeCard();
  const t=e.target.closest&&e.target.closest('[data-pid]');
  if(t&&(e.key==='Enter'||e.key===' ')){e.preventDefault();lastFocus=t;openCard(t.dataset.pid);}
});
const fromHash=()=>{const m=/^#p(\w+)$/.exec(location.hash); if(m) openCard(m[1]); else closeCard(true);};
window.addEventListener('hashchange',fromHash); fromHash();
window.openPlayerCard=openCard;
})();

// ---------- #1-pick odds badge ----------
// Any element marked data-owner="<sleeper user id>" gets a small gold lottery ball
// with that team's chance at next year's #1 pick, if it holds a lottery 1st (its own
// or one it traded for). Pages just tag team names; this fills them in, also after
// a page re-renders. Tapping the badge opens the Lottery page.
(function(){
  const D=window.RECORDS, L=D&&D.lottery;
  if(!L||!L.entries||!L.entries.length) return;
  const held={};
  for(const e of L.entries)(held[e.holder]||=[]).push(e);
  const style=document.createElement('style');
  style.textContent=`.lotto{display:inline-flex;align-items:center;gap:4px;margin-left:8px;padding:2px 7px 2px 3px;border-radius:999px;vertical-align:middle;
    background:rgba(247,201,72,.14);border:1px solid rgba(247,201,72,.55);color:#F7C948;font:700 11px/1 'Oswald','Arial Narrow',sans-serif;letter-spacing:.5px;
    text-decoration:none;text-transform:none;font-style:normal;white-space:nowrap;-webkit-text-fill-color:#F7C948;text-shadow:none;filter:none}
  .lotto i{width:13px;height:13px;border-radius:50%;flex:none;background:radial-gradient(circle at 35% 30%,#fff 0 18%,#F7C948 45%,#C98A10 100%);box-shadow:0 0 6px rgba(247,201,72,.6)}
  .lotto:hover{background:rgba(247,201,72,.28)}`;
  document.head.appendChild(style);
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const badge=o=>{
    const picks=held[o]; if(!picks) return null;
    const pct=picks.reduce((t,e)=>t+e.odds,0);
    const why=picks.map(e=>`${e.odds}%${e.owner===o?' with their own pick':' with '+e.team+"'s pick"}`).join(' + ');
    const a=document.createElement('a');
    a.className='lotto'; a.href='lottery.html';
    a.title=`${pct}% chance at the #1 pick in the ${L.season} rookie draft: ${why}${L.final?'':' (projected from the current standings)'}`;
    a.setAttribute('aria-label',a.title);
    a.innerHTML=`<i aria-hidden="true"></i>${pct}%`;
    return a;
  };
  const tag=()=>document.querySelectorAll('[data-owner]:not([data-lotto])').forEach(el=>{
    el.setAttribute('data-lotto','');
    const b=badge(el.dataset.owner); if(b) el.appendChild(b);
  });
  tag();
  new MutationObserver(tag).observe(document.body,{childList:true,subtree:true});
  window.lotteryHeld=held;
})();
