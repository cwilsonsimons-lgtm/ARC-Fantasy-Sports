// The rafters (owner's request, 2026-12-09; permanent, not just for Christmas): a small banner for
// every league champion hangs from a beam in the header of every page, between the league name and
// the menu. Each banner shows the champion's logo (the era logo when that season has one) and the
// year, in the same color the Record Book's big banner uses. Hovering swings it and names the team;
// clicking or tapping opens the Record Book. Class names all start hraft/hrb: records.html has its own
// .rafters, .rod, .cloth and .yr for the big banners, and sharing names broke that page.
(function () {
  var D = window.RECORDS, HAND = window.RECORDS_ART || {};
  if (!D || !D.champions || !D.owners) return;
  var done = D.champions.filter(function (c) { return c.done && c.champ; })
    .sort(function (a, b) { return a.season - b.season; });
  if (!done.length) return;
  // Same colors, in the same order, as the Record Book banners (records.html BANNER_COLORS).
  var COLORS = ['#8E1408', '#123A8A', '#1F6B33', '#5B2A86', '#7A3410'];

  var css = document.createElement('style');
  css.textContent =
    '.hraft{position:relative;flex:none;display:flex;gap:8px;align-self:stretch;margin:-8px 4px -8px 14px;padding:0 6px}' +
    // the beam the banners hang from, along the top of the header
    '.hraft:before{content:"";position:absolute;left:0;right:0;top:0;height:5px;border-radius:0 0 3px 3px;' +
    'background:linear-gradient(180deg,#5A6378,#2A3142);box-shadow:0 1px 0 rgba(0,0,0,.5)}' +
    '.hrb{position:relative;display:block;width:36px;padding-top:7px;text-decoration:none}' +
    '.hrb .hrb-sw{display:block;transform-origin:50% 0;transition:transform .25s ease}' +
    // two short cords from the beam to the banner's rod
    '.hrb:before{content:"";position:absolute;top:4px;left:8px;right:8px;height:4px;border-left:1px solid #9AA3B5;border-right:1px solid #9AA3B5}' +
    '.hrb .hrb-rod{display:block;height:3px;margin:0 -3px;border-radius:2px;background:linear-gradient(180deg,#F3D57A,#A8822C)}' +
    '.hrb .hrb-cloth{display:flex;flex-direction:column;align-items:center;gap:1px;padding:3px 2px 10px;background:var(--bc);' +
    'clip-path:polygon(0 0,100% 0,100% 100%,50% 84%,0 100%);box-shadow:inset 0 0 0 1px rgba(247,201,72,.55)}' +
    '.hrb img,.hrb .hrb-mono{width:25px;height:25px;object-fit:contain;display:block;border-radius:4px}' +
    '.hrb .hrb-mono{display:grid;place-items:center;font:700 10px var(--f-head,sans-serif);color:#fff;background:rgba(0,0,0,.25)}' +
    '.hrb .hrb-yr{font:700 9px var(--f-pixel,monospace);color:#F7C948;letter-spacing:.5px;line-height:1.2}' +
    '.hrb:hover .hrb-sw,.hrb:focus-visible .hrb-sw{transform:rotate(-5deg)}' +
    '.hrb:hover .hrb-cloth,.hrb:focus-visible .hrb-cloth{box-shadow:inset 0 0 0 1px #F7C948,0 0 12px rgba(247,201,72,.5)}' +
    '.hrb:focus-visible{outline:none}' +
    // the tip that names the team on hover (desktop)
    '.hrb .hrb-tip{position:absolute;left:50%;top:calc(100% + 6px);transform:translateX(-50%);white-space:nowrap;pointer-events:none;' +
    'padding:5px 9px;border-radius:6px;background:#05070D;border:1px solid #F7C948;color:#DDE4F0;opacity:0;transition:opacity .15s;' +
    'font:600 12px var(--f-head,sans-serif);letter-spacing:1px;text-transform:uppercase;z-index:20}' +
    '.hrb .hrb-tip b{color:#F7C948}' +
    '.hrb:hover .hrb-tip,.hrb:focus-visible .hrb-tip{opacity:1}' +
    '@media (prefers-reduced-motion: reduce){.hrb .hrb-sw{transition:none}.hrb:hover .hrb-sw,.hrb:focus-visible .hrb-sw{transform:none}}' +
    // phones: the three most recent titles (owner's request, 2026-12-24: all three banners on phones)
    '@media (max-width:420px){.hraft{margin-left:6px;gap:4px;padding:0 3px}.hrb{width:29px}.hrb img,.hrb .hrb-mono{width:21px;height:21px}.hrb .hrb-yr{font-size:7px;letter-spacing:0}' +
    '.hrb:nth-last-of-type(n+4){display:none}.hrb .hrb-tip{display:none}}' +
    // the smallest phones: a touch smaller title so the banners don't cover it
    '@media (max-width:380px){.top .logo{font-size:17px}.top .logo img{height:42px}.hraft{margin-left:2px;gap:3px}.hrb{width:26px}.hrb img,.hrb .hrb-mono{width:19px;height:19px}.hrb .hrb-yr{font-size:6.5px}}' +
    '@media (max-width:340px){.top .logo img{height:34px}.top .logo{gap:6px}}' +
    // the very narrowest phones (320px) only have room for the two newest
    '@media (max-width:330px){.hrb:nth-last-of-type(n+3){display:none}}';
  document.head.appendChild(css);

  // Seasons already won keep their banner color; new champions get their team color (art.js); the old order is the fallback.
  function bannerColor(c, i) { return (HAND.bannerColors || {})[c.season] || (HAND.teamColors || {})[c.champ.owner] || COLORS[i % COLORS.length]; }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function logo(c) {
    var o = D.owners[c.champ.owner] || {};
    return (HAND.eraLogos || {})[o.name + ':' + c.season] || (HAND.logos || {})[o.name] || o.logo ||
      (o.avatar ? 'https://sleepercdn.com/avatars/thumb/' + o.avatar : null);
  }

  var box = document.createElement('div');
  box.className = 'hraft';
  box.setAttribute('aria-label', 'League champions');
  box.innerHTML = done.map(function (c, i) {
    var src = logo(c), team = c.champ.team;
    var href = 'records.html'; // owner's call: the banners open the Record Book, not the title game
    var initials = team.split(/\s+/).map(function (w) { return w[0]; }).join('').slice(0, 2).toUpperCase();
    return '<a class="hrb" href="' + href + '" style="--bc:' + bannerColor(c, i) + '" ' +
      'aria-label="' + esc(c.season + ' champions, ' + team + ': see the Record Book') + '">' +
      '<span class="hrb-sw"><span class="hrb-rod"></span><span class="hrb-cloth">' +
      (src ? '<img src="' + esc(src) + '" alt="">' : '<span class="hrb-mono">' + esc(initials) + '</span>') +
      '<span class="hrb-yr">' + c.season + '</span></span></span>' +
      '<span class="hrb-tip"><b>' + c.season + '</b> ' + esc(team) + ' · Record Book ▸</span></a>';
  }).join('');

  var brand = document.getElementById('brand') || document.querySelector('.top .logo');
  if (brand && brand.parentNode) brand.parentNode.insertBefore(box, brand.nextSibling);

  // Phones (owner, 2026-12-24): all three banners stay up, so the league name shrinks just
  // enough to end before the first banner (never below 11px). Re-fit on resize and once the fonts load.
  function fit() {
    if (!brand) return;
    brand.style.fontSize = '';
    var first = [].filter.call(box.children, function (e) { return getComputedStyle(e).display !== 'none'; })[0];
    if (!first) return;
    var r = document.createRange(); r.selectNodeContents(brand);
    var size = parseFloat(getComputedStyle(brand).fontSize), limit = first.getBoundingClientRect().left - 8;
    while (size > 11 && r.getBoundingClientRect().right > limit) { size -= 0.5; brand.style.fontSize = size + 'px'; }
  }
  fit();
  window.addEventListener('resize', fit);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
})();
