/* Videofenster – zeigt die Videos einer Lektion groß über der Folie.

   Lädt nur mit, wenn eine Lektion Videos hat (Kurs.ladeVideofenster). Auf der Folie
   steht je Video ein Knopf:

     <p class="videos">
       <button type="button" class="knopf knopf-geist" data-video="video/lauf-abc.mp4">…Video ansehen</button>
     </p>

     data-video         Datei im Lektionsordner; sie lädt erst beim Öffnen (Kurs.videoLader)
     data-video-titel   Überschrift im Fenster; sonst der Titel der Folie oder, bei mehreren
                        Knöpfen nebeneinander, die Aufschrift des Knopfs
     data-video-ton     in diesem Video wird gesprochen

   Übungsvideos sind stumm und laufen in Schleife. Die Aufnahme der Folie läuft dabei
   weiter: Ihr Text erklärt genau das, was gerade zu sehen ist. Ein Video mit Ton hält
   sie an, bis das Fenster wieder zu ist, und bleibt am Ende stehen. */
(function () {
  'use strict';

  const Kurs = window.Kurs;
  const element = Kurs.element;
  const ZEITLUPE = 0.4;
  const FEINHEIT = 1000;   // Stufen des Reglers

  function symbolKnopf(klasse, symbole) {
    const k = element('button', klasse);
    k.type = 'button';
    symbole.forEach(function (name) { k.appendChild(Kurs.symbol(name)); });
    return k;
  }

  function starte(wurzel, hole, steuerung) {
    const knoepfe = Array.from(wurzel.querySelectorAll('[data-video]'));
    if (!knoepfe.length) return;

    /* ── Fenster ─────────────────────────────────────────────────────────── */
    const fenster = element('dialog', 'video-fenster');
    const titel = element('h2');
    const zu = symbolKnopf('rund video-zu', ['i-kreuz']);
    const bild = element('div', 'video-bild');
    const film = element('video');
    const stand = element('div', 'video-stand');
    const meldung = element('p');
    const balken = element('progress');
    const nochmal = element('button', 'knopf knopf-geist', 'Noch einmal versuchen');
    const leiste = element('div', 'video-leiste');
    const spielen = symbolKnopf('video-spielen', ['i-spielen', 'i-pause']);
    const regler = element('input');
    const zeitlupe = element('button', 'video-zeitlupe', 'Zeitlupe');

    titel.id = 'video-titel';
    fenster.setAttribute('aria-labelledby', titel.id);
    fenster.tabIndex = -1;
    zu.setAttribute('aria-label', 'Video schließen');
    film.playsInline = true;
    film.disablePictureInPicture = true;
    stand.setAttribute('role', 'status');
    nochmal.type = 'button';
    zeitlupe.type = 'button';
    regler.type = 'range';
    regler.min = '0';
    regler.max = String(FEINHEIT);
    regler.value = '0';
    regler.setAttribute('aria-label', 'Stelle im Video');

    const kopf = element('div', 'video-kopf');
    kopf.append(titel, zu);
    stand.append(meldung, balken, nochmal);
    bild.append(film, stand);
    leiste.append(spielen, regler, zeitlupe);
    fenster.append(kopf, bild, leiste);
    document.body.appendChild(fenster);

    /* ── Abspielen ───────────────────────────────────────────────────────── */
    let auftrag = 0;               // zählt hoch, wenn ein Video öffnet oder das Fenster schließt
    let offenerKnopf = null;
    let tonFortsetzen = null;
    let takt = 0;

    function zeigeSpielt() {
      fenster.classList.toggle('spielt', !film.paused);
      spielen.setAttribute('aria-label', film.paused ? 'Abspielen' : 'Anhalten');
    }
    function zeigeStelle() {
      if (film.duration) regler.value = String(Math.round(film.currentTime / film.duration * FEINHEIT));
    }
    /* Der Regler läuft mit jedem Bild mit; timeupdate käme nur viermal in der Sekunde */
    function laufe() {
      zeigeStelle();
      takt = film.paused ? 0 : requestAnimationFrame(laufe);
    }
    function spiele() {
      const versuch = film.play();
      if (versuch && versuch.catch) versuch.catch(zeigeSpielt);   // abgelehnt: Dann wartet „Abspielen“ auf einen Tipp
    }
    function schalte() { if (film.paused) spiele(); else film.pause(); }
    function setzeZeitlupe(an) {
      zeitlupe.setAttribute('aria-pressed', String(an));
      film.defaultPlaybackRate = film.playbackRate = an ? ZEITLUPE : 1;
    }
    function springe(sekunden) {
      film.currentTime = Math.max(0, Math.min(film.duration || 0, film.currentTime + sekunden));
      zeigeStelle();
    }

    film.addEventListener('play', function () { zeigeSpielt(); if (!takt) takt = requestAnimationFrame(laufe); });
    film.addEventListener('pause', zeigeSpielt);
    film.addEventListener('ended', zeigeSpielt);
    film.addEventListener('click', schalte);
    film.addEventListener('loadedmetadata', function () {
      bild.style.setProperty('--verhaeltnis', film.videoWidth / film.videoHeight);
      bild.style.setProperty('--breite', film.videoWidth);
      if (film.paused) zeigeStand('bereit');   // Start abgelehnt: Safari lädt dann erst nach dem Tipp auf „Abspielen“ weiter
    });
    film.addEventListener('loadeddata', function () { zeigeStand('bereit'); });
    film.addEventListener('error', function () { if (film.getAttribute('src')) zeigeStand('fehler'); });
    spielen.addEventListener('click', schalte);
    zeitlupe.addEventListener('click', function () { setzeZeitlupe(zeitlupe.getAttribute('aria-pressed') !== 'true'); });
    regler.addEventListener('input', function () { film.currentTime = Number(regler.value) / FEINHEIT * (film.duration || 0); });

    /* ── Laden ───────────────────────────────────────────────────────────── */
    /* laden, bereit oder fehler. Bis das Video da ist, sind die Bedienelemente aus */
    function zeigeStand(name) {
      fenster.dataset.stand = name;
      meldung.textContent = name === 'fehler' ? 'Das Video ließ sich gerade nicht laden. Prüf deine Internetverbindung.' : 'Video wird geladen …';
      balken.hidden = name === 'fehler';
      nochmal.hidden = name !== 'fehler';
      if (name === 'fehler') nochmal.focus();
      [spielen, regler, zeitlupe].forEach(function (k) { k.disabled = name !== 'bereit'; });
    }
    async function lade() {
      const meiner = ++auftrag;
      balken.removeAttribute('value');
      /* Der Fokus gehört dem Fenster: Auf einem Knopf, der gleich ausgeht, ginge er an die Seite dahinter verloren */
      fenster.focus();
      zeigeStand('laden');
      try {
        const adresse = await hole(offenerKnopf.dataset.video, function (anteil) { if (meiner === auftrag) balken.value = anteil; });
        if (meiner !== auftrag) return;   // inzwischen geschlossen
        film.src = adresse;
        spiele();
      } catch (e) {
        console.error(e);
        if (meiner === auftrag) zeigeStand('fehler');
      }
    }
    nochmal.addEventListener('click', lade);

    /* ── Öffnen und schließen ────────────────────────────────────────────── */
    function titelVon(knopf) {
      if (knopf.dataset.videoTitel) return knopf.dataset.videoTitel;
      const nachbarn = knopf.closest('.videos').querySelectorAll('[data-video]').length;
      return nachbarn > 1 ? knopf.textContent.trim() : knopf.closest('.schritt').dataset.titel;
    }
    function oeffne(knopf) {
      const mitTon = 'videoTon' in knopf.dataset;
      offenerKnopf = knopf;
      titel.textContent = titelVon(knopf);
      film.muted = !mitTon;
      film.loop = !mitTon;
      zeitlupe.hidden = mitTon;
      setzeZeitlupe(false);
      regler.value = '0';
      if (mitTon && steuerung) tonFortsetzen = steuerung.unterbrich();
      fenster.showModal();
      spiele();   // noch ohne Video, aber im Tipp selbst: Nach dem Laden ließe Safari es sonst nicht mehr von allein los
      lade();
    }
    fenster.addEventListener('close', function () {
      auftrag += 1;
      film.pause();
      film.removeAttribute('src');
      film.load();
      if (tonFortsetzen) tonFortsetzen();
      tonFortsetzen = null;
    });
    zu.addEventListener('click', function () { fenster.close(); });
    fenster.addEventListener('click', function (ev) { if (ev.target === fenster) fenster.close(); });   // neben das Fenster getippt
    /* Tasten gehören hier dem Video, nicht der Seite dahinter (dort startete R im Aufnahmemodus eine Aufnahme) */
    fenster.addEventListener('keydown', function (ev) {
      ev.stopPropagation();
      if (fenster.dataset.stand !== 'bereit' || ev.target === regler) return;
      if (ev.key === 'ArrowRight') springe(1);
      else if (ev.key === 'ArrowLeft') springe(-1);
      else if (ev.key === ' ' && !ev.target.closest('button')) { ev.preventDefault(); schalte(); }
    });

    /* Zum Vorlesen steht das Thema dabei; die Aufschrift muss für die Sprachsteuerung mit vorkommen */
    function nameVon(knopf) {
      const name = 'Video ansehen: ' + titelVon(knopf), schrift = knopf.textContent.trim();
      return name.toLowerCase().includes(schrift.toLowerCase()) ? name : name + ', ' + schrift;
    }
    knoepfe.forEach(function (knopf) {
      knopf.setAttribute('aria-haspopup', 'dialog');
      knopf.setAttribute('aria-label', nameVon(knopf));
      knopf.addEventListener('click', function () { oeffne(knopf); });
    });
  }

  window.Videofenster = { starte: starte };
})();
