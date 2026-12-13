/* My Moto Log - landing page: shows this family's letters; tapping the wheel spins it up, then opens the log. */
(function () {
  'use strict';
  var link = document.querySelector('.wheel');
  var fam = window.MML_SETTINGS;
  /* the home-screen label on iPhone: this family's letters (Android reads it from manifest.webmanifest) */
  (function () { var m = document.querySelector('meta[name="apple-mobile-web-app-title"]'); if (m && fam && fam.letters) m.setAttribute('content', fam.letters); })();

  if (link && fam && fam.mark) link.insertAdjacentHTML('beforebegin', fam.mark);   /* this family's letters, from settings.js */
  var svg = link && link.querySelector('svg');
  if (!svg) return;
  var still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var going = false;
  function turning() { return svg.getAnimations ? svg.getAnimations()[0] : null; }

  link.addEventListener('click', function (ev) {
    if (still || ev.metaKey || ev.ctrlKey || ev.shiftKey) return;   /* plain link */
    var an = turning();
    if (!an) return;
    ev.preventDefault();
    if (going) return;
    going = true;
    var t0 = performance.now(), ms = 650;
    (function step(t) {
      var k = Math.min(1, (t - t0) / ms);
      an.playbackRate = 1 + k * k * 44;
      if (k < 1) requestAnimationFrame(step); else location.href = link.href;
    })(t0);
  });
  window.addEventListener('pageshow', function () {
    going = false;
    var an = turning();
    if (an) an.playbackRate = 1;
  });
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(function () {});
})();
