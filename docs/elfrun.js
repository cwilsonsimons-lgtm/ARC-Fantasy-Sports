// Elves running along the top of the standings table in December (owner's request, 2026-12-09:
// "a lot simpler, you just see the elves running and playing on the top of the standings part").
// A red elf with the ball, two green elves chasing, Santa the referee trailing; they loop across the
// table's top edge, on desktop only. Art is in art/elf-bowl/. Never takes a click; holds still for reduced motion.
(function () {
  if (new Date().getMonth() !== 11) return;
  var css = document.createElement('style');
  css.textContent =
    '.elfrun{position:relative;height:var(--eh);margin-bottom:-3px;overflow:hidden;pointer-events:none;--eh:clamp(44px,11vw,60px)}' +
    '.elfrun .er{position:absolute;bottom:0;left:0;height:var(--eh);animation:er-go var(--ed,11s) linear infinite}' +
    '.elfrun .er img{display:block;height:100%;width:auto;animation:er-bob .32s ease-in-out infinite alternate;transform-origin:50% 100%}' +
    '.elfrun .er.s{height:calc(var(--eh) * 1.08)}' +
    '@media (max-width:820px){.elfrun{display:none}}' + // desktop only (owner's request)
    '@keyframes er-go{from{left:-80px}to{left:calc(100% + 20px)}}' +
    '@keyframes er-bob{from{transform:translateY(0) rotate(-4deg)}to{transform:translateY(-12%) rotate(4deg)}}' +
    '@media (prefers-reduced-motion: reduce){.elfrun .er,.elfrun .er img{animation:none}' +
    '.elfrun .er:nth-child(1){left:62%}.elfrun .er:nth-child(2){left:44%}.elfrun .er:nth-child(3){left:30%}.elfrun .er:nth-child(4){left:10%}}';
  document.head.appendChild(css);

  var strip = document.createElement('div');
  strip.className = 'elfrun';
  strip.setAttribute('aria-hidden', 'true');
  // [sprite, pixels behind the leader, extra class]
  var CAST = [['elf-red', 0, ''], ['elf-green', 78, ''], ['elf-green', 150, ''], ['santa-ref', 270, ' s']], SPEED = 95;
  CAST.forEach(function (a, i) {
    var d = document.createElement('div');
    d.className = 'er' + a[2]; d.gap = a[1];
    d.innerHTML = '<img src="art/elf-bowl/' + a[0] + '.webp" alt="" style="animation-delay:-' + (i * 0.11) + 's">';
    strip.appendChild(d);
  });

  // The standings page re-renders its table (season tabs), so keep the strip just above it.
  function mount() {
    var tw = document.querySelector('.tw');
    if (!tw || strip.nextElementSibling === tw) return;
    tw.parentNode.insertBefore(strip, tw);
    pace(tw.clientWidth);
  }
  // Same running speed on every screen, and the chasers stay the same distance back.
  function pace(w) {
    if (!w || w === strip.w) return; strip.w = w;
    var dur = (w + 100) / SPEED, last = CAST[CAST.length - 1][1];
    strip.style.setProperty('--ed', dur + 's');
    [].forEach.call(strip.children, function (d) { d.style.animationDelay = -((last - d.gap) / SPEED + 0.5) + 's'; });
  }
  function init() {
    mount();
    var q = 0;
    new MutationObserver(function () { if (!q) q = setTimeout(function () { q = 0; mount(); }, 60); })
      .observe(document.body, { childList: true, subtree: true });
    addEventListener('resize', function () { var tw = document.querySelector('.tw'); if (tw) pace(tw.clientWidth); });
  }
  document.body ? init() : document.addEventListener('DOMContentLoaded', init);
})();
