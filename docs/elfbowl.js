// The North Pole Bowl (owner's request, 2026-12-09): an animated scene on the home page, under the
// headline, of red elves playing green elves with Santa as the referee. Two plays loop: a red
// touchdown, then a green goal-line stop. Art is in art/elf-bowl/; the field is drawn here.
// December only. It pauses offscreen and with the tab hidden, and holds still for reduced motion.
(function () {
  if (new Date().getMonth() !== 11) return;
  var calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var css = document.createElement('style');
  css.textContent =
    '.eb{position:relative;margin:26px 0 0;height:clamp(210px,40vw,400px);border:2px solid var(--gold,#F7C948);border-radius:14px;overflow:hidden;' +
    'background:linear-gradient(180deg,#0B1530 0,#13224A 20%,#1E6B34 20.5%,#2C8A43 60%,#247A3B 100%);box-shadow:0 10px 30px rgba(0,0,0,.35)}' +
    '.eb:before{content:"";position:absolute;left:0;right:0;top:20.5%;bottom:0;background:' +
    'repeating-linear-gradient(90deg,transparent 0 calc(10% - 2px),rgba(255,255,255,.55) calc(10% - 2px) 10%),' +
    'radial-gradient(circle at 20% 40%,rgba(255,255,255,.18) 0 2px,transparent 3px) 0 0/36px 28px}' +
    '.eb .ez{position:absolute;top:20.5%;bottom:0;right:0;width:10%;background:repeating-linear-gradient(135deg,#B3261E 0 14px,#E8E8E8 14px 28px);' +
    'opacity:.9;border-left:3px solid #fff}' +
    '.eb .ez span{position:absolute;inset:0;display:grid;place-items:center;writing-mode:vertical-rl;font:900 clamp(11px,2.2vw,16px) var(--f-head,sans-serif);' +
    'letter-spacing:3px;color:#fff;text-shadow:0 2px 0 #7A1410}' +
    '.eb .stands{position:absolute;left:0;right:0;top:0;height:20%;background:radial-gradient(circle,#F7C948 0 1.5px,transparent 2.5px) 0 0/22px 14px,' +
    'radial-gradient(circle,#FF5A5A 0 1.5px,transparent 2.5px) 11px 7px/22px 14px;opacity:.55}' +
    '.eb .sb{position:absolute;left:12px;top:10px;z-index:5;display:flex;gap:10px;align-items:center;padding:5px 10px;border-radius:8px;' +
    'background:rgba(5,7,13,.85);border:1px solid #2A3550;font:700 clamp(10px,2.4vw,13px) var(--f-head,sans-serif);letter-spacing:1.5px;color:#DDE4F0;text-transform:uppercase}' +
    '.eb .sb b{font-family:var(--f-pixel,monospace);font-size:1.1em}.eb .sb .r{color:#FF6B6B}.eb .sb .g{color:#5BE37D}' +
    '.eb .act{position:absolute;left:0;top:0;will-change:transform;pointer-events:none}' +
    '.eb .act img{display:block;height:100%;width:auto}' +
    '.eb .act.fl img{transform:scaleX(-1)}' +
    '.eb .call{position:absolute;left:50%;top:38%;z-index:40;transform:translate(-50%,-50%) scale(.2);opacity:0;' +
    'font:900 italic clamp(26px,7vw,54px) var(--f-display,var(--f-head,sans-serif));letter-spacing:1px;color:#F7C948;white-space:nowrap;' +
    'text-shadow:0 3px 0 #B3261E,0 6px 18px rgba(0,0,0,.6);transition:transform .35s cubic-bezier(.2,1.6,.4,1),opacity .2s}' +
    '.eb .call.on{opacity:1;transform:translate(-50%,-50%) scale(1)}' +
    '.eb .tweet{position:absolute;z-index:41;padding:3px 8px;border-radius:10px;background:#fff;color:#0B1020;font:800 clamp(10px,2.4vw,13px) var(--f-head,sans-serif);' +
    'letter-spacing:1px;opacity:0;transition:opacity .15s}.eb .tweet.on{opacity:1}';
  document.head.appendChild(css);

  var A = 'art/elf-bowl/';
  var sec = document.createElement('section');
  sec.className = 'eb';
  sec.setAttribute('aria-label', 'The North Pole Bowl: red elves play green elves while Santa referees');
  sec.innerHTML = '<div class="stands"></div><div class="ez"><span>NORTH POLE</span></div>' +
    '<div class="sb">North Pole Bowl <span class="r">Red <b data-r>0</b></span><span class="g">Green <b data-g>0</b></span></div>' +
    '<div class="call"></div><div class="tweet">TWEET!</div>';
  function actor(img, flip, h) {
    var d = document.createElement('div');
    d.className = 'act' + (flip ? ' fl' : '');
    d.innerHTML = '<img src="' + A + img + '.webp" alt="">';
    d.h = h; sec.appendChild(d); return d;
  }
  // h = height as a share of the scene's height
  var carrier = actor('elf-red', false, 0.36);
  var defA = actor('elf-green', true, 0.34), defB = actor('elf-green', true, 0.34), chaser = actor('elf-green', false, 0.36);
  var santa = actor('santa-ref', false, 0.38);
  var call = sec.querySelector('.call'), tweet = sec.querySelector('.tweet');
  var rEl = sec.querySelector('[data-r]'), gEl = sec.querySelector('[data-g]');

  var LOOP = 8.2, score = { r: 0, g: 0 }, play = 0, W = 0, H = 0;
  function lerp(a, b, t) { return a + (b - a) * Math.max(0, Math.min(1, t)); }
  function ease(t) { t = Math.max(0, Math.min(1, t)); return t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
  function seg(t, a, b) { return (t - a) / (b - a); }
  // place an actor: x,y = feet position as shares of width/height; run = stride phase or null; rot in degrees
  function put(el, x, y, run, rot, op) {
    var h = el.h * H, bob = 0, tilt = rot || 0;
    if (run != null) { bob = -Math.abs(Math.sin(run * 9)) * h * 0.06; tilt += Math.sin(run * 9) * 4; }
    var w = el.firstChild.naturalWidth ? h * el.firstChild.naturalWidth / el.firstChild.naturalHeight : h;
    el.style.height = h + 'px';
    el.style.transform = 'translate(' + (x * W - w / 2) + 'px,' + (y * H - h + bob) + 'px) rotate(' + tilt + 'deg)';
    el.style.zIndex = Math.round(y * 20);
    el.style.opacity = op == null ? 1 : op;
  }
  function frame(T) {
    var t = T % LOOP, stop = play % 2 === 1, fade = t > LOOP - 0.5 ? (LOOP - t) / 0.5 : t < 0.3 ? t / 0.3 : 1;
    // carrier: runs from his own 10 to the end zone, hopping up a lane to juke the defenders
    var endX = stop ? 0.80 : 0.89, runEnd = stop ? 4.9 : 5.4;
    var cx = lerp(0.07, endX, ease(seg(t, 0.4, runEnd))), cy = 0.80 - Math.sin(Math.PI * Math.max(0, Math.min(1, seg(t, 1.9, 3.2)))) * 0.2;
    var tackled = stop && t > 4.9, scored = !stop && t > 5.4;
    // two defenders charge left, dive where he was and eat snow
    var dive = t > 2.3, dx = dive ? lerp(0.40, 0.31, seg(t, 2.3, 2.8)) : lerp(0.9, 0.40, ease(seg(t, 0.4, 2.3)));
    put(defA, dx, dive ? 0.84 : 0.80, dive ? null : t, dive ? lerp(0, -80, seg(t, 2.3, 2.6)) : 0, fade);
    put(defB, dx + 0.07, dive ? 1.0 : 0.97, dive ? null : t + 0.2, dive ? lerp(0, -75, seg(t, 2.4, 2.7)) : 0, fade);
    // chaser comes from behind; on the stop play he catches the carrier at the 1
    var chx = stop ? lerp(-0.08, 0.76, ease(seg(t, 1.0, 4.9))) : lerp(-0.08, 0.72, ease(seg(t, 1.0, 5.6)));
    put(chaser, chx, tackled ? 0.82 : 0.78, tackled ? null : t + 0.5, tackled ? 35 : 0, fade);
    if (tackled) put(carrier, cx + 0.03, 0.84, null, 70, fade);
    else if (scored) put(carrier, cx, 0.74 - Math.abs(Math.sin((t - 5.4) * 6)) * 0.08, null, 0, fade);
    else put(carrier, cx, cy, t > 0.4 ? t : null, 0, fade);
    // Santa trails the ball on the far sideline, then makes the call
    var sx = Math.min(0.86, Math.max(0.12, cx - 0.12)), done = tackled || scored;
    put(santa, sx, 0.50, done ? null : t + 0.1, 0, fade);
    if (done) santa.style.transform += ' translateY(' + (-Math.abs(Math.sin(t * 5)) * H * 0.04) + 'px)';
    var on = done && t < LOOP - 0.6;
    call.textContent = stop ? 'STOPPED AT THE 1!' : 'TOUCHDOWN!';
    call.classList.toggle('on', on);
    tweet.classList.toggle('on', on && Math.sin(t * 8) > -0.3);
    tweet.style.left = (sx * W + santa.h * H * 0.2) + 'px'; tweet.style.top = (0.50 * H - santa.h * H * 0.95) + 'px';
    if (scored && !frame.counted) { score.r += 7; rEl.textContent = score.r; frame.counted = true; }
  }

  var raf = 0, t0 = 0, last = 0, seen = true;
  function tick(now) {
    if (!t0) t0 = now;
    var T = (now - t0) / 1000, p = Math.floor(T / LOOP);
    if (p !== play) { play = p; frame.counted = false; if (score.r > 60) { score.r = 0; rEl.textContent = 0; } }
    frame(T); raf = requestAnimationFrame(tick);
  }
  function size() { W = sec.clientWidth; H = sec.clientHeight; }
  function start() { if (!raf && seen && !document.hidden) { t0 = 0; play = 0; frame.counted = false; raf = requestAnimationFrame(tick); } }
  function stop() { cancelAnimationFrame(raf); raf = 0; }

  // The home page re-renders (live scores), so put the scene back under the headline whenever it drops out.
  function still() { size(); frame(5.0); }
  function mount() {
    var lead = document.querySelector('section.lead');
    if (!lead || (sec.isConnected && sec.previousElementSibling === lead)) return;
    lead.parentNode.insertBefore(sec, lead.nextSibling);
    size(); if (calm) { still(); setTimeout(still, 400); }
  }
  function init() {
    mount();
    var q = 0;
    new MutationObserver(function () { if (!q) q = setTimeout(function () { q = 0; mount(); }, 60); })
      .observe(document.body, { childList: true, subtree: true });
    addEventListener('resize', function () { size(); if (calm) still(); });
    if (calm) return;
    if (window.IntersectionObserver) new IntersectionObserver(function (es) {
      seen = es[0].isIntersecting; seen ? start() : stop();
    }).observe(sec);
    document.addEventListener('visibilitychange', function () { document.hidden ? stop() : start(); });
    start();
  }
  document.body ? init() : document.addEventListener('DOMContentLoaded', init);
})();
