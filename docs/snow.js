// Falling snow behind every page (owner's Christmas request, 2026-12-09). A fixed canvas sits
// under all the content (z-index -1) and never takes a click or a touch (pointer-events none).
// Runs in December only, pauses while the tab is hidden, and is lighter for reduced motion.
(function () {
  if (!(function (d) { return d.getMonth() === 11 && d.getDate() <= 25; })(new Date())) return; // Dec 1-25 only (owner, 2026-12-23)
  var cv = document.createElement('canvas');
  cv.setAttribute('aria-hidden', 'true');
  cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:-1';
  var ctx = cv.getContext('2d');
  if (!ctx) return;
  var calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var W = 0, H = 0, dpr = 1, flakes = [], raf = 0, last = 0;
  function flake(top) {
    var r = Math.random() * 2.4 + (W < 700 ? 1.3 : 0.9);
    return { x: Math.random() * W, y: top ? -10 : Math.random() * H, r: r,
      vy: (calm ? 8 : 18) + r * (calm ? 6 : 14), sway: Math.random() * 20 + 8,
      ph: Math.random() * 6.28, sp: Math.random() * 0.8 + 0.3, a: Math.random() * 0.4 + 0.55 };
  }
  function size() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var want = calm ? 40 : Math.max(70, Math.min(150, Math.round(W * H / 8000)));
    while (flakes.length < want) flakes.push(flake(false));
    flakes.length = want;
  }
  function frame(t) {
    var dt = Math.min(0.05, (t - (last || t)) / 1000); last = t;
    ctx.clearRect(0, 0, W, H);
    for (var i = 0; i < flakes.length; i++) {
      var f = flakes[i];
      f.y += f.vy * dt; f.ph += f.sp * dt;
      var x = f.x + Math.sin(f.ph) * f.sway;
      if (f.y - f.r > H) { flakes[i] = flake(true); continue; }
      ctx.globalAlpha = f.a;
      ctx.beginPath(); ctx.arc(x, f.y, f.r, 0, 6.2832); ctx.fillStyle = '#fff'; ctx.fill();
    }
    raf = requestAnimationFrame(frame);
  }
  function start() { if (!raf) { last = 0; raf = requestAnimationFrame(frame); } }
  function stop() { cancelAnimationFrame(raf); raf = 0; }
  function init() {
    document.body.insertBefore(cv, document.body.firstChild);
    size(); start();
    addEventListener('resize', size);
    document.addEventListener('visibilitychange', function () { document.hidden ? stop() : start(); });
  }
  document.body ? init() : document.addEventListener('DOMContentLoaded', init);
})();
