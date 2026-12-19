// The trade graphic, shared by the team pages and the Trades page.
// TradeUI.card(trade, focusOwner, {tag, tagCls}) renders one trade: both sides'
// haul, what every piece has scored as a starter for its new team since, and who
// is winning. focusOwner (optional) puts that team first and flags players it has
// since moved on from. TradeUI.margin(trade, owner) is how far that team is up or
// down on the deal. TradeUI.inSeason(trade, season) is the same trade counting
// only the points scored in that season (for the Trades page's season filter). Needs data.js (and optionally cards.js, art-auto.js, art.js).
(function(){
const D=window.RECORDS||{owners:{}};
const AUTO=window.RECORDS_ART_AUTO||{}, HAND=window.RECORDS_ART||{};
const PLAYERS={...AUTO.players,...HAND.players}, LOGOS={...HAND.logos};
const TEAM_COLOR={ARI:'#97233F',ATL:'#A71930',BAL:'#241773',BUF:'#00338D',CAR:'#0085CA',CHI:'#C83803',CIN:'#FB4F14',CLE:'#FF3C00',DAL:'#003594',DEN:'#FB4F14',DET:'#0076B6',GB:'#203731',HOU:'#03202F',IND:'#002C5F',JAX:'#006778',KC:'#E31837',LAR:'#003594',LA:'#003594',LAC:'#0080C6',LV:'#A5ACAF',MIA:'#008E97',MIN:'#4F2683',NE:'#002244',NO:'#D3BC8D',NYG:'#0B2265',NYJ:'#125740',PHI:'#004C54',PIT:'#FFB612',SEA:'#69BE28',SF:'#AA0000',TB:'#D50A0A',TEN:'#4B92DB',WAS:'#5A1414'};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const owner=id=>D.owners[id]||{name:'?',team:'?'};
const initials=s=>String(s).replace(/[^A-Za-z0-9 ]/g,'').split(/\s+/).filter(Boolean).slice(0,2).map(w=>w[0]).join('').toUpperCase()||'?';
const f1=n=>Number(n).toFixed(1);
const logoSrc=id=>{const o=owner(id);return LOGOS[o.name]||o.logo||null;};
const pic=p=>{const src=p.pos==='D/ST'?null:(PLAYERS[p.id]||`https://sleepercdn.com/content/nfl/players/${p.id}.jpg`);const fb=esc(initials(p.name));
  return {bg:TEAM_COLOR[p.nfl]||'#243049',html:src?`<img src="${esc(src)}" alt="" loading="lazy" onerror="this.parentNode.textContent='${fb}'">`:fb};};
const tap=p=>D.cards&&D.cards[p.id]?` data-pid="${esc(p.id)}" tabindex="0" role="button"`:'';
const MONTH=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

const style=document.createElement('style');
style.textContent=`
/* trades */
.trades{display:grid;gap:18px}
.trade{border:2px solid var(--gold);border-radius:12px;overflow:hidden;background:linear-gradient(180deg,#121B33,#0A0F1C);box-shadow:0 0 24px rgba(247,201,72,.12)}
.trade .th{display:flex;justify-content:space-between;gap:10px;align-items:center;padding:10px 16px;background:linear-gradient(90deg,#E3341F,#8E1408);font-family:var(--f-display);font-style:italic;text-transform:uppercase;font-size:20px;letter-spacing:1px;color:#FFE9A8;text-shadow:0 2px 0 #4A0B07}
.trade .th span{font-family:var(--f-head);font-style:normal;font-size:13px;letter-spacing:1.5px;color:#FFD6C9;text-shadow:none}
.trade .tb{display:grid;grid-template-columns:minmax(0,1fr) 56px minmax(0,1fr)}
.trade .swap{display:grid;place-items:center;font-size:30px;color:var(--gold);background:repeating-conic-gradient(from 0deg at 50% 50%,rgba(255,255,255,.04) 0 6deg,transparent 6deg 14deg)}
.tside{padding:14px;min-width:0}
.tside .who{display:flex;align-items:center;gap:12px;margin-bottom:10px}
.tside .who img,.tside .who .mono{width:54px;height:54px;object-fit:contain;flex:none;font-size:22px;display:grid;place-items:center}
.tside .who b{display:block;font-family:var(--f-head);font-weight:700;font-size:17px;text-transform:uppercase;line-height:1.1}
.tside .who span{font-family:var(--f-head);font-size:12px;letter-spacing:2px;text-transform:uppercase;color:var(--ink-2)}
.ti{display:grid;grid-template-columns:52px minmax(0,1fr) auto;gap:10px;align-items:center;padding:8px;border-radius:6px;background:#0B1124;border:1px solid #1B2540;margin-top:8px}
.ti[data-pid]{cursor:pointer} .ti[data-pid]:hover{border-color:#34446A}
.ti .ph{width:52px;height:52px;border-radius:4px;overflow:hidden;display:grid;place-items:center;font-family:var(--f-head);font-weight:700;font-size:15px}
.ti .ph img{width:100%;height:100%;object-fit:cover;object-position:top}
.ti .n{font-family:var(--f-head);font-weight:700;font-size:16px;line-height:1.15;text-transform:uppercase}
.ti .m{font-size:12px;color:var(--ink-2);font-weight:600;line-height:1.35}
.ti .v{text-align:right;font-family:var(--f-pixel);font-size:13px;color:var(--gold);white-space:nowrap}
.ti .v small{display:block;font-family:var(--f-head);font-size:10px;letter-spacing:1.5px;color:var(--ink-2);margin-top:4px}
.ti.pick{background:repeating-linear-gradient(135deg,#0F1A36 0 10px,#0C1530 10px 20px);border-style:dashed;border-color:#3B63D9}
.ticket{width:52px;height:52px;border-radius:4px;display:grid;place-items:center;text-align:center;background:linear-gradient(180deg,#F7C948,#C98A10);color:#1A1200;font-family:var(--f-pixel);font-size:7px;line-height:1.7;letter-spacing:-.5px;overflow:hidden}
.ti .pm{color:var(--gold)}
.fliplink{color:var(--gold);text-decoration:underline;text-underline-offset:2px}
.fliplink:hover{color:#fff}
.trade.landed{border-color:#fff;box-shadow:0 0 0 3px var(--gold),0 0 40px var(--gold-glow)}
.ti .gone{font-family:var(--f-head);font-size:10px;letter-spacing:1.5px;padding:1px 5px;border-radius:3px;margin-left:6px;vertical-align:2px;background:rgba(227,52,31,.2);color:#FF8A7A}
.ti.faab .ph{background:#1E3A8A;color:var(--gold);font-family:var(--f-pixel);font-size:12px}
.trade .tf{display:grid;grid-template-columns:minmax(0,1fr) 56px minmax(0,1fr);border-top:2px solid #1B2540;background:#05070D}
.trade .tf div{padding:12px 16px;text-align:center}
.trade .tf b{display:block;font-family:var(--f-pixel);font-size:clamp(16px,2.2vw,22px);color:var(--ink-2)}
.trade .tf .win b{color:var(--gold);text-shadow:0 0 12px var(--gold-glow)}
.trade .tf span{font-family:var(--f-head);font-size:11px;letter-spacing:2px;text-transform:uppercase;color:var(--ink-2)}
.trade .tf .win span{color:var(--gold)}
.notrades{text-align:center;color:var(--ink-2);font-family:var(--f-head);font-size:16px}
@media (max-width:720px){
  .trade .tb,.trade .tf{grid-template-columns:minmax(0,1fr)}
  .trade .swap{height:36px;font-size:22px;transform:rotate(90deg)}
  .trade .tf>div:nth-child(2){display:none}
}
.trade .th .tag{font-family:var(--f-display);font-style:italic;font-size:16px;letter-spacing:1px;padding:2px 10px;margin-right:auto;margin-left:12px;color:#1A1200;background:var(--gold);text-shadow:none}
.trade .th .tag.good{background:#8CE04A;color:#04150A}
.trade .th .tag.bad{background:#fff;color:#8E1408}
.trade .who b a{color:inherit}
.trade .who b a:hover{color:var(--gold)}`;
document.head.appendChild(style);

function item(g,side,focus,when){
  if(g.type==='faab') return `<div class="ti faab"><span class="ph">$</span><div><div class="n">$${g.amount} FAAB</div><div class="m">Waiver budget</div></div><span class="v">—</span></div>`;
  if(g.type==='player'){const ph=pic(g);
    return `<div class="ti"${tap(g)}><span class="ph" style="background:${ph.bg}">${ph.html}</span><div><div class="n">${esc(g.name)}${side.owner===focus&&!g.kept?'<span class="gone">Gone</span>':''}</div><div class="m">${esc(g.pos)} · ${esc(g.nfl||'FA')} · ${g.starts} start${g.starts===1?'':'s'} ${when}</div></div><span class="v num">${f1(g.pts)}<small>PTS</small></span></div>`;}
  const via=g.from&&g.from!==side.owner?`${esc(owner(g.from).team)}'s pick`:'Own pick';
  // Flipped: link to the trade that sent it on, on the Trades page.
  const flip=g.flip?`<span class="pm">Flipped to <a class="fliplink" href="trades.html#t${esc(g.flip.trade)}">${esc(g.flip.team)}</a></span>`
    :(g.draftedBy&&g.draftedBy!==side.owner?`<span class="pm">Flipped to ${esc(owner(g.draftedBy).team)}</span>`:'');
  if(!g.player) return `<div class="ti pick"><span class="ticket">${g.season}<br>RD ${g.round}</span><div><div class="n">${g.season} round ${g.round} pick</div><div class="m">${via} · ${flip||`<span class="pm">pending, the ${g.season} draft hasn't happened</span>`}</div></div><span class="v">—</span></div>`;
  const ph=pic(g.player);
  return `<div class="ti pick"${flip?'':tap(g.player)}><span class="ticket">${g.season}<br>${esc(g.pickNo||'RD '+g.round)}</span><div><div class="n">${esc(g.player.name)}</div>
    <div class="m">${g.season} pick ${esc(g.pickNo||'round '+g.round)} · ${via} · ${flip||`${g.starts} start${g.starts===1?'':'s'}${when==='since'?'':' '+when}`}</div></div><span class="v num">${flip?'—':f1(g.pts)+'<small>PTS</small>'}</span></div>`;
}
// The trade counting only what each piece scored in one season (g.by from data.js).
// The copy carries t.only = that season, so the card says "in 2025", not "since".
function inSeason(t,season){
  if(!season) return t;
  const cut=g=>{if(g.type==='faab'||(g.type==='pick'&&!g.player)) return g;const b=(g.by||{})[season]||[0,0];return {...g,pts:b[0],starts:b[1]};};
  return {...t,only:+season,sides:t.sides.map(s=>{const gets=s.gets.map(cut);return {...s,gets,total:Math.round(gets.reduce((x,g)=>x+(g.pts||0),0)*100)/100};})};
}
function margin(t,o){
  const me=t.sides.find(s=>s.owner===o); if(!me) return 0;
  const others=t.sides.filter(s=>s!==me).map(s=>s.total);
  return Math.round((me.total-Math.max(...others))*100)/100;
}
function card(t,focus,{tag,tagCls}={}){
  const sides=[...t.sides].sort((a,b)=>(b.owner===focus)-(a.owner===focus));
  const when=t.only?`in ${t.only}`:'since';
  const d=new Date(t.created), best=Math.max(...sides.map(s=>s.total));
  const win=sides.filter(s=>s.total===best).length===1?sides.findIndex(s=>s.total===best):-1;
  const sideHtml=s=>{const src=logoSrc(s.owner);return `<div class="tside"><div class="who">${src?`<img src="${esc(src)}" alt="">`:`<span class="mono">${esc(initials(s.team))}</span>`}<div><b><a href="team.html#${esc(owner(s.owner).name)}" style="text-decoration:none">${esc(s.team)}</a></b><span>Receives</span></div></div>${s.gets.map(g=>item(g,s,focus,when)).join('')}</div>`;};
  const foot=(S,i)=>`<div class="${win===i?'win':''}"><b class="num">${f1(S.total)}</b><span>${win===i?'Winning · ':''}pts for ${esc(S.team)} ${when}</span></div>`;
  const cols=sides.length>2?` style="grid-template-columns:${sides.map(()=>'minmax(0,1fr)').join(' 56px ')}"`:'';
  return `<article class="trade" id="t${esc(t.id)}"><div class="th">Trade${tag?`<span class="tag ${tagCls||''}">${esc(tag)}</span>`:''}<span>${d.getMonth()<8&&t.week<=1?'Offseason':'Week '+t.week}, ${t.season} · ${MONTH[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}</span></div>
    <div class="tb"${cols}>${sides.map((s,i)=>(i?'<div class="swap" aria-hidden="true">⇄</div>':'')+sideHtml(s)).join('')}</div>
    <div class="tf"${cols}>${sides.map((s,i)=>(i?'<div></div>':'')+foot(s,i)).join('')}</div></article>`;
}
window.TradeUI={card,margin,inSeason};
})();
