/* Klang der Aufnahmen aus dem Aufnahmemodus: Stille und Tastenklick an den
   Enden finden, die Lautstärke angleichen, schneiden und als WAV schreiben.

   Dieselbe Rechnung läuft an zwei Stellen: im Browser zum Anhören gleich nach
   der Aufnahme (aufnahme.js) und beim Übernehmen in den Kurs
   (werkzeuge/aufnahmen-holen.mjs im privaten Kurs-Repo, dort in Chrome). Der
   Browser legt die Schnittwerte mit der Aufnahme ab, das Werkzeug schneidet
   genau damit: Im Kurs klingt die Aufnahme so, wie man sie angehört hat.

   Ohne DOM: nur Zahlen rein, Zahlen raus. Dekodieren übernimmt der Browser. */
(function (global) {
  'use strict';

  const RATE = 48000;            // Abtastrate nach dem Dekodieren, auf jedem Gerät gleich
  const FENSTER = 0.02;          // Sekunden je Messfenster
  const KLICK_VORN = 0.15;       // Tastendruck beim Start
  const KLICK_HINTEN = 0.35;     // Tastendruck beim Stopp samt Nachlauf der Aufnahme
  const VORLAUF = 0.3;           // Ruhe vor dem ersten Wort
  const NACHLAUF = 0.5;          // Ruhe nach dem letzten Wort
  const ZIEL_DB = -19;           // mittlere Lautstärke der Sprache in dBFS
  const SPITZE_MAX = 0.89;       // Spitzen höchstens bei -1 dBFS
  const VERSTAERKUNG_MAX = 8;    // höchstens +18 dB, sonst wird das Rauschen mit laut
  const BLENDE = 0.015;          // Ein- und Ausblenden gegen Knackser an den Schnitten

  function dB(leistung) { return 10 * Math.log10(leistung + 1e-12); }
  function runde(x) { return Math.round(x * 1000) / 1000; }

  /* Rohaufnahme (Bytes in jedem Format, das der Browser kennt) als AudioBuffer mit RATE */
  function dekodiere(bytes) {
    const Kontext = global.OfflineAudioContext || global.webkitOfflineAudioContext;
    const kopie = bytes.slice().buffer;   // decodeAudioData gibt den Puffer nicht zurück
    return new Kontext(1, 1, RATE).decodeAudioData(kopie);
  }

  /* Ein Kanal: das Mittel aller Kanäle */
  function mono(puffer) {
    if (puffer.numberOfChannels === 1) return puffer.getChannelData(0);
    const aus = new Float32Array(puffer.length);
    for (let k = 0; k < puffer.numberOfChannels; k++) {
      const kanal = puffer.getChannelData(k);
      for (let i = 0; i < aus.length; i++) aus[i] += kanal[i] / puffer.numberOfChannels;
    }
    return aus;
  }

  /* Schnittwerte: anfang und ende in Sekunden, verstaerkung als Faktor. Dazu
     leer (keine Sprache erkannt), leise (trotz voller Verstärkung zu leise)
     und uebersteuert (die Aufnahme selbst ist schon verzerrt). */
  function analysiere(proben, rate) {
    const n = Math.max(1, Math.round(rate * FENSTER));
    const anzahl = Math.floor(proben.length / n);
    const pegel = new Float32Array(anzahl);
    let spitzeRoh = 0;
    for (let f = 0; f < anzahl; f++) {
      let summe = 0;
      for (let i = f * n, bis = i + n; i < bis; i++) {
        const x = proben[i];
        summe += x * x;
        if (x > spitzeRoh) spitzeRoh = x; else if (-x > spitzeRoh) spitzeRoh = -x;
      }
      pegel[f] = dB(summe / n);
    }
    const dauer = proben.length / rate;
    const ergebnis = { dauer: runde(dauer), anfang: 0, ende: runde(dauer), verstaerkung: 1, leer: false, leise: false, uebersteuert: spitzeRoh >= 0.99 };

    /* Die Klickzonen an beiden Enden zählen nicht mit */
    const vorn = Math.ceil(KLICK_VORN / FENSTER);
    const hinten = anzahl - Math.ceil(KLICK_HINTEN / FENSTER);
    if (hinten - vorn < 10) { ergebnis.leer = true; return ergebnis; }

    /* Grundrauschen und Sprache aus der Verteilung der Fenster: Die Schwelle
       liegt deutlich über dem Rauschen, aber immer weit unter der Sprache */
    const sortiert = Array.from(pegel.subarray(vorn, hinten)).sort(function (a, b) { return a - b; });
    const rauschen = sortiert[Math.floor(sortiert.length * 0.1)];
    const sprache = sortiert[Math.floor(sortiert.length * 0.95)];
    if (sprache < -60 || sprache - rauschen < 8) { ergebnis.leer = true; return ergebnis; }
    const schwelle = Math.min(Math.max(rauschen + 15, -55), sprache - 20);

    let erstes = -1;
    let letztes = -1;
    let energie = 0;
    let aktiv = 0;
    for (let f = vorn; f < hinten; f++) {
      if (pegel[f] <= schwelle) continue;
      if (erstes < 0) erstes = f;
      letztes = f;
      energie += Math.pow(10, pegel[f] / 10);
      aktiv += 1;
    }
    if (erstes < 0) { ergebnis.leer = true; return ergebnis; }

    const anfang = Math.max(vorn * FENSTER, erstes * FENSTER - VORLAUF);
    const ende = Math.min(hinten * FENSTER, (letztes + 1) * FENSTER + NACHLAUF);
    let spitze = 0;
    for (let i = Math.floor(anfang * rate), bis = Math.min(proben.length, Math.ceil(ende * rate)); i < bis; i++) {
      const b = proben[i] < 0 ? -proben[i] : proben[i];
      if (b > spitze) spitze = b;
    }
    const laut = dB(energie / aktiv);
    const gewuenscht = Math.pow(10, (ZIEL_DB - laut) / 20);
    const verstaerkung = Math.min(gewuenscht, SPITZE_MAX / Math.max(spitze, 1e-6), VERSTAERKUNG_MAX);

    ergebnis.anfang = runde(anfang);
    ergebnis.ende = runde(ende);
    ergebnis.verstaerkung = runde(verstaerkung);
    ergebnis.leise = gewuenscht > VERSTAERKUNG_MAX && laut + dB(VERSTAERKUNG_MAX * VERSTAERKUNG_MAX) < ZIEL_DB - 3;
    return ergebnis;
  }

  /* Der Ausschnitt anfang–ende, verstärkt, mit kurzer Blende an beiden Enden */
  function schneide(proben, rate, werte) {
    const von = Math.max(0, Math.round(werte.anfang * rate));
    const bis = Math.min(proben.length, Math.round(werte.ende * rate));
    const aus = new Float32Array(Math.max(0, bis - von));
    const blende = Math.min(Math.round(BLENDE * rate), Math.floor(aus.length / 2));
    const faktor = werte.verstaerkung || 1;
    for (let i = 0; i < aus.length; i++) {
      let x = proben[von + i] * faktor;
      if (i < blende) x *= i / blende;
      else if (i >= aus.length - blende) x *= (aus.length - 1 - i) / blende;
      aus[i] = x > 1 ? 1 : (x < -1 ? -1 : x);
    }
    return aus;
  }

  /* 16-Bit-PCM-WAV, mono */
  function alsWav(proben, rate) {
    const daten = proben.length * 2;
    const puffer = new ArrayBuffer(44 + daten);
    const v = new DataView(puffer);
    function text(stelle, s) { for (let i = 0; i < s.length; i++) v.setUint8(stelle + i, s.charCodeAt(i)); }
    text(0, 'RIFF'); v.setUint32(4, 36 + daten, true); text(8, 'WAVE');
    text(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
    text(36, 'data'); v.setUint32(40, daten, true);
    for (let i = 0; i < proben.length; i++) {
      const x = proben[i];
      v.setInt16(44 + i * 2, x < 0 ? Math.round(x * 0x8000) : Math.round(x * 0x7fff), true);
    }
    return new Uint8Array(puffer);
  }

  global.AufnahmeKlang = { RATE: RATE, dekodiere: dekodiere, mono: mono, analysiere: analysiere, schneide: schneide, alsWav: alsWav };
})(typeof window !== 'undefined' ? window : globalThis);
