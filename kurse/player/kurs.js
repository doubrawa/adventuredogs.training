/* Kurs – gemeinsame Grundlage für Zugangsseite, Lektionsseite und Arbeitsheft
   aller Onlinekurse unter kurse/<kurs>/.

   Welcher Kurs gerade läuft, sagt die Seite selbst am <html>-Element:
     data-kurs="geraeuschangst"   Name des Kurses (Adresse und Speicherbereich)
     data-kursbasis="./"          Weg von dieser Seite zur Startseite des Kurses

   Alle Kursinhalte liegen verschlüsselt unter kurse/<kurs>/daten/: AES-256-GCM mit
   einem Kursschlüssel, jede Datei als  [1 Byte Version][12 Byte IV][Daten+Tag].
   Jeder Zugangscode öffnet in daten/zugang.json ein eigenes Fach, in dem der
   Kursschlüssel liegt: PBKDF2-SHA256 über den Code, Salz je Fach,
   Zusatzdaten „adk-kurs:<Kennung>“. Die ersten vier Zeichen des Codes sind
   die Kennung des Fachs, die übrigen zwölf das Geheimnis (60 Bit).

   Gegenstück ist werkzeuge/bauen.mjs im privaten Kurs-Repo. Normalisierung,
   Formate, Zusatzdaten, die Schlüsselkennung und die Regel für eigene Dateien
   müssen auf beiden Seiten genau gleich bleiben.

   Außerdem steht hier, was alle drei Seiten brauchen: das Schema der Ablage
   im Gerät, das Laden einer Lektion samt ihrer Dateien, das Füllen eines
   Druckblatts, die Links zwischen den Seiten und kleine DOM-Bausteine.

   Klartext-Modus: Auf localhost mit ?klartext lädt die Seite die Quellen
   direkt aus /onlinekurs/<kurs>/, dem Kursordner im lokal geklonten privaten
   Repo – zum Ansehen und Prüfen, bevor etwas verschlüsselt wird. Online gibt es
   diesen Ordner nicht.

   Aufnahmemodus: Mit ?aufnahme (online wie lokal) lädt die Seite zusätzlich
   aufnahme.js, damit Julia und Lena die Sprechtexte direkt im Kurs einsprechen.
   Ohne den Schalter lädt nichts davon. */
(function () {
  'use strict';

  const seite = document.documentElement.dataset;
  if (!seite.kurs) throw new Error('Kursseite ohne data-kurs am <html>-Element');
  const KURS = seite.kurs;
  const basis = new URL(seite.kursbasis || './', location.href);
  const kodierer = new TextEncoder();

  const lokal = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  const schalterImLink = new URLSearchParams(location.search);
  const klartext = lokal && schalterImLink.has('klartext');
  const QUELLE = new URL('/onlinekurs/' + KURS + '/', location.origin);
  /* Der Wert von ?aufnahme=… zählt nur lokal: Er zeigt den Aufnahmemodus beim
     Testen auf einen Ersatzserver statt auf GitHub (siehe aufnahme.js). */
  const aufnahme = schalterImLink.has('aufnahme');
  const aufnahmeWert = schalterImLink.get('aufnahme') || '';
  /* Ordner des Abspielers: für Dateien, die eine Seite erst bei Bedarf nachlädt */
  const ABSPIELER = new URL('./', document.currentScript.src);

  /* ── Codes ─────────────────────────────────────────────────────────────── */
  function normalisiere(eingabe) {
    const s = String(eingabe || '').toUpperCase()
      .replace(/[\s\-_.·]/g, '')
      .replace(/O/g, '0')
      .replace(/[IL]/g, '1');
    return /^[0-9A-HJKMNP-TV-Z]{16}$/.test(s) ? s : null;
  }
  function formatiere(code) { return String(code).replace(/(.{4})(?=.)/g, '$1-'); }

  /* ── Bytes ─────────────────────────────────────────────────────────────── */
  function ausBase64(b64) {
    const roh = atob(b64);
    const bytes = new Uint8Array(roh.length);
    for (let i = 0; i < roh.length; i++) bytes[i] = roh.charCodeAt(i);
    return bytes;
  }
  function zuBase64(bytes) {
    let roh = '';
    for (let i = 0; i < bytes.length; i++) roh += String.fromCharCode(bytes[i]);
    return btoa(roh);
  }
  function alsHex(bytes) {
    return Array.from(bytes, function (b) { return (b < 16 ? '0' : '') + b.toString(16); }).join('');
  }

  /* ── Ablage im Gerät ───────────────────────────────────────────────────── */
  /* Jeder Kurs hat seinen eigenen Bereich; alle Schlüssel beginnen mit
     adk-kurs:<kurs>:
       code, schluessel, hinweis   Zugang (siehe unten, als Text)
       einstellungen:<name>        Tempo, Anhören oder Lesen (modus), automatisch weiter – für den ganzen Kurs
       <lektion>:<name>            Fortschritt (schritt, anzahl, fertig) und Übungsstände
       <lektion>:feld:<name>       Eingaben einer Lektion
       kurs:feld:<name>            kursweite Eingaben (data-feld="kurs:<name>")
       arbeitsheft:hund            Name auf dem Deckblatt des Hefts
     Die Werte stehen als JSON da. Lässt der Browser nichts speichern
     (privates Fenster, gesperrte Websitedaten), behält die Ablage den Wert
     wenigstens für diese Seite im Arbeitsspeicher. */
  const PRAEFIX = 'adk-kurs:' + KURS + ':';
  const notfall = Object.create(null);
  function ablage(bereich) {
    const voll = function (name) { return PRAEFIX + bereich + name; };
    return {
      lesen: function (name, ersatz) {
        const schluessel = voll(name);
        if (schluessel in notfall) return notfall[schluessel];
        try {
          const roh = localStorage.getItem(schluessel);
          if (roh !== null) return JSON.parse(roh);
        } catch (e) { /* gesperrt oder kein JSON */ }
        return ersatz;
      },
      schreiben: function (name, wert) {
        const schluessel = voll(name);
        try {
          localStorage.setItem(schluessel, JSON.stringify(wert));
          delete notfall[schluessel];
        } catch (e) {
          notfall[schluessel] = wert;
        }
      },
      loeschen: function (name) {
        const schluessel = voll(name);
        delete notfall[schluessel];
        try { localStorage.removeItem(schluessel); } catch (e) { /* gesperrt */ }
      }
    };
  }
  /* Ein Feldname mit „kurs:“ vorn gilt kursweit, alle anderen gehören ihrer
     Lektion. Ergebnis ist ein Name für ablage('') */
  function feldSchluessel(lektion, name) {
    return name.indexOf('kurs:') === 0 ? 'kurs:feld:' + name.slice(5) : lektion + ':feld:' + name;
  }

  /* ── Zugang im Speicher ────────────────────────────────────────────────── */
  const SPEICHER_CODE = PRAEFIX + 'code';
  const SPEICHER_SCHLUESSEL = PRAEFIX + 'schluessel';
  const SPEICHER_HINWEIS = PRAEFIX + 'hinweis';
  function lies(art, name) { try { return window[art].getItem(name); } catch (e) { return null; } }
  function schreib(art, name, wert) {
    try { window[art].setItem(name, wert); return true; } catch (e) { return false; }
  }
  function loesch(art, name) { try { window[art].removeItem(name); } catch (e) { /* gesperrt */ } }

  function gemerkterCode() { return lies('localStorage', SPEICHER_CODE) || lies('sessionStorage', SPEICHER_CODE); }
  function abmelden() {
    loesch('localStorage', SPEICHER_CODE);
    loesch('sessionStorage', SPEICHER_CODE);
    loesch('sessionStorage', SPEICHER_SCHLUESSEL);
  }
  /* Ein Code, der nicht mehr gilt, wird vergessen. Die Zugangsseite sagt
     beim nächsten Aufruf, warum – auch wenn eine Lektion es bemerkt hat. */
  function vergiss() {
    abmelden();
    schreib('sessionStorage', SPEICHER_HINWEIS, 'abgelaufen');
  }
  function hinweisAbholen() {
    const hinweis = lies('sessionStorage', SPEICHER_HINWEIS);
    loesch('sessionStorage', SPEICHER_HINWEIS);
    return hinweis;
  }

  /* ── Verschlüsselung ───────────────────────────────────────────────────── */
  function verfuegbar() { return klartext || !!(window.crypto && window.crypto.subtle && window.TextEncoder); }

  function grundFehler(grund) { const e = new Error(grund); e.grund = grund; return e; }

  async function oeffneFach(code, zugang) {
    const kennung = code.slice(0, 4);
    const fach = zugang && zugang.faecher && zugang.faecher[kennung];
    if (!fach) throw grundFehler('unbekannt');
    const basisSchluessel = await crypto.subtle.importKey('raw', kodierer.encode(code), 'PBKDF2', false, ['deriveKey']);
    const kek = await crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt: ausBase64(fach.salz), iterations: zugang.iterationen, hash: 'SHA-256' },
      basisSchluessel, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
    try {
      const roh = await crypto.subtle.decrypt(
        { name: 'AES-GCM', iv: ausBase64(fach.iv), additionalData: kodierer.encode('adk-kurs:' + kennung) },
        kek, ausBase64(fach.daten));
      return new Uint8Array(roh);
    } catch (e) {
      throw grundFehler('falsch');
    }
  }
  function alsSchluessel(roh) { return crypto.subtle.importKey('raw', roh, 'AES-GCM', false, ['decrypt']); }
  /* Kennung des Kursschlüssels, wie bauen.mjs sie in zugang.json schreibt:
     HMAC-SHA256(K, „adk-kurs-schluessel“), die ersten 8 Byte als Hex */
  async function schluesselKennung(roh) {
    const hmac = await crypto.subtle.importKey('raw', roh, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    const mac = await crypto.subtle.sign('HMAC', hmac, kodierer.encode('adk-kurs-schluessel'));
    return alsHex(new Uint8Array(mac)).slice(0, 16);
  }
  async function entschluessele(schluessel, puffer) {
    const b = new Uint8Array(puffer);
    if (b[0] !== 1) throw new Error('Unbekanntes Datenformat');
    return crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.subarray(1, 13) }, schluessel, b.subarray(13));
  }

  /* ── Laden ─────────────────────────────────────────────────────────────── */
  async function holeJson(url) {
    const r = await fetch(url, { cache: 'no-cache' });
    if (!r.ok) throw new Error('HTTP ' + r.status + ' bei ' + url);
    return r.json();
  }
  async function holeBinaer(url, frisch) {
    const r = await fetch(url, frisch ? { cache: 'no-cache' } : undefined);
    if (!r.ok) throw new Error('HTTP ' + r.status + ' bei ' + url);
    return r.arrayBuffer();
  }
  /* Große Datei holen; anteil(0 … 1) meldet zwischendurch, wie viel schon da ist */
  async function holeMitAnteil(url, anteil) {
    const r = await fetch(url);
    if (!r.ok) throw new Error('HTTP ' + r.status + ' bei ' + url);
    const gesamt = Number(r.headers.get('content-length'));
    if (!anteil || !gesamt || !r.body) return r.arrayBuffer();
    const leser = r.body.getReader();
    const stuecke = [];
    let da = 0;
    for (;;) {
      const stueck = await leser.read();
      if (stueck.done) return new Blob(stuecke).arrayBuffer();
      stuecke.push(stueck.value);
      da += stueck.value.length;
      anteil(Math.min(1, da / gesamt));
    }
  }

  /* Mit einem eingegebenen Code anmelden. Wirft Fehler mit .grund:
     form (kein gültiger Code), unbekannt (kein Fach), falsch (Fach passt nicht),
     speicher (der Browser lässt nichts speichern – dann gälte der Zugang nur
     auf dieser einen Seite, und jede Lektion schickte zurück zum Code). */
  async function anmelden(eingabe, dauerhaft) {
    const code = normalisiere(eingabe);
    if (!code) throw grundFehler('form');
    const zugang = await holeJson(new URL('daten/zugang.json', basis));
    const roh = await oeffneFach(code, zugang);
    abmelden();
    const gemerkt = schreib(dauerhaft ? 'localStorage' : 'sessionStorage', SPEICHER_CODE, code)
      && schreib('sessionStorage', SPEICHER_SCHLUESSEL, zuBase64(roh));
    if (!gemerkt) {
      abmelden();
      throw grundFehler('speicher');
    }
  }

  /* Kursschlüssel für diese Sitzung; null heißt: kein (gültiger) Zugang auf
     diesem Gerät. Jeder Aufruf gleicht mit der aktuellen zugang.json ab:
     Fehlt das Fach, ist der Code gesperrt. Passt die Schlüsselkennung nicht,
     gibt es einen neuen Kursschlüssel, und der gemerkte Code öffnet sein Fach
     neu – ein alter Sitzungsschlüssel bleibt so nicht hängen. */
  async function schluessel() {
    const code = gemerkterCode();
    if (!code) return null;
    const zugang = await holeJson(new URL('daten/zugang.json', basis));
    if (!zugang.faecher || !zugang.faecher[code.slice(0, 4)]) {
      vergiss();
      return null;
    }
    let roh = null;
    try { roh = ausBase64(lies('sessionStorage', SPEICHER_SCHLUESSEL) || ''); } catch (e) { /* kaputt: neu öffnen */ }
    if (roh && roh.length === 32 && await schluesselKennung(roh) === zugang.schluessel) return alsSchluessel(roh);
    loesch('sessionStorage', SPEICHER_SCHLUESSEL);
    try {
      roh = await oeffneFach(code, zugang);
    } catch (e) {
      if (e.grund) { vergiss(); return null; }
      throw e;
    }
    schreib('sessionStorage', SPEICHER_SCHLUESSEL, zuBase64(roh));
    return alsSchluessel(roh);
  }

  async function ladeDatei(k, name) {
    return entschluessele(k, await holeBinaer(new URL('daten/' + name, basis)));
  }

  /* Kursaufbau laden. Klartext: kurs.json aus /onlinekurs/. Sonst kurs.bin
     entschlüsseln; null, wenn auf diesem Gerät kein Zugang besteht. */
  async function ladeKurs() {
    if (klartext) return holeJson(new URL('kurs.json', QUELLE));
    if (!gemerkterCode()) return null;
    const geladen = await Promise.all([schluessel(), holeBinaer(new URL('daten/kurs.bin', basis), true)]);
    const k = geladen[0];
    if (!k) return null;
    const kurs = JSON.parse(new TextDecoder().decode(await entschluessele(k, geladen[1])));
    kurs.schluessel = k;
    return kurs;
  }

  function alleLektionen(kurs) {
    const liste = [];
    kurs.module.forEach(function (modul) {
      modul.lektionen.forEach(function (l) { liste.push(Object.assign({ modul: modul }, l)); });
    });
    return liste;
  }

  /* ── Lektionen ─────────────────────────────────────────────────────────── */
  /* Eigene Dateien einer Lektion stehen relativ in src, data-ton oder poster,
     auch in <template>. Mit „/“ vorn (etwa /assets/…) sind es Dateien der
     Website; sie bleiben stehen. Dieselbe Regel steht in werkzeuge/gemeinsam.mjs. */
  const VERWEISE = ['src', 'data-ton', 'poster'];
  function eigeneDatei(wert) { return !!wert && !/^(?:[a-z][a-z0-9+.-]*:|[/#])/i.test(wert); }
  function jederVerweis(wurzel, tu) {
    wurzel.querySelectorAll('[src], [data-ton], [poster]').forEach(function (el) {
      VERWEISE.forEach(function (attr) {
        const wert = el.getAttribute(attr);
        if (eigeneDatei(wert)) tu(el, attr, wert);
      });
    });
    wurzel.querySelectorAll('template').forEach(function (t) { jederVerweis(t.content, tu); });
  }
  function verweise(wurzel) {
    const namen = new Set();
    jederVerweis(wurzel, function (el, attr, wert) { namen.add(wert); });
    return Array.from(namen);
  }
  function lektionsOrdner(lektion) {
    return new URL(String(lektion.ordner).replace(/\/?$/, '/'), QUELLE);
  }

  /* Der Ausschnitt einer Lektion als <article class="lektion">, noch außerhalb
     des Dokuments; null, wenn es ihn (noch) nicht gibt. */
  async function ladeArtikel(kurs, lektion) {
    let html;
    if (klartext) {
      const antwort = await fetch(new URL('inhalt.html', lektionsOrdner(lektion)), { cache: 'no-cache' });
      if (antwort.status === 404) return null;
      if (!antwort.ok) throw new Error('HTTP ' + antwort.status + ' für ' + lektion.ordner + '/inhalt.html');
      html = await antwort.text();
    } else {
      if (!lektion.inhalt) return null;
      html = new TextDecoder().decode(await ladeDatei(kurs.schluessel, lektion.inhalt));
    }
    const vorlage = document.createElement('template');
    vorlage.innerHTML = html;
    return vorlage.content.querySelector('article.lektion');
  }

  /* Adressen der eigenen Dateien als aufloesen(rel): im Klartext die
     Quelldatei, sonst entschlüsselt als Blob-URL – alle Dateien der Lektion
     (namen = null) oder nur die genannten. weiter() meldet jede fertige Datei. */
  async function dateien(kurs, lektion, namen, weiter) {
    if (klartext) {
      const ordner = lektionsOrdner(lektion);
      return function (rel) { return new URL(rel, ordner).href; };
    }
    const medien = lektion.medien || {};
    const adressen = Object.create(null);
    await Promise.all((namen || Object.keys(medien)).filter(function (rel) { return medien[rel]; }).map(async function (rel) {
      const daten = await ladeDatei(kurs.schluessel, medien[rel].blob);
      adressen[rel] = URL.createObjectURL(new Blob([daten], { type: medien[rel].typ }));
      if (weiter) weiter();
    }));
    return function (rel) { return adressen[rel] || null; };
  }
  function setzeVerweise(wurzel, aufloesen) {
    jederVerweis(wurzel, function (el, attr, wert) {
      /* Der Aufnahmemodus ordnet eine Aufnahme ihrem Schritt über den Dateinamen zu
         (ton/07.mp3) – der steht nach dem Umschreiben nicht mehr in data-ton */
      if (attr === 'data-ton') el.setAttribute('data-ton-datei', wert);
      const adresse = aufloesen(wert);
      if (adresse) el.setAttribute(attr, adresse);
      else console.warn('Datei gehört nicht zur Lektion:', wert);
    });
  }

  /* ── Videos ────────────────────────────────────────────────────────────── */
  /* Videos stehen nicht in src, sondern in data-video am Knopf, der sie öffnet: Sie sind
     größer als der Rest der Lektion zusammen und laden deshalb erst, wenn jemand sie sehen
     will. videoLader liefert dafür hole(rel, anteil) → Blob-URL. Was einmal geladen ist,
     bleibt liegen, bis die Seite verlassen wird; nach einem Fehler geht es von vorn los. */
  function videoLader(kurs, lektion) {
    const geladen = Object.create(null);
    const melder = Object.create(null);   // Öffnet jemand das Fenster neu, während das Video noch lädt, zählt die letzte Meldung
    async function lade(rel, anteil) {
      if (klartext) {
        const offen = await holeMitAnteil(new URL(rel, lektionsOrdner(lektion)), anteil);
        return URL.createObjectURL(new Blob([offen], { type: 'video/mp4' }));
      }
      const eintrag = (lektion.videos || {})[rel];
      if (!eintrag) throw new Error('Video gehört nicht zur Lektion: ' + rel);
      const daten = await entschluessele(kurs.schluessel, await holeMitAnteil(new URL('daten/' + eintrag.blob, basis), anteil));
      return URL.createObjectURL(new Blob([daten], { type: eintrag.typ }));
    }
    return function (rel, anteil) {
      melder[rel] = anteil;
      if (!geladen[rel]) {
        geladen[rel] = lade(rel, function (wieViel) { if (melder[rel]) melder[rel](wieViel); });
        geladen[rel].catch(function () { delete geladen[rel]; });
      }
      return geladen[rel];
    };
  }

  /* ── Druckblatt füllen ─────────────────────────────────────────────────── */
  /* [data-druck] bekommt den Text eines Felds, [data-druck-wahl] markiert die
     gewählten [data-wert] (mehrere Häkchen stehen mit | im Wert). Liefert,
     wie viele Stellen das Blatt hat und wie viele davon ausgefüllt sind. */
  function fuelleDruckblatt(wurzel, wertVon) {
    let gesamt = 0;
    let ausgefuellt = 0;
    wurzel.querySelectorAll('[data-druck]').forEach(function (d) {
      const v = String(wertVon(d.dataset.druck) || '').trim();
      d.textContent = v;
      d.classList.toggle('leer', !v);
      gesamt += 1;
      if (v) ausgefuellt += 1;
    });
    wurzel.querySelectorAll('[data-druck-wahl]').forEach(function (d) {
      const gewaehlt = String(wertVon(d.dataset.druckWahl) || '').split('|');
      let irgendeins = false;
      d.querySelectorAll('[data-wert]').forEach(function (s) {
        const an = gewaehlt.indexOf(s.dataset.wert) !== -1;
        s.classList.toggle('gewaehlt', an);
        irgendeins = irgendeins || an;
      });
      gesamt += 1;
      if (irgendeins) ausgefuellt += 1;
    });
    return { gesamt: gesamt, ausgefuellt: ausgefuellt };
  }

  /* ── Bausteine ─────────────────────────────────────────────────────────── */
  function element(tag, klasse, text) {
    const el = document.createElement(tag);
    if (klasse) el.className = klasse;
    if (text !== undefined && text !== null) el.textContent = text;
    return el;
  }
  function symbol(name) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'symbol');
    svg.setAttribute('aria-hidden', 'true');
    const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    use.setAttribute('href', '#' + name);
    svg.appendChild(use);
    return svg;
  }
  /* „3-Schritte-Plan“ nicht nach „3-“ umbrechen: Strich hinter einer Ziffer
     wird zum geschützten Bindestrich (U+2011) */
  function ohneUmbruch(text) { return String(text).replace(/(\d)-/g, '$1' + String.fromCharCode(0x2011)); }
  /* „Sitz – Steh – Sitz“: Gedankenstrich, Mittelpunkt und Pfeil bleiben am Wort davor, sonst
     beginnt eine Zeile mit ihnen. Sprechtexte bleiben, wie sie sind – der Aufnahmemodus
     vergleicht ihren Wortlaut. */
  function bindeStriche(wurzel) {
    const lauf = document.createTreeWalker(wurzel, NodeFilter.SHOW_TEXT);
    while (lauf.nextNode()) {
      const text = lauf.currentNode;
      if (/ [–·→]/.test(text.data) && !text.parentElement.closest('.sprechtext, style, textarea')) {
        text.data = text.data.replace(/ ([–·→])/g, String.fromCharCode(0xa0) + '$1');
      }
    }
  }
  /* Fehlerkasten: Überschrift, Erklärung und der Weg zurück zur Übersicht */
  function fuelleFehler(kasten, titel, text) {
    kasten.textContent = '';
    kasten.appendChild(element('h1', '', titel));
    kasten.appendChild(element('p', '', text));
    const zurueck = element('a', 'knopf knopf-geist', 'Zur Kursübersicht');
    zurueck.href = uebersichtsLink();
    kasten.appendChild(zurueck);
  }
  /* Wo der Kurs gerade läuft: 'app' (vom Home-Bildschirm oder aus dem Dock), 'ios' (Browser auf
     iPhone oder iPad), 'mac-safari' oder 'sonst'. Auf iPhone und iPad laufen alle Browser auf
     WebKit, und WebKit löscht, was eine Seite ablegt, nach sieben Tagen Nutzung ohne Besuch –
     samt Fortschritt, Einträgen und gemerktem Code. In Safari am Mac ist es genauso. */
  function umgebung() {
    const ua = navigator.userAgent;
    const alsApp = navigator.standalone === true
      || !!(window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
    if (alsApp) return 'app';
    // iPadOS meldet sich wie ein Mac, hat aber einen Touchscreen
    if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'ios';
    return /Macintosh/.test(ua) && /Version\/[\d.]+ Safari\//.test(ua) ? 'mac-safari' : 'sonst';
  }
  /* Links mit data-zur-uebersicht, data-zum-app-tipp und data-zum-arbeitsheft auf ihr Ziel
     setzen (im Klartext-Modus mit ?klartext) */
  function verlinke(wurzel) {
    wurzel.querySelectorAll('[data-zur-uebersicht]').forEach(function (a) { a.href = uebersichtsLink(); });
    wurzel.querySelectorAll('[data-zum-app-tipp]').forEach(function (a) { a.href = uebersichtsLink() + '#app'; });
    wurzel.querySelectorAll('[data-zum-arbeitsheft]').forEach(function (a) { a.href = arbeitsheftLink(); });
  }
  /* Rückkehr aus dem Back-Forward-Cache: Die Seite kommt eingefroren wieder,
     ohne neu zu laden – Fortschritt und Anmeldung können sich inzwischen
     geändert haben. */
  function beiRueckkehr(tu) {
    window.addEventListener('pageshow', function (ev) { if (ev.persisted) tu(); });
  }

  /* ── Links ─────────────────────────────────────────────────────────────── */
  /* Klartext- und Aufnahmemodus gehen von Seite zu Seite mit */
  function modusTeile() {
    const teile = [];
    if (klartext) teile.push('klartext');
    if (aufnahme) teile.push(aufnahmeWert ? 'aufnahme=' + encodeURIComponent(aufnahmeWert) : 'aufnahme');
    return teile;
  }
  function mitTeilen(pfad, teile) { return new URL(teile.length ? pfad + '?' + teile.join('&') : pfad, basis).href; }
  function lektionsLink(id) {
    return mitTeilen('lektion/', ['id=' + encodeURIComponent(id)].concat(modusTeile()));
  }
  function arbeitsheftLink() {
    return mitTeilen('arbeitsheft/', modusTeile());
  }
  function uebersichtsLink(ziel) {
    const teile = modusTeile();
    if (ziel) teile.push('ziel=' + encodeURIComponent(ziel));
    return mitTeilen('./', teile);
  }

  /* ── Bei Bedarf nachladen ──────────────────────────────────────────────── */
  function lade(element, was) {
    return new Promise(function (ok, fehler) {
      element.onload = ok;
      element.onerror = function () { element.remove(); fehler(new Error(was + ' ließ sich nicht laden')); };
      document.head.appendChild(element);
    });
  }
  function ladeSkript(adresse, was) {
    const skript = document.createElement('script');
    skript.src = adresse;
    skript.async = false;
    return lade(skript, was);
  }
  /* Skript des Abspielers. Gleichzeitig angeforderte laden zusammen und laufen in dieser Reihenfolge. */
  function ladeEigenes(name) { return ladeSkript(new URL(name, ABSPIELER).href, name); }
  function ladeStil(name) {
    const stil = document.createElement('link');
    stil.rel = 'stylesheet';
    stil.href = new URL(name, ABSPIELER).href;
    return lade(stil, name);
  }

  /* Aufnahmemodus: aufnahme.js (einmal), liefert window.Aufnahme */
  let aufnahmeLaden = null;
  function ladeAufnahme() {
    if (!aufnahmeLaden) {
      aufnahmeLaden = ladeEigenes('aufnahme.js').then(function () { return window.Aufnahme; });
    }
    return aufnahmeLaden;
  }

  /* Fenster für die Videos einer Lektion (einmal), liefert window.Videofenster */
  let videofensterLaden = null;
  function ladeVideofenster() {
    if (!videofensterLaden) {
      videofensterLaden = Promise.all([ladeStil('video.css'), ladeEigenes('video.js')]).then(function () { return window.Videofenster; });
    }
    return videofensterLaden;
  }

  /* Zeichnungen (einmal), liefert window.Figuren. Hund, Mensch, Bühne und Kulissen gehören
     zum Abspieler: figuren.js, szenenbau.js, figuren.css. Was der Kurs damit zeigt, ist
     Kursinhalt: szenen.js im Kursordner, online verschlüsselt wie Ton und Text. */
  let figurenLaden = null;
  async function szenenAdresse(kurs) {
    if (klartext) return new URL('szenen.js', QUELLE).href;
    if (!kurs.szenen) throw new Error('Der Kurs hat keine Szenen');
    return URL.createObjectURL(new Blob([await ladeDatei(kurs.schluessel, kurs.szenen)], { type: 'text/javascript' }));
  }
  function ladeFiguren(kurs) {
    if (!figurenLaden) {
      figurenLaden = Promise.all([
        szenenAdresse(kurs), ladeStil('figuren.css'), ladeEigenes('figuren.js'), ladeEigenes('szenenbau.js')
      ]).then(function (geladen) { return ladeSkript(geladen[0], 'szenen.js'); }).then(function () { return window.Figuren; });
    }
    return figurenLaden;
  }

  window.Kurs = {
    KURS: KURS,
    klartext: klartext,
    lokal: lokal,
    aufnahme: aufnahme,
    aufnahmeWert: aufnahmeWert,
    ABSPIELER: ABSPIELER.href,
    ladeAufnahme: ladeAufnahme,
    ladeFiguren: ladeFiguren,
    ladeVideofenster: ladeVideofenster,
    videoLader: videoLader,
    PRAEFIX: PRAEFIX,
    verfuegbar: verfuegbar,
    normalisiere: normalisiere,
    formatiere: formatiere,
    hatCode: function () { return !!gemerkterCode(); },
    hinweisAbholen: hinweisAbholen,
    anmelden: anmelden,
    abmelden: abmelden,
    ladeKurs: ladeKurs,
    alleLektionen: alleLektionen,
    ladeArtikel: ladeArtikel,
    dateien: dateien,
    verweise: verweise,
    setzeVerweise: setzeVerweise,
    fuelleDruckblatt: fuelleDruckblatt,
    ablage: ablage,
    feldSchluessel: feldSchluessel,
    element: element,
    symbol: symbol,
    ohneUmbruch: ohneUmbruch,
    bindeStriche: bindeStriche,
    fuelleFehler: fuelleFehler,
    verlinke: verlinke,
    umgebung: umgebung,
    beiRueckkehr: beiRueckkehr,
    lektionsLink: lektionsLink,
    arbeitsheftLink: arbeitsheftLink,
    uebersichtsLink: uebersichtsLink
  };
})();
