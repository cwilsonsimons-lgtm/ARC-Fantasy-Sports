// A small NFL team logo before every team abbreviation the site prints, on every
// page: "WR · LV", "SF · QB", and a game log's "vs MIA" / "@ LAC" column. A lineup's
// "RB · @ NE" (this week's opponent) gets none: it read like the player's own team.
// It only touches those patterns (and only real team codes), so prose is left alone.
// Logos are in docs/art/nfl/<CODE>.webp (from ESPN, shrunk).
(function(){
const TEAMS = new Set('ARI ATL BAL BUF CAR CHI CIN CLE DAL DEN DET GB HOU IND JAX KC LAC LAR LV MIA MIN NE NO NYG NYJ PHI PIT SEA SF TB TEN WAS'.split(' '));
const ALIAS = { LA: 'LAR', WSH: 'WAS', JAC: 'JAX' };
const POS = '(?:QB|RB|WR|TE|K|DEF|D/ST|FLEX|SFLEX)';
// The team code sits after "POS · ", or before " · POS", or a whole "vs X" / "@ X" (a game log's OPP cell).
const RES = [
  new RegExp(`(${POS} · )([A-Z]{2,3})\\b`, 'g'),
  new RegExp(`(^|[^A-Za-z])([A-Z]{2,3})(?= · ${POS}\\b)`, 'g'),
  /^(\s*(?:vs|@) )([A-Z]{2,3})(\s*)$/g,
];
const SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'OPTION', 'SELECT', 'TITLE', 'INPUT', 'text']);
const css = document.createElement('style');
css.textContent = 'img.nfl{height:1.05em;width:auto;max-width:1.7em;object-fit:contain;vertical-align:-.18em;margin:0 .22em 0 0;display:inline-block;}';
document.head.appendChild(css);

function logo(code){
  const img = document.createElement('img');
  img.className = 'nfl'; img.src = `art/nfl/${code}.webp`; img.alt = ''; img.loading = 'lazy'; img.decoding = 'async';
  img.onerror = () => img.remove();
  return img;
}
function tag(node){
  const t = node.nodeValue;
  if (!t || t.length > 200 || !/[A-Z]{2}/.test(t)) return;
  const hits = [];
  for (const re of RES) { re.lastIndex = 0; let m; while ((m = re.exec(t))) {
    const code = ALIAS[m[2]] || m[2]; if (!TEAMS.has(code)) continue;
    const at = m.index + m[1].length; if (!hits.some(h => h.at === at)) hits.push({ at, code });
  } }
  if (!hits.length) return;
  hits.sort((a, b) => b.at - a.at);  // right to left so earlier offsets stay valid
  for (const h of hits) {
    const rest = node.splitText(h.at);
    rest.__nfl = true;
    rest.parentNode.insertBefore(logo(h.code), rest);
  }
  node.__nfl = true;
}
function scan(root){
  const w = document.createTreeWalker(root || document.body, NodeFilter.SHOW_TEXT, {
    acceptNode: n => (n.__nfl || !n.parentElement || SKIP.has(n.parentElement.tagName) || n.parentElement.closest('svg,[contenteditable]'))
      ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
  const list = []; let n; while ((n = w.nextNode())) list.push(n);
  for (const x of list) { if (x.previousSibling && x.previousSibling.classList && x.previousSibling.classList.contains('nfl')) { x.__nfl = true; continue; } tag(x); }
}
let queued = false;
const run = () => { queued = false; scan(document.body); };
const later = () => { if (!queued) { queued = true; requestAnimationFrame(run); } };
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run); else run();
new MutationObserver(ms => { if (ms.some(m => m.addedNodes.length || m.type === 'characterData')) later(); })
  .observe(document.body, { childList: true, subtree: true, characterData: true });
window.NflLogos = { scan };
})();
