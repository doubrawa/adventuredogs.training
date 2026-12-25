/* Gemeinsames Verhalten aller Seiten. Stile dazu in gemeinsam.css. */

/* ── MENÜ ── ein Tipp daneben schließt es, bisher ging das nur über den Knopf und Esc */
document.addEventListener('click', e => {
  const menue = document.getElementById('navMobile');
  const knopf = document.getElementById('navHamburger');
  if (menue && knopf && menue.classList.contains('open') && !menue.contains(e.target) && !knopf.contains(e.target)) knopf.click();
});

/* ── ANKER ── Wer mit #termine oder #datenschutz auf eine Seite kommt, steht sofort
   dort. Das sanfte Rollen der Seiten raste sonst erst über alles hinweg.
   Ohne decodeURIComponent: Alle ids sind reines ASCII, und bei einem einzelnen %
   im Anker bräche es hier ab, bevor unten die alten Termine verschwinden. */
(function () {
  const ziel = document.getElementById(location.hash.slice(1));
  const [aufruf] = performance.getEntriesByType('navigation');
  if (ziel && aufruf?.type === 'navigate') ziel.scrollIntoView({ behavior: 'instant' });
})();

/* ── TERMINE ──
   Der Abruf aus dem Buchungsportal läuft nur alle drei Tage. Was dazwischen
   vorbeigeht, nimmt die Seite selbst heraus:
   - data-bis="JJJJ-MM-TT"        letzter Tag, an dem der Eintrag noch gilt
   - data-bis="JJJJ-MM-TTThh:mm"  Ende des Termins, danach ist der Eintrag weg
   - data-naechster               zeigt nur sein erstes Kind, die anderen rücken nach */
(function () {
  const uhr = new Date();
  const zwei = n => String(n).padStart(2, '0');
  const jetzt = `${uhr.getFullYear()}-${zwei(uhr.getMonth() + 1)}-${zwei(uhr.getDate())}T${zwei(uhr.getHours())}:${zwei(uhr.getMinutes())}`;

  document.querySelectorAll('[data-bis]').forEach(el => {
    const bis = el.dataset.bis;
    if (bis < jetzt.slice(0, bis.length)) el.remove();   // ohne Uhrzeit zählt nur der Tag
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
