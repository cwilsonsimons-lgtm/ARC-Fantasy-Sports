// Santa and the elves beside the Standings title in December (owner's request, 2026-12-09, from
// their mockup): a big Santa the referee, a green elf chasing the red elf with the ball, in the gap
// between the title and the tree. They stand still and only run while the mouse is over them.
// Desktop only. Art is in art/elf-bowl/.
(function () {
  if (!(function (d) { return d.getMonth() === 11 && d.getDate() <= 25; })(new Date())) return; // Dec 1-25 only (owner, 2026-12-23)
  var css = document.createElement('style');
  css.textContent =
    '.elfgang{position:relative;flex:none;width:340px;height:150px;margin:-34px 0 -46px auto;cursor:default}' +
    '.elfgang .eg{position:absolute;bottom:0;transform-origin:50% 100%}' +
    '.elfgang .eg img{display:block;height:100%;width:auto;transform-origin:50% 100%}' +
    '.elfgang .santa{left:0;height:140px;bottom:4px}' +
    '.elfgang .green{left:170px;height:76px}' +
    '.elfgang .red{left:262px;height:76px}' +
    '.elfgang:hover .eg img{animation:eg-bob .3s ease-in-out infinite alternate}' +
    '.elfgang:hover .green img{animation-delay:-.1s}.elfgang:hover .red img{animation-delay:-.2s}' +
    '.elfgang:hover .green{animation:eg-chase 1.6s ease-in-out infinite}' +
    '.elfgang:hover .red{animation:eg-juke 1.6s ease-in-out infinite}' +
    '.elfgang:hover .santa{animation:eg-trail 1.6s ease-in-out infinite}' +
    '@keyframes eg-bob{from{transform:translateY(0) rotate(-4deg)}to{transform:translateY(-10%) rotate(4deg)}}' +
    '@keyframes eg-chase{0%,100%{transform:translateX(0)}50%{transform:translateX(26px)}}' +
    '@keyframes eg-juke{0%,100%{transform:translateX(0)}40%{transform:translateX(14px) translateY(-6px)}70%{transform:translateX(30px)}}' +
    '@keyframes eg-trail{0%,100%{transform:translateX(0)}50%{transform:translateX(16px)}}' +
    '.elfgang+.xtree{margin-left:0}' +
    '@media (max-width:1060px){.elfgang{display:none}}' + // desktop only (owner's request)
    '@media (prefers-reduced-motion: reduce){.elfgang:hover .eg,.elfgang:hover .eg img{animation:none}}';
  document.head.appendChild(css);

  var gang = document.createElement('div');
  gang.className = 'elfgang';
  gang.setAttribute('aria-hidden', 'true');
  gang.innerHTML = '<div class="eg santa"><img src="art/elf-bowl/santa-ref.webp" alt=""></div>' +
    '<div class="eg green"><img src="art/elf-bowl/elf-green.webp" alt=""></div>' +
    '<div class="eg red"><img src="art/elf-bowl/elf-red.webp" alt=""></div>';

  // The standings page re-renders its header (season tabs), so keep the gang right after the title.
  function mount() {
    var h1 = document.querySelector('.head h1');
    if (!h1 || h1.nextElementSibling === gang) return;
    h1.parentNode.insertBefore(gang, h1.nextSibling);
  }
  function init() {
    mount();
    var q = 0;
    new MutationObserver(function () { if (!q) q = setTimeout(function () { q = 0; mount(); }, 60); })
      .observe(document.body, { childList: true, subtree: true });
  }
  document.body ? init() : document.addEventListener('DOMContentLoaded', init);
})();
