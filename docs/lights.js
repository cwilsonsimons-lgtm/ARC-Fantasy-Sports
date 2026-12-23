// Christmas lights strung around the outside of a few showpiece boxes (owner's request, 2026-12-09).
// Each box is wrapped in a plain div that holds an overlay: a green wire running just outside the
// border, all the way round the corners, with twinkling bulbs pointing outward. The overlay sits
// outside the box, so it stays put when a wide table scrolls sideways (the owner caught the old
// inside-the-border version scrolling away). It never takes a click. December only; no twinkle for
// reduced motion.
(function () {
  if (!(function (d) { return d.getMonth() === 11 && d.getDate() <= 25; })(new Date())) return; // Dec 1-25 only (owner, 2026-12-23)
  // Showpiece boxes only, one or two a page (owner: "it doesn't have to be everything"):
  // home headline (art and copy together), matchup week article, standings table, team tiles,
  // lottery top three, draft board.
  var SEL = ['section.lead', '.feat-art', '.tw', '.tiles', '.big3', '.board-wrap'].join(',');
  var COLORS = ['#FF3B3B', '#2FD96B', '#FFC93C', '#3FA9FF', '#FF7AD9'];
  var NS = 'http://www.w3.org/2000/svg', GAP = 26, calm = window.matchMedia &&
    matchMedia('(prefers-reduced-motion: reduce)').matches;

  var css = document.createElement('style');
  css.textContent =
    '.xlw{position:relative}' +
    '.xl{position:absolute;left:0;top:0;pointer-events:none;z-index:4;overflow:visible}' +
    '.xl .b{animation:xl-tw 2.4s ease-in-out infinite}' +
    '.xl .b1{animation-delay:-.6s}.xl .b2{animation-delay:-1.2s}.xl .b3{animation-delay:-1.8s}' +
    '@keyframes xl-tw{0%,100%{opacity:1}50%{opacity:.35}}' +
    '@media (prefers-reduced-motion: reduce){.xl .b{animation:none}}';
  document.head.appendChild(css);

  function el(n, a) { var e = document.createElementNS(NS, n); for (var k in a) e.setAttribute(k, a[k]); return e; }

  // One bulb: a glow, a glass drop and a dark socket, pointing (nx,ny) away from the box.
  function bulb(g, x, y, nx, ny, i, sc) {
    var c = COLORS[i % COLORS.length], ang = Math.atan2(ny, nx) * 180 / Math.PI - 90;
    var b = el('g', { 'class': 'b b' + (i % 4), transform: 'translate(' + x + ' ' + y + ') rotate(' + ang + ') scale(' + sc + ')' });
    b.appendChild(el('circle', { cx: 0, cy: 7, r: 7, fill: c, opacity: 0.28 }));
    b.appendChild(el('ellipse', { cx: 0, cy: 7, rx: 3.3, ry: 4.6, fill: c }));
    b.appendChild(el('ellipse', { cx: -1, cy: 5.6, rx: 1, ry: 1.6, fill: '#fff', opacity: 0.6 }));
    b.appendChild(el('rect', { x: -2.2, y: 0.5, width: 4.4, height: 3, rx: 1, fill: '#1F3B22' }));
    g.appendChild(b);
  }

  // A point a distance s round a rounded rectangle (clockwise from the top-left corner's end), with
  // its outward normal.
  function around(w, h, R, s) {
    var sw = w - 2 * R, sh = h - 2 * R, q = Math.PI * R / 2, segs = [
      function (u) { return [R + u, 0, 0, -1]; }, sw,
      function (u) { var a = -Math.PI / 2 + u / R; return [w - R + R * Math.cos(a), R + R * Math.sin(a), Math.cos(a), Math.sin(a)]; }, q,
      function (u) { return [w, R + u, 1, 0]; }, sh,
      function (u) { var a = u / R; return [w - R + R * Math.cos(a), h - R + R * Math.sin(a), Math.cos(a), Math.sin(a)]; }, q,
      function (u) { return [w - R - u, h, 0, 1]; }, sw,
      function (u) { var a = Math.PI / 2 + u / R; return [R + R * Math.cos(a), h - R + R * Math.sin(a), Math.cos(a), Math.sin(a)]; }, q,
      function (u) { return [0, h - R - u, -1, 0]; }, sh,
      function (u) { var a = Math.PI + u / R; return [R + R * Math.cos(a), R + R * Math.sin(a), Math.cos(a), Math.sin(a)]; }, q];
    for (var i = 0; i < segs.length; i += 2) { if (s <= segs[i + 1] || i === segs.length - 2) return segs[i](Math.min(s, segs[i + 1])); s -= segs[i + 1]; }
  }

  // The lights must fit in the gap beside the box (16px on phones and on full-width boxes), or they'd be
  // cut off by the screen edge and push the page sideways. So the overlay margin M, the wire's
  // distance OUT outside the border and the bulb size all shrink to fit the room there is.
  function draw(card) {
    var svg = card.__xl, w = card.offsetWidth, h = card.offsetHeight;
    if (!svg || w < 60 || h < 40) { if (svg) svg.textContent = ''; return; }
    var rc = card.getBoundingClientRect(), room = Math.min(rc.left, document.documentElement.clientWidth - rc.right);
    var M = Math.max(8, Math.min(22, Math.floor(room) - 1)), OUT = M < 18 ? 3 : 5, sc = Math.min(1, (M - OUT) / 14);
    var key = [w, h, card.offsetLeft, card.offsetTop, M].join();
    if (svg.__k === key) return;
    svg.__k = key; svg.textContent = '';
    svg.setAttribute('width', w + 2 * M); svg.setAttribute('height', h + 2 * M);
    svg.style.left = (card.offsetLeft - M) + 'px'; svg.style.top = (card.offsetTop - M) + 'px';
    var cs = getComputedStyle(card), first = card.firstElementChild;
    var r = parseFloat(cs.borderTopLeftRadius) || (first && parseFloat(getComputedStyle(first).borderTopLeftRadius)) || 10;
    var R = r + OUT, W2 = w + 2 * OUT, H2 = h + 2 * OUT, ox = M - OUT, oy = M - OUT;
    svg.appendChild(el('rect', { x: ox, y: oy, width: W2, height: H2, rx: R, fill: 'none', stroke: '#1F5A2A', 'stroke-width': 1.6, opacity: 0.95 }));
    var L = 2 * (W2 - 2 * R) + 2 * (H2 - 2 * R) + 2 * Math.PI * R, k = Math.max(8, Math.round(L / (GAP * Math.max(0.75, sc)))), bulbs = el('g', {});
    for (var i = 0; i < k; i++) {
      var p = around(W2, H2, R, i * L / k);
      bulb(bulbs, ox + p[0], oy + p[1], p[2], p[3], i, sc);
    }
    svg.appendChild(bulbs);
  }

  var ro = window.ResizeObserver ? new ResizeObserver(function (es) { es.forEach(function (e) { draw(e.target); }); }) : null;
  function dress(card) {
    if (card.__xl || card.closest('.xl')) return;
    var wrap = document.createElement('div');
    wrap.className = 'xlw';
    card.parentNode.insertBefore(wrap, card);
    wrap.appendChild(card);
    var svg = el('svg', { 'class': 'xl', 'aria-hidden': 'true' });
    card.__xl = svg; wrap.appendChild(svg); draw(card);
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
