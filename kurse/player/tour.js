/* Kursübersicht als Bergtour

   Ein Kurs, dessen Module Stationen sind („station“ in kurs.json, etwa acht
   Wochen), zeigt über seiner Lektionsliste eine Karte: Der Hund steht dort, wo es
   weitergeht, darunter liegt die Woche mit ihren Trainingskarten. Eine Kursseite
   bekommt das, indem sie tour.css und tour.js einbindet und die Teile mit den ids
   unten mitbringt; zugang.js ruft dann Tour.zeige auf.

   Zum Weg gehören alle Lektionen bis zur letzten Station. Was danach kommt, liegt
   abseits (Bonus). Weiter geht es hinter der letzten abgeschlossenen Lektion, nicht
   bei der zuletzt geöffneten: Wer einmal in Woche 8 hineinschaut, soll deshalb
   nicht dort stehen.

   Die Zeichnung ist die Szene „route“ des Kurses. Sie bringt unter stationen die
   Punkte des Wegs mit, als Erstes den Start. Lässt sie sich nicht laden, bleibt
   alles andere stehen. */
window.Tour = (function () {
  'use strict';

  const Kurs = window.Kurs;
  const element = Kurs.element;
  const $ = function (id) { return document.getElementById(id); };

  /* Wo steht ihr? fortschritt(id) liefert { schritt, anzahl, fertig } */
  function lies(kurs, fortschritt) {
    const lektionen = Kurs.alleLektionen(kurs)
      .filter(function (l) { return !l.geplant || Kurs.klartext; })
      .map(function (l) { return Object.assign(l, fortschritt(l.id)); });
    const stationen = kurs.module.filter(function (m) { return m.station; }).map(function (m) {
      const eigene = lektionen.filter(function (l) { return l.modul === m; });
      return { modul: m, lektionen: eigene, fertig: eigene.length > 0 && eigene.every(function (l) { return l.fertig; }) };
    });
    const ende = lektionen.map(function (l) { return !!l.modul.station; }).lastIndexOf(true) + 1;
    const weg = lektionen.slice(0, ende);
    const abseits = lektionen.slice(ende);
    const offen = function (l) { return !l.fertig; };
    const letzte = weg.map(function (l) { return l.fertig; }).lastIndexOf(true);
    const naechste = letzte === -1
      ? weg.find(function (l) { return l.schritt > 0; }) || weg[0]
      : weg.slice(letzte + 1).find(offen) || weg.find(offen);
    return {
      stationen: stationen,
      lektionen: lektionen,
      oben: !naechste,
      ziel: naechste || abseits.find(offen),
      /* 0 = noch vor der ersten Station */
      ort: naechste ? stationen.findIndex(function (s) { return s.modul === naechste.modul; }) + 1 : stationen.length
    };
  }

  function begonnen(l) { return l.fertig || l.schritt > 0; }
  /* „Woche 3 · Find your balance“ → „Woche 3“ */
  function kurzname(modul) { return (modul.marke || modul.titel).split(' · ')[0]; }
  /* Weiter genau dort, wo zuletzt Schluss war */
  function weiterLink(l) { return Kurs.lektionsLink(l.id) + (!l.fertig && l.schritt > 0 ? '#schritt-' + l.schritt : ''); }

  function zeigeKnopf(stand) {
    const knopf = $('tour-weiter');
    const l = stand.ziel;
    knopf.hidden = !l;
    if (!l) return;
    knopf.href = weiterLink(l);
    if (stand.oben) knopf.textContent = 'Weiter mit „' + l.titel + '“';
    else if (stand.ort === 0) knopf.textContent = stand.lektionen.some(begonnen) ? 'Weiter' : 'Los geht’s';
    else if (stand.stationen[stand.ort - 1].lektionen.some(begonnen)) knopf.textContent = 'Weiter in ' + kurzname(l.modul);
    else knopf.textContent = kurzname(l.modul) + ' starten';
  }

  function stationsPunkt(s, nr, aktuell) {
    const punkt = element('li', s.fertig ? 'fertig' : '');
    if (aktuell) { punkt.classList.add('aktuell'); punkt.setAttribute('aria-current', 'step'); }
    const link = element('a', 'station-link');
    link.href = weiterLink(s.lektionen.find(function (l) { return !l.fertig; }) || s.lektionen[0]);
    const nummer = element('span', 'st-nr');
    nummer.append(s.fertig ? Kurs.symbol('i-haken') : String(nr));
    const worte = element('span', 'st-worte');
    worte.append(
      element('span', 'st-woche', kurzname(s.modul) + (s.fertig ? ' · geschafft' : '')),
      element('span', 'st-name', s.modul.station),
      element('span', 'st-lang', s.modul.titel));
    link.append(nummer, worte);
    punkt.append(link);
    return punkt;
  }

  /* Zeichnung aus kurs.json: { figur, wahl: { … }, text } */
  function zeichnung(k) {
    const f = element('figure');
    f.dataset.figur = k.figur;
    Object.keys(k.wahl || {}).forEach(function (name) { f.dataset[name] = k.wahl[name]; });
    f.dataset.text = k.text || '';
    return f;
  }

  function zeigeWoche(stand) {
    const l = stand.ziel || stand.lektionen[stand.lektionen.length - 1];
    const modul = l.modul;
    const eigene = stand.lektionen.filter(function (x) { return x.modul === modul; });
    $('woche-marke').textContent = modul.marke || modul.titel;
    const titel = element('a', '', Kurs.ohneUmbruch(l.titel));
    titel.href = Kurs.lektionsLink(l.id);
    $('woche-titel').replaceChildren(titel);

    const mitten = !l.fertig && l.schritt > 0 && l.anzahl > 0;
    const zeile = element('p');
    if (mitten) zeile.append(element('span', '', 'Schritt ' + l.schritt + ' von ' + l.anzahl));
    if (l.dauer) zeile.append(element('span', '', l.dauer));
    $('woche-stand').replaceChildren(zeile);
    if (mitten) {
      const balken = element('div', 'woche-balken');
      balken.setAttribute('aria-hidden', 'true');
      for (let i = 1; i <= l.anzahl; i++) balken.append(element('i', i <= l.schritt ? 'da' : ''));
      $('woche-stand').append(balken);
    }
    const mitNotiz = eigene.find(function (x) { return x.notiz; });
    $('woche-notiz').hidden = !mitNotiz;
    if (mitNotiz) $('woche-notiz').href = Kurs.lektionsLink(mitNotiz.id) + '#schritt-' + mitNotiz.notiz;

    const karten = $('woche-karten');
    const alle = [];
    eigene.forEach(function (x) { (x.karten || []).forEach(function (k) { alle.push([x, k]); }); });
    karten.hidden = alle.length === 0;
    karten.style.setProperty('--karten', alle.length);
    karten.replaceChildren(element('h3', '', modul.kartentitel || 'Trainingskarten für unterwegs'));
    alle.forEach(function (paar) {
      const link = element('a');
      link.href = Kurs.lektionsLink(paar[0].id) + (paar[1].schritt ? '#schritt-' + paar[1].schritt : '');
      link.append(zeichnung(paar[1]), element('span', '', paar[1].titel));
      karten.append(link);
    });
  }

  function setzePunkt(e, punkt) {
    e.style.setProperty('--x', punkt[0]);
    e.style.setProperty('--y', punkt[1]);
  }

  async function zeige(kurs, fortschritt) {
    /* Beim Einsprechen zählt die Liste mit dem Aufnahmestand; sie soll gleich oben stehen */
    if (Kurs.aufnahme) { $('tour').hidden = true; return; }
    const stand = lies(kurs, fortschritt);
    zeigeKnopf(stand);
    zeigeWoche(stand);
    const liste = $('stationen');
    liste.replaceChildren.apply(liste, stand.stationen.map(function (s, i) { return stationsPunkt(s, i + 1, i + 1 === stand.ort); }));
    try {
      const Figuren = await Kurs.ladeFiguren(kurs);
      const punkte = Figuren.szenen.route.stationen;
      Array.from(liste.children).forEach(function (li, i) { setzePunkt(li, punkte[i + 1]); });
      const schild = element('span', 'hier' + (stand.ort < 3 ? ' rechts' : ''), stand.oben ? 'Ihr seid oben' : 'Ihr seid hier');
      setzePunkt($('tour-karte'), punkte[stand.ort]);
      $('tour-karte').querySelector('.tour-blatt').replaceChildren(zeichnung({
        figur: 'route', wahl: { station: stand.ort, bis: stand.ort },
        text: 'Höhenprofil einer Bergtour mit ' + stand.stationen.length + ' Stationen. ' + (stand.ort ? 'Der Hund steht an Station ' + stand.ort + '.' : 'Der Hund steht am Start.')
      }), schild);
      Figuren.starte($('uebersicht'));
    } catch (e) {
      console.error('Tour ohne Zeichnungen:', e);
      $('uebersicht').classList.add('ohne-zeichnung');
    }
  }

  return { zeige: zeige };
})();
