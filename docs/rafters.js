// The rafters (owner's request, 2026-12-09; permanent, not just for Christmas): a small banner for
// every league champion hangs from a beam in the header of every page, between the league name and
// the menu. Each banner shows the champion's logo (the era logo when that season has one) and the
// year, in the same color the Record Book's big banner uses. Hovering swings it and names the team;
// clicking or tapping opens that season's championship game on the Scores page.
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
    '.rafters{position:relative;flex:none;display:flex;gap:8px;align-self:stretch;margin:-8px 4px -8px 14px;padding:0 6px}' +
    // the beam the banners hang from, along the top of the header
    '.rafters:before{content:"";position:absolute;left:0;right:0;top:0;height:5px;border-radius:0 0 3px 3px;' +
    'background:linear-gradient(180deg,#5A6378,#2A3142);box-shadow:0 1px 0 rgba(0,0,0,.5)}' +
    '.rft{position:relative;display:block;width:36px;padding-top:7px;text-decoration:none}' +
    '.rft .sw{display:block;transform-origin:50% 0;transition:transform .25s ease}' +
    // two short cords from the beam to the banner's rod
    '.rft:before{content:"";position:absolute;top:4px;left:8px;right:8px;height:4px;border-left:1px solid #9AA3B5;border-right:1px solid #9AA3B5}' +
    '.rft .rod{display:block;height:3px;margin:0 -3px;border-radius:2px;background:linear-gradient(180deg,#F3D57A,#A8822C)}' +
    '.rft .cloth{display:flex;flex-direction:column;align-items:center;gap:1px;padding:3px 2px 10px;background:var(--bc);' +
    'clip-path:polygon(0 0,100% 0,100% 100%,50% 84%,0 100%);box-shadow:inset 0 0 0 1px rgba(247,201,72,.55)}' +
    '.rft img,.rft .mono{width:25px;height:25px;object-fit:contain;display:block;border-radius:4px}' +
    '.rft .mono{display:grid;place-items:center;font:700 10px var(--f-head,sans-serif);color:#fff;background:rgba(0,0,0,.25)}' +
    '.rft .yr{font:700 9px var(--f-pixel,monospace);color:#F7C948;letter-spacing:.5px;line-height:1.2}' +
    '.rft:hover .sw,.rft:focus-visible .sw{transform:rotate(-5deg)}' +
    '.rft:hover .cloth,.rft:focus-visible .cloth{box-shadow:inset 0 0 0 1px #F7C948,0 0 12px rgba(247,201,72,.5)}' +
    '.rft:focus-visible{outline:none}' +
    // the tip that names the team on hover (desktop)
    '.rft .tip{position:absolute;left:50%;top:calc(100% + 6px);transform:translateX(-50%);white-space:nowrap;pointer-events:none;' +
    'padding:5px 9px;border-radius:6px;background:#05070D;border:1px solid #F7C948;color:#DDE4F0;opacity:0;transition:opacity .15s;' +
    'font:600 12px var(--f-head,sans-serif);letter-spacing:1px;text-transform:uppercase;z-index:20}' +
    '.rft .tip b{color:#F7C948}' +
    '.rft:hover .tip,.rft:focus-visible .tip{opacity:1}' +
    '@media (prefers-reduced-motion: reduce){.rft .sw{transition:none}.rft:hover .sw,.rft:focus-visible .sw{transform:none}}' +
    // phones: room for the two most recent titles
    '@media (max-width:420px){.rafters{margin-left:6px;gap:6px;padding:0 4px}.rft{width:32px}.rft img,.rft .mono{width:22px;height:22px}.rft .yr{font-size:7.5px;letter-spacing:0}' +
    '.rft:nth-last-of-type(n+3){display:none}.rft .tip{display:none}}' +
    // the smallest phones: a touch smaller title so the banners don't cover it
    '@media (max-width:380px){.top .logo{font-size:17px}.rafters{margin-left:2px}}';
  document.head.appendChild(css);

  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function logo(c) {
    var o = D.owners[c.champ.owner] || {};
    return (HAND.eraLogos || {})[o.name + ':' + c.season] || (HAND.logos || {})[o.name] || o.logo ||
      (o.avatar ? 'https://sleepercdn.com/avatars/thumb/' + o.avatar : null);
  }

  var box = document.createElement('div');
  box.className = 'rafters';
  box.setAttribute('aria-label', 'League champions');
  box.innerHTML = done.map(function (c, i) {
    var src = logo(c), wk = c.final && c.final.week, team = c.champ.team;
    var href = wk ? 'scores.html#s' + c.season + '-w' + wk + '-o' + c.champ.owner : 'records.html';
    var initials = team.split(/\s+/).map(function (w) { return w[0]; }).join('').slice(0, 2).toUpperCase();
    return '<a class="rft" href="' + href + '" style="--bc:' + COLORS[i % COLORS.length] + '" ' +
      'aria-label="' + esc(c.season + ' champions, ' + team + ': see the championship game') + '">' +
      '<span class="sw"><span class="rod"></span><span class="cloth">' +
      (src ? '<img src="' + esc(src) + '" alt="">' : '<span class="mono">' + esc(initials) + '</span>') +
      '<span class="yr">' + c.season + '</span></span></span>' +
      '<span class="tip"><b>' + c.season + '</b> ' + esc(team) + ' · title game ▸</span></a>';
  }).join('');

  var brand = document.getElementById('brand') || document.querySelector('.top .logo');
  if (brand && brand.parentNode) brand.parentNode.insertBefore(box, brand.nextSibling);
})();
