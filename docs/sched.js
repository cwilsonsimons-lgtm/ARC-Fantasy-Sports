// Team schedule pop-up. Tap any team record marked data-sched="<owner id>"
// (optionally data-season="<year>", default this season) to see that team's
// season week by week: results with the score and the median check, then the
// games still to come. Played games link to their box score.
(function(){
  const D=window.RECORDS; if(!D||!D.schedules) return;
  const HAND=window.RECORDS_ART||{};
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const owner=id=>D.owners[id]||{name:'?',team:'?'};
  const logoOf=id=>(HAND.logos||{})[owner(id).name]||owner(id).logo||null;
  const f1=n=>Number(n).toFixed(1);
  const st=document.createElement('style');
  st.textContent=`[data-sched]{cursor:pointer;text-decoration:underline dotted rgba(247,201,72,.6);text-underline-offset:3px}
[data-sched]:hover{color:var(--gold,#F7C948)}
.sched-veil{position:fixed;inset:0;z-index:60;background:rgba(3,5,10,.78);backdrop-filter:blur(4px);display:grid;place-items:start center;overflow-y:auto;padding:24px 12px}
.sched{width:100%;max-width:560px;border:2px solid #3B63D9;border-radius:14px;background:#0B1020;box-shadow:0 30px 80px rgba(0,0,0,.6);overflow:hidden;color:#E7ECF7}
.sched-h{display:flex;align-items:center;gap:12px;padding:14px 16px;background:linear-gradient(110deg,#0B1736,#123A8A);border-bottom:2px solid #05070D;position:relative}
.sched-h img,.sched-h .mono{width:54px;height:54px;object-fit:contain;flex:none}
.sched-h .mono{display:grid;place-items:center;border-radius:50%;background:#1B2540;font-weight:700}
.sched-h b{display:block;font-family:var(--f-display,Impact,sans-serif);font-style:italic;font-size:24px;text-transform:uppercase;line-height:1;color:var(--gold,#F7C948)}
.sched-h span{font-family:var(--f-head,'Oswald',sans-serif);font-size:13px;letter-spacing:1.5px;text-transform:uppercase;color:#AEB8CC}
.sched-x{position:absolute;top:10px;right:10px;width:40px;height:40px;border-radius:8px;border:2px solid var(--gold,#F7C948);background:#05070D;color:#fff;font-size:18px;cursor:pointer}
.sched ol{list-style:none;margin:0;padding:6px 0}
.sched li{display:grid;grid-template-columns:52px 30px minmax(0,1fr) auto;gap:10px;align-items:center;padding:8px 14px;border-top:1px solid #161F33}
.sched li:first-child{border-top:0}
.sched li a.row{display:contents;color:inherit;text-decoration:none}
.sched li:hover{background:rgba(255,255,255,.03)}
.sched .wk{font-family:var(--f-pixel,monospace);font-size:10px;color:#AEB8CC;white-space:nowrap}
.sched li.up.now .rs{color:#FF6A5E}
.sched .ol{width:30px;height:30px;object-fit:contain}
.sched .on{min-width:0;font-family:var(--f-head,'Oswald',sans-serif);font-weight:700;font-size:14px;text-transform:uppercase;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sched .on small{display:block;font-weight:600;font-size:11px;letter-spacing:1px;color:#7F8AA3}
.sched .rs{display:flex;align-items:center;gap:8px;font-family:var(--f-pixel,monospace);font-size:11px;white-space:nowrap}
.sched .r{display:inline-grid;place-items:center;width:22px;height:22px;border-radius:4px;font-family:var(--f-head,'Oswald',sans-serif);font-weight:700;font-size:13px;color:#fff}
.sched .r.W{background:#2E9E44} .sched .r.L{background:#C0392B} .sched .r.T{background:#6B7280}
.sched .m{color:#F7C948;font-size:12px} .sched .mx{color:#55607A;font-size:12px}
.sched li.up{color:#AEB8CC} .sched li.up .rs{font-family:var(--f-head,'Oswald',sans-serif);font-size:12px;letter-spacing:1px;text-transform:uppercase;color:#7F8AA3}
.sched li.sep{display:block;padding:6px 14px;font-family:var(--f-head,'Oswald',sans-serif);font-size:11px;letter-spacing:2px;text-transform:uppercase;color:var(--gold,#F7C948);background:#05070D}
.sched-f{padding:10px 14px;font-size:12px;color:#7F8AA3;border-top:1px solid #161F33}
@media (max-width:420px){.sched li{grid-template-columns:46px 26px minmax(0,1fr) auto;gap:8px;padding:8px 10px}.sched .wk{font-size:9px}.sched .rs{font-size:10px;gap:6px}}`;
  document.head.appendChild(st);

  const recOf=(list,upTo)=>{let w=0,l=0,t=0;for(const g of list){if(g.up||g.k!=='Regular')continue;if(upTo&&g.w>upTo)break;g.pts>g.op?w++:g.pts<g.op?l++:t++;if(g.med===1)w++;else if(g.med===-1)l++;}return `${w}-${l}${t?'-'+t:''}`;};

  function open(o,season){
    season=+season||D.league.season;
    const all=D.schedules[season]||{}, list=all[o]; if(!list) return;
    const team=(D.seasons||[]).find(x=>x.season===season)?.standings.find(r=>r.owner===o)?.team||owner(o).team;
    const lg=logoOf(o);
    let lastKind='Regular';
    const rows=list.map(g=>{
      let sep='';
      if(g.k!==lastKind){ sep=`<li class="sep">${g.k==='Regular'?'Regular season':esc(g.k)}</li>`; lastKind=g.k; }
      if(g.tbd) return sep+`<li class="up"><span class="wk">WK ${g.w}</span><span></span><span class="on">Playoffs begin</span><span class="rs">Seeds set after Week ${g.w-1}</span></li>`;
      const ol=g.opp?logoOf(g.opp):null, oppName=g.opp?((all[g.opp]&&(D.seasons||[]).find(x=>x.season===season)?.standings.find(r=>r.owner===g.opp)?.team)||owner(g.opp).team):'TBD';
      const opp=`${ol?`<img class="ol" src="${esc(ol)}" alt="">`:'<span></span>'}<span class="on">${esc(oppName)}${g.up&&g.opp?`<small>${recOf(all[g.opp]||[])}</small>`:''}</span>`;
      const live=season===D.league.season&&D.preview&&g.w===D.preview.week;
      if(g.up) return sep+`<li class="up${live?' now':''}"><span class="wk">WK ${g.w}</span>${opp}<span class="rs">${live?'This week':'Upcoming'}</span></li>`;
      const r=g.pts>g.op?'W':g.pts<g.op?'L':'T';
      const med=g.med===1?'<span class="m" title="Beat the league median">✓</span>':g.med===-1?'<span class="mx" title="Below the league median">✗</span>':'';
      return sep+`<li><a class="row" href="scores.html#s${season}-w${g.w}-o${esc(o)}"><span class="wk">WK ${g.w}</span>${opp}<span class="rs"><span class="num">${f1(g.pts)}–${f1(g.op)}</span><span class="r ${r}">${r}</span>${med}</span></a></li>`;
    }).join('');
    close();
    document.body.insertAdjacentHTML('beforeend',`<div class="sched-veil" id="sched-veil"><article class="sched" role="dialog" aria-modal="true" aria-label="${esc(team)} ${season} schedule">
      <div class="sched-h">${lg?`<img src="${esc(lg)}" alt="">`:`<span class="mono">${esc(team.slice(0,2))}</span>`}<div><b>${esc(team)}</b><span>${season} schedule · ${recOf(list)}</span></div><button class="sched-x" aria-label="Close schedule">✕</button></div>
      <ol>${rows}</ol>
      <div class="sched-f">✓ beat the league median that week (an extra win). Tap a game for the box score.</div></article></div>`);
    const v=document.getElementById('sched-veil');
    v.addEventListener('click',e=>{if(e.target===v||e.target.closest('.sched-x'))close();});
    v.querySelector('.sched-x').focus();
  }
  function close(){const v=document.getElementById('sched-veil');if(v)v.remove();}
  document.addEventListener('click',e=>{
    const t=e.target.closest('[data-sched]'); if(!t||t.closest('#sched-veil')) return;
    e.preventDefault(); e.stopPropagation(); open(t.dataset.sched,t.dataset.season);
  },true);
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape') return close();
    const t=e.target.closest&&e.target.closest('[data-sched]');
    if(t&&(e.key==='Enter'||e.key===' ')){e.preventDefault();open(t.dataset.sched,t.dataset.season);}
  });
  // Make every record reachable by keyboard.
  const kb=()=>document.querySelectorAll('[data-sched]:not([tabindex])').forEach(el=>{el.tabIndex=0;el.setAttribute('role','button');el.title='See their schedule';});
  kb(); new MutationObserver(kb).observe(document.body,{childList:true,subtree:true});
  window.openSchedule=open;
})();
