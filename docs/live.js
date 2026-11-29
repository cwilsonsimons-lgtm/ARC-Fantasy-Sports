// Live scoring: while this week's games are on, ask Sleeper for the current
// matchup points every minute and fill in any element marked data-live="<owner id>".
// Elements marked data-livebox are shown once real points come in.
// Player boxes marked data-wk="<player id>" (team pages) switch to this week's
// points once his game has started, and keep updating.
// Runs only in a normal browser tab; if Sleeper can't be reached (a preview that
// blocks network calls, offline, etc.) it quietly does nothing.
(function(){
  const D=window.RECORDS, P=D&&D.preview;
  if(!P||!P.games||!P.games.length||!window.fetch) return;
  const API='https://api.sleeper.app/v1', LG=D.league.id, EVERY=60000;
  let rosterOwner=null, stopped=false, fails=0;

  const get=u=>fetch(API+u,{cache:'no-store'}).then(r=>{if(!r.ok) throw new Error(r.status);return r.json();});

  function paint(pts){
    let any=false;
    document.querySelectorAll('[data-live]').forEach(el=>{
      const v=pts[el.dataset.live]; if(v==null) return;
      if(v>0) any=true;
      const t=v.toFixed(2); if(el.textContent!==t){el.textContent=t;el.classList.remove('tick');void el.offsetWidth;el.classList.add('tick');}
    });
    if(any) document.querySelectorAll('[data-livebox]').forEach(el=>{el.hidden=false;});
  }

  async function tick(){
    if(stopped||document.hidden) return;
    try{
      const st=await get('/state/nfl');
      // Only this week's games, in the season the page was built for.
      if(String(st.season)!==String(P.season)||+st.week!==+P.week){stopped=true;return;}
      if(!rosterOwner){
        const rs=await get(`/league/${LG}/rosters`);
        rosterOwner={}; rs.forEach(r=>{rosterOwner[r.roster_id]=r.owner_id;});
      }
      const ms=await get(`/league/${LG}/matchups/${P.week}`), pts={}, pp={};
      ms.forEach(m=>{const o=rosterOwner[m.roster_id]; if(o) pts[o]=Number(m.custom_points??m.points??0); Object.assign(pp,m.players_points||{});});
      paint(pts);
      const boxes=document.querySelectorAll('[data-wk]');
      if(boxes.length){
        const st=await get(`/stats/nfl/regular/${P.season}/${P.week}`); // gp: his game has started
        boxes.forEach(el=>{
          const id=el.dataset.wk, v=pp[id]; if(v==null||!(st[id]&&st[id].gp)) return;
          const b=el.querySelector('b'), sub=el.querySelector('div'), t=Number(v).toFixed(1);
          if(b&&b.firstChild&&b.firstChild.nodeValue!==t){b.innerHTML=`${t}<small>WK ${P.week}</small>`;b.classList.remove('tick');void b.offsetWidth;b.classList.add('tick');}
          if(sub&&el.dataset.szn) sub.textContent=`SZN ${(Number(el.dataset.szn)+Number(v)).toFixed(1)}`;
        });
      }
      fails=0;
    }catch(e){ if(++fails>=3) stopped=true; }
  }

  tick();
  setInterval(tick,EVERY);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden) tick();});
})();
