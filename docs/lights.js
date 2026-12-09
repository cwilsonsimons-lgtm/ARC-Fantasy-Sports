// Christmas lights strung around the edges of the main cards (owner's request, 2026-12-09).
// Each card gets an overlay inside its border: bulbs clipped to the frame on every side that has a
// border, joined by a sagging green wire, twinkling. The overlay never takes a click (pointer-events
// none). December only; no twinkle for reduced motion.
(function () {
  if (new Date().getMonth() !== 11) return;
  // Showpiece boxes only, one or two a page (owner: "it doesn't have to be everything"):
  // home headline, matchup Game of the Week, standings table, team tiles, lottery top three, draft board.
  var SEL = ['.lead-art', '.lead-copy', '.feat-art', '.tw', '.tiles', '.big3', '.board-wrap'].join(',');
  var COLORS = ['#FF3B3B', '#2FD96B', '#FFC93C', '#3FA9FF', '#FF7AD9'];
  var NS = 'http://www.w3.org/2000/svg', GAP = 26, calm = window.matchMedia &&
    matchMedia('(prefers-reduced-motion: reduce)').matches;

  var css = document.createElement('style');
  css.textContent =
    '.xl{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:4;overflow:visible}' +
    '.xl .b{animation:xl-tw 2.4s ease-in-out infinite}' +
    '.xl .b1{animation-delay:-.6s}.xl .b2{animation-delay:-1.2s}.xl .b3{animation-delay:-1.8s}' +
    '@keyframes xl-tw{0%,100%{opacity:1}50%{opacity:.35}}' +
    '@media (prefers-reduced-motion: reduce){.xl .b{animation:none}}';
  document.head.appendChild(css);

  function el(n, a) { var e = document.createElementNS(NS, n); for (var k in a) e.setAttribute(k, a[k]); return e; }

  // One bulb: a glow, a glass drop and a dark socket, pointing (dx,dy) into the card.
  function bulb(g, x, y, dx, dy, i) {
    var c = COLORS[i % COLORS.length], ang = Math.atan2(dy, dx) * 180 / Math.PI - 90;
    var b = el('g', { 'class': 'b b' + (i % 4), transform: 'translate(' + x + ' ' + y + ') rotate(' + ang + ')' });
    b.appendChild(el('circle', { cx: 0, cy: 7, r: 7, fill: c, opacity: 0.28 }));
    b.appendChild(el('ellipse', { cx: 0, cy: 7, rx: 3.3, ry: 4.6, fill: c }));
    b.appendChild(el('ellipse', { cx: -1, cy: 5.6, rx: 1, ry: 1.6, fill: '#fff', opacity: 0.6 }));
    b.appendChild(el('rect', { x: -2.2, y: 0.5, width: 4.4, height: 3, rx: 1, fill: '#1F3B22' }));
    g.appendChild(b);
  }

  function draw(card) {
    var svg = card.__xl, w = card.clientWidth, h = card.clientHeight;
    if (!svg || w < 60 || h < 40) { if (svg) svg.textContent = ''; return; }
    if (svg.__w === w && svg.__h === h) return;
    svg.__w = w; svg.__h = h; svg.textContent = '';
    var cs = getComputedStyle(card), r = parseFloat(cs.borderTopLeftRadius) || 0, pad = Math.max(16, r + 4);
    var sides = [
      // [border width, start point, step direction, length, inward normal]
      [parseFloat(cs.borderTopWidth), 0, 0, 1, 0, w, 0, 1],
      [parseFloat(cs.borderRightWidth), w, 0, 0, 1, h, -1, 0],
      [parseFloat(cs.borderBottomWidth), w, h, -1, 0, w, 0, -1],
      [parseFloat(cs.borderLeftWidth), 0, h, 0, -1, h, 1, 0]
    ];
    var wire = el('path', { fill: 'none', stroke: '#1F5A2A', 'stroke-width': 1.4, opacity: 0.9 }), d = '', n = 0;
    var bulbs = el('g', {});
    sides.forEach(function (s) {
      if (!(s[0] > 0)) return;
      var len = s[5] - 2 * pad; if (len < GAP) return;
      var k = Math.max(1, Math.round(len / GAP)), step = len / k;
      for (var j = 0; j <= k; j++) {
        var t = pad + j * step, x = s[1] + s[3] * t, y = s[2] + s[4] * t;
        if (j === 0) d += 'M' + x + ' ' + y;
        else {
          var mt = t - step / 2, sag = 5;
          d += 'Q' + (s[1] + s[3] * mt + s[6] * sag) + ' ' + (s[2] + s[4] * mt + s[7] * sag) + ' ' + x + ' ' + y;
        }
        bulb(bulbs, x, y, s[6], s[7], n++);
      }
    });
    wire.setAttribute('d', d);
    svg.appendChild(wire); svg.appendChild(bulbs);
  }

  var ro = window.ResizeObserver ? new ResizeObserver(function (es) { es.forEach(function (e) { draw(e.target); }); }) : null;
  function dress(card) {
    if (card.__xl || card.closest('.xl')) return;
    if (getComputedStyle(card).position === 'static') card.style.position = 'relative';
    var svg = el('svg', { 'class': 'xl', 'aria-hidden': 'true' });
    card.__xl = svg; card.appendChild(svg); draw(card);
    if (ro) ro.observe(card);
  }
  function scan() { document.querySelectorAll(SEL).forEach(dress); }
  function init() {
    scan();
    var q = 0;
    new MutationObserver(function () { if (!q) q = setTimeout(function () { q = 0; scan(); }, 150); })
      .observe(document.body, { childList: true, subtree: true });
    if (!ro) addEventListener('resize', function () { document.querySelectorAll(SEL).forEach(draw); });
  }
  document.body ? init() : document.addEventListener('DOMContentLoaded', init);
})();
