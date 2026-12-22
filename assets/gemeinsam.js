/* Gemeinsames Verhalten aller Seiten. Stile dazu in gemeinsam.css. */

/* ── MENÜ ── ein Tipp daneben schließt es, bisher ging das nur über den Knopf und Esc */
document.addEventListener('click', e => {
  const menue = document.getElementById('navMobile');
  const knopf = document.getElementById('navHamburger');
  if (menue && knopf && menue.classList.contains('open') && !menue.contains(e.target) && !knopf.contains(e.target)) knopf.click();
});

/* ── ANKER ── Wer mit #termine oder #datenschutz auf eine Seite kommt, steht sofort
   dort. Das sanfte Rollen der Seiten raste sonst erst über alles hinweg. */
(function () {
  const ziel = document.getElementById(decodeURIComponent(location.hash.slice(1)));
  const [aufruf] = performance.getEntriesByType('navigation');
  if (ziel && aufruf?.type === 'navigate') ziel.scrollIntoView({ behavior: 'instant' });
})();

/* ── TERMINE ──
   Der Abruf aus dem Buchungsportal läuft nur alle drei Tage. Was dazwischen
   vorbeigeht, nimmt die Seite selbst heraus:
   - data-bis="JJJJ-MM-TT"  letzter Tag, an dem der Eintrag noch gilt
   - data-naechster         zeigt nur sein erstes Kind, die anderen rücken nach */
(function () {
  const jetzt = new Date();
  const heute = [jetzt.getFullYear(), jetzt.getMonth() + 1, jetzt.getDate()]
    .map(n => String(n).padStart(2, '0')).join('-');

  document.querySelectorAll('[data-bis]').forEach(el => {
    if (el.dataset.bis < heute) el.remove();
  });
  document.querySelectorAll('[data-naechster]').forEach(reihe => {
    [...reihe.children].forEach((el, i) => { el.hidden = i > 0; });
    reihe.hidden = !reihe.children.length;
  });
  document.querySelectorAll('.termine-reihe, .gruppe-termine').forEach(liste => {
    if (liste.children.length) return;
    const leer = document.createElement('p');
    leer.className = 'termine-leer';
    leer.textContent = 'Neue Termine folgen.';
    liste.replaceWith(leer);
  });
})();

/* ── EINSTEIN ──
   Ein Tipp aufs Logo in der Fußzeile, und er bellt. Zeichnung und Ton liegen in
   einstein.js und wuff.wav und werden erst dann geladen. */
(function () {
  let ton = null;
  document.querySelectorAll('.seitenfuss-logo[data-einstein]').forEach(logo => {
    const knopf = document.createElement('button');
    knopf.type = 'button';
    knopf.className = logo.className;
    knopf.setAttribute('aria-label', 'Einstein bellen lassen');
    knopf.append(...logo.childNodes);
    logo.replaceWith(knopf);
    knopf.addEventListener('click', () => {
      /* Muss im Klick selbst passieren, sonst erlaubt Safari keinen Ton. */
      const Klang = window.AudioContext || window.webkitAudioContext;
      if (Klang) { ton ||= new Klang(); ton.resume(); }
      import('./einstein.js').then(m => m.belle(knopf, { ton }));
    });
  });
})();
