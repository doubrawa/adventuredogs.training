/* Aufnahmemodus der Onlinekurse: die Sprechtexte direkt im Kurs einsprechen.

   Mit ?aufnahme an der Kursadresse (online wie lokal) lädt kurs.js diese Datei
   nach; ohne den Schalter gibt es nichts davon. In der Lektion bekommt jede
   Folie mit Ton eine Leiste: wer spricht, der ganze Sprechtext zum Ablesen,
   Pegel und der Stand der Folie (Platzhalterstimme, eigene Aufnahme, Text
   seither geändert).

   Bedienung (entschieden am 15.12.2026): R startet und stoppt. Danach spielt
   die Aufnahme sofort ab, schon gekürzt und angeglichen (aufnahme-klang.js).
   Enter übernimmt, R nimmt noch einmal auf, die Pfeiltasten wechseln die
   Folie, die Leertaste spielt nur ab. Wer mit Tab auf einen anderen Knopf geht,
   drückt mit Enter diesen. Während einer Aufnahme bleibt die Folie stehen.

   Gespeichert wird im privaten Repo doubrawa/adventuredogs.training-aufnahmen
   über die GitHub-API, mit einem Aufnahmeschlüssel je Sprecherin
   (fine-grained Token: nur dieses Repo, nur Inhalte). Der Schlüssel bleibt im
   localStorage dieses Geräts. Jede Übernahme ist ein Commit mit Rohaufnahme
   und <NN>.json (wer, wann, Text, Schnittwerte). Eine frühere Fassung
   derselben Folie fällt im selben Commit weg und bleibt in der Git-Historie.

   In den Kurs kommen die Aufnahmen erst mit werkzeuge/aufnahmen-holen.mjs im
   privaten Kurs-Repo und dem nächsten Veröffentlichen. Bis dahin spielt der
   Aufnahmemodus die neuen Aufnahmen schon selbst.

   Lokal zeigt ?aufnahme=http://127.0.0.1:<port> auf einen Ersatzserver statt
   auf GitHub – nur zum Testen. */
(function () {
  'use strict';

  const Kurs = window.Kurs;
  const element = Kurs.element;
  const REPO = 'doubrawa/adventuredogs.training-aufnahmen';
  const API = Kurs.lokal && /^http:\/\/127\.0\.0\.1:\d+$/.test(Kurs.aufnahmeWert) ? Kurs.aufnahmeWert : 'https://api.github.com';
  /* Sprechtexte ohne data-sprecher spricht Julia (so in allen Kursen) */
  const STIMME_OHNE_NAMEN = 'Julia';
  /* Was der Browser kann, in dieser Reihenfolge: Opus in Chrome, Edge und Firefox, AAC in Safari */
  const FORMATE = ['audio/webm;codecs=opus', 'audio/mp4;codecs=mp4a.40.2', 'audio/mp4', 'audio/ogg;codecs=opus'];
  const BITRATE = 128000;
  const WEICHES_TRENNZEICHEN = new RegExp(String.fromCharCode(0xad), 'g');

  /* ── Auf diesem Gerät: Schlüssel, Sprecherin, Mikrofon ─────────────────── */
  const fluechtig = {};
  const geraet = {
    lies: function (name) {
      try { return localStorage.getItem('adk-aufnahme:' + name) || ''; } catch (e) { return fluechtig[name] || ''; }
    },
    schreib: function (name, wert) {
      fluechtig[name] = wert || '';
      try {
        if (wert) localStorage.setItem('adk-aufnahme:' + name, wert);
        else localStorage.removeItem('adk-aufnahme:' + name);
      } catch (e) { /* Speicher gesperrt: gilt dann bis zum Neuladen */ }
    }
  };

  /* ── Nachladen ─────────────────────────────────────────────────────────── */
  function ladeSkript(name) {
    return new Promise(function (ok, fehler) {
      const skript = document.createElement('script');
      skript.src = new URL(name, Kurs.ABSPIELER).href;
      skript.onload = ok;
      skript.onerror = function () { fehler(new Error(name + ' ließ sich nicht laden')); };
      document.head.appendChild(skript);
    });
  }
  function ladeStil(name) {
    return new Promise(function (ok) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = new URL(name, Kurs.ABSPIELER).href;
      link.onload = ok;
      link.onerror = ok;   // ohne Stil geht es auch
      document.head.appendChild(link);
    });
  }
  let vorbereitet = null;
  function vorbereiten() {
    if (!vorbereitet) {
      vorbereitet = Promise.all([window.AufnahmeKlang ? null : ladeSkript('aufnahme-klang.js'), ladeStil('aufnahme.css')])
        .then(function () {
          document.body.classList.add('aufnahmemodus');
          symboleAnlegen();
          zeigeMarke();
        });
    }
    return vorbereitet;
  }

  function symboleAnlegen() {
    if (document.getElementById('i-aufnahme-mikro')) return;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('width', '0');
    svg.setAttribute('height', '0');
    svg.setAttribute('aria-hidden', 'true');
    svg.style.position = 'absolute';
    svg.innerHTML = '<symbol id="i-aufnahme-mikro" viewBox="0 0 24 24"><rect x="9" y="2.5" width="6" height="11" rx="3"/><path d="M5.5 10.5a6.5 6.5 0 0 0 13 0M12 17v4.5M8.5 21.5h7"/></symbol>' +
      '<symbol id="i-aufnahme-stopp" viewBox="0 0 24 24"><rect x="6" y="6" width="12" height="12" rx="2"/></symbol>';
    document.body.insertBefore(svg, document.body.firstChild);
  }

  /* Marke im Kopf und der Weg zurück in den normalen Kurs */
  /* Von Hand statt über URLSearchParams: das schriebe aus ?klartext ein ?klartext= */
  function ohneAufnahme() {
    const teile = location.search.replace(/^\?/, '').split('&').filter(function (t) { return t && t.split('=')[0] !== 'aufnahme'; });
    return location.pathname + (teile.length ? '?' + teile.join('&') : '') + location.hash;
  }
  function zeigeMarke() {
    const zeile = document.querySelector('.kopf-zeile');
    if (!zeile || zeile.querySelector('.aufnahme-marke')) return;
    zeile.appendChild(element('span', 'vorschau-marke aufnahme-marke', 'Aufnahmemodus'));
    const raus = element('a', 'aufnahme-raus', 'Beenden');
    raus.href = ohneAufnahme();
    raus.title = 'Aufnahmemodus beenden: Der Kurs sieht wieder aus wie für alle';
    raus.addEventListener('click', function (ev) { ev.preventDefault(); location.href = ohneAufnahme(); });
    zeile.appendChild(raus);
  }

  /* ── GitHub ────────────────────────────────────────────────────────────── */
  async function api(methode, pfad, rumpf, schluessel) {
    const kopf = {
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      Authorization: 'Bearer ' + (schluessel || geraet.lies('schluessel'))
    };
    if (rumpf) kopf['Content-Type'] = 'application/json';
    let antwort;
    try {
      antwort = await fetch(API + '/repos/' + REPO + (pfad ? '/' + pfad : ''), {
        method: methode, headers: kopf, body: rumpf ? JSON.stringify(rumpf) : undefined, cache: 'no-store'
      });
    } catch (e) {
      throw Object.assign(new Error('Keine Verbindung zu GitHub'), { grund: 'netz' });
    }
    if (antwort.ok) return antwort.status === 204 ? null : antwort.json();
    const grund = antwort.status === 401 ? 'schluessel' : (antwort.status === 403 || antwort.status === 404 ? 'rechte' : 'github');
    throw Object.assign(new Error('GitHub antwortet ' + antwort.status + ' auf ' + methode + ' ' + pfad), { status: antwort.status, grund: grund });
  }
  function meldungZu(e) {
    if (e.grund === 'netz') return 'Keine Verbindung. Prüf das Internet und versuch es noch einmal.';
    if (e.grund === 'schluessel') return 'Der Aufnahmeschlüssel gilt nicht (mehr). Trag ihn neu ein oder frag Jürgen nach einem neuen.';
    if (e.grund === 'rechte') return 'Mit diesem Schlüssel lässt sich nicht ins Aufnahme-Archiv schreiben. Frag Jürgen.';
    return 'GitHub hat gerade nicht mitgemacht (' + (e.status || '?') + '). Versuch es gleich noch einmal.';
  }

  function ausBase64(text) {
    const roh = atob(String(text).replace(/\s+/g, ''));
    const bytes = new Uint8Array(roh.length);
    for (let i = 0; i < roh.length; i++) bytes[i] = roh.charCodeAt(i);
    return bytes;
  }
  function alsBase64(blob) {
    return new Promise(function (ok, fehler) {
      const leser = new FileReader();
      leser.onload = function () { const s = String(leser.result); ok(s.slice(s.indexOf(',') + 1)); };
      leser.onerror = function () { fehler(leser.error); };
      leser.readAsDataURL(blob);
    });
  }
  async function holeBlob(sha) { return ausBase64((await api('GET', 'git/blobs/' + sha)).content); }
  /* Angaben zu einer Aufnahme (<NN>.json). Ein Blob ändert sich nie, darum reicht einmal holen je
     Sitzung: Die Übersicht braucht die Angaben aller Lektionen. */
  async function holeInfo(sha) {
    const merker = 'adk-aufnahme:info:' + sha;
    try {
      const da = sessionStorage.getItem(merker);
      if (da) return JSON.parse(da);
    } catch (e) { /* gesperrt: dann eben holen */ }
    const info = JSON.parse(new TextDecoder().decode(await holeBlob(sha)));
    try { sessionStorage.setItem(merker, JSON.stringify(info)); } catch (e) { /* gesperrt oder voll */ }
    return info;
  }

  /* Stand im Repo für diesen Kurs: '<lektion>/<NN>' → { ton, info } (Einträge des Baums) */
  let stand = Object.create(null);
  async function ladeStand() {
    const baum = await api('GET', 'git/trees/main?recursive=1');
    const neu = Object.create(null);
    const vorne = Kurs.KURS + '/';
    (baum.tree || []).forEach(function (e) {
      if (e.type !== 'blob' || e.path.indexOf(vorne) !== 0) return;
      const teile = /^[^/]+\/([^/]+)\/(\d+)\.([a-z0-9]+)$/.exec(e.path);
      if (!teile) return;
      const platz = neu[teile[1] + '/' + teile[2]] || (neu[teile[1] + '/' + teile[2]] = { ton: null, info: null });
      if (teile[3] === 'json') platz.info = e; else platz.ton = e;
    });
    stand = neu;
    return neu;
  }
  function eingesprochen(platz) { return !!(platz && platz.ton && platz.info); }

  /* Dateien eines Ordners im Repo zu einem Commit (fehlt der Ordner: keine) */
  async function dateienIm(ordner, commit) {
    try {
      const liste = await api('GET', 'contents/' + ordner + '?ref=' + commit);
      return Array.isArray(liste) ? liste : [];
    } catch (e) {
      if (e.status === 404) return [];
      throw e;
    }
  }

  /* Eine Übernahme als ein Commit: Rohaufnahme und .json; eine ältere Fassung
     derselben Folie in einem anderen Format fällt dabei weg. Hat jemand
     anderes inzwischen gespeichert, beginnt der Commit neu auf dessen Stand.
     Ergebnis: { info, tonSha }. */
  async function speichere(probe, lektionsId) {
    const folie = probe.folie;
    const ordner = Kurs.KURS + '/' + lektionsId;
    const name = folie.nr + '.' + probe.endung;
    const sprecher = geraet.lies('sprecher');
    const info = {
      kurs: Kurs.KURS, lektion: lektionsId, ton: folie.datei, titel: folie.titel,
      stimme: folie.stimme, sprecher: sprecher, text: folie.text,
      datei: name, typ: probe.typ, aufgenommen: new Date().toISOString(),
      dauer: probe.werte.dauer, anfang: probe.werte.anfang, ende: probe.werte.ende, verstaerkung: probe.werte.verstaerkung
    };
    const roh = await api('POST', 'git/blobs', { content: await alsBase64(probe.roh), encoding: 'base64' });
    for (let versuch = 1; ; versuch++) {
      const kopf = await api('GET', 'git/ref/heads/main');
      const letzter = await api('GET', 'git/commits/' + kopf.object.sha);
      const eintraege = [
        { path: ordner + '/' + name, mode: '100644', type: 'blob', sha: roh.sha },
        { path: ordner + '/' + folie.nr + '.json', mode: '100644', type: 'blob', content: JSON.stringify(info, null, 2) + '\n' }
      ];
      (await dateienIm(ordner, kopf.object.sha)).forEach(function (d) {
        const stamm = d.name.slice(0, d.name.lastIndexOf('.'));
        if (d.type === 'file' && stamm === folie.nr && d.name !== name && !/\.json$/.test(d.name)) {
          eintraege.push({ path: d.path, mode: '100644', type: 'blob', sha: null });
        }
      });
      const baum = await api('POST', 'git/trees', { base_tree: letzter.tree.sha, tree: eintraege });
      const commit = await api('POST', 'git/commits', {
        message: 'Aufnahme ' + Kurs.KURS + ' ' + lektionsId + ' · ' + folie.nr + ' (' + sprecher + ')',
        tree: baum.sha, parents: [kopf.object.sha]
      });
      try {
        await api('PATCH', 'git/refs/heads/main', { sha: commit.sha });
        break;
      } catch (e) {
        if (e.status !== 422 || versuch >= 4) throw e;   // 422: kein Vorspulen, also neu ansetzen
      }
    }
    stand[lektionsId + '/' + folie.nr] = { ton: { path: ordner + '/' + name, sha: roh.sha }, info: { path: ordner + '/' + folie.nr + '.json' } };
    return { info: info, tonSha: roh.sha };
  }

  /* ── Texte ─────────────────────────────────────────────────────────────── */
  function textVon(el) { return el ? el.textContent.replace(/\s+/g, ' ').trim() : ''; }
  function kanonisch(text) { return String(text || '').normalize('NFC').replace(WEICHES_TRENNZEICHEN, '').replace(/\s+/g, ' ').trim(); }
  function gleicherText(a, b) { return kanonisch(a) === kanonisch(b); }
  /* Folien mit Ton: Nummer der Aufnahme (07 aus ton/07.mp3) und das Element des Sprechtexts */
  function tonFolien(schritte, attribut) {
    return Array.from(schritte).map(function (schritt, index) {
      const datei = schritt.getAttribute(attribut);
      const nr = datei && (/(\d+)\.[a-z0-9]+$/i.exec(datei) || [])[1];
      return nr ? { schritt: schritt, index: index, datei: datei, nr: nr, sprech: schritt.querySelector('.sprechtext') } : null;
    }).filter(Boolean);
  }
  function kurzDatum(iso) {
    const d = new Date(iso);
    return isNaN(d) ? '' : d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });
  }
  function uhrzeit(sek) {
    const m = Math.floor(sek / 60);
    const s = Math.floor(sek % 60);
    return m + ':' + (s < 10 ? '0' : '') + s;
  }

  /* ── Einstellungen: Schlüssel, Sprecherin, Mikrofon ────────────────────── */
  let dialog = null;
  let teileDialog = null;
  let nachDialog = null;

  function baueDialog() {
    dialog = element('dialog', 'aufnahme-dialog');
    dialog.setAttribute('aria-labelledby', 'aufnahme-dialog-titel');
    const form = element('form');
    const titel = element('h2', '', 'Aufnahmemodus');
    titel.id = 'aufnahme-dialog-titel';
    form.appendChild(titel);
    form.appendChild(element('p', '', 'Was du hier übernimmst, landet direkt im Aufnahme-Archiv des Kurses. Dafür brauchst du einmal deinen Aufnahmeschlüssel von Jürgen. Er bleibt nur auf diesem Gerät gespeichert.'));

    const feldSchluessel = element('label', 'aufnahme-feld');
    feldSchluessel.appendChild(element('span', '', 'Aufnahmeschlüssel'));
    const schluessel = element('input');
    schluessel.type = 'password';
    schluessel.autocomplete = 'off';
    schluessel.spellcheck = false;
    schluessel.placeholder = 'github_pat_…';
    feldSchluessel.appendChild(schluessel);
    form.appendChild(feldSchluessel);

    const wer = element('fieldset', 'aufnahme-wer-wahl');
    wer.appendChild(element('legend', '', 'Wer spricht?'));
    const werListe = element('div', 'aufnahme-wahl');
    wer.appendChild(werListe);
    form.appendChild(wer);

    const feldMikrofon = element('label', 'aufnahme-feld');
    feldMikrofon.appendChild(element('span', '', 'Mikrofon'));
    const mikrofonWahl = element('select');
    feldMikrofon.appendChild(mikrofonWahl);
    const mikrofonKnopf = element('button', 'knopf knopf-geist knopf-klein', 'Mikrofone anzeigen');
    mikrofonKnopf.type = 'button';
    feldMikrofon.appendChild(mikrofonKnopf);
    form.appendChild(feldMikrofon);

    const fehler = element('p', 'aufnahme-dialog-fehler');
    fehler.setAttribute('role', 'alert');
    fehler.hidden = true;
    form.appendChild(fehler);

    const knoepfe = element('div', 'aufnahme-dialog-knoepfe');
    const speichern = element('button', 'knopf knopf-primaer', 'Speichern');
    speichern.type = 'submit';
    const abbrechen = element('button', 'knopf knopf-geist', 'Abbrechen');
    abbrechen.type = 'button';
    const entfernen = element('button', 'knopf knopf-geist aufnahme-schluessel-weg', 'Schlüssel entfernen');
    entfernen.type = 'button';
    entfernen.title = 'Den Aufnahmeschlüssel von diesem Gerät löschen';
    knoepfe.append(speichern, abbrechen, entfernen);
    form.appendChild(knoepfe);
    dialog.appendChild(form);
    document.body.appendChild(dialog);

    teileDialog = { schluessel: schluessel, wer: wer, werListe: werListe, mikrofonWahl: mikrofonWahl, fehler: fehler, speichern: speichern, entfernen: entfernen };

    mikrofonKnopf.addEventListener('click', async function () {
      try { await mikrofon(); } catch (e) { zeigeDialogFehler(meldungMikrofon(e)); return; }
      await fuelleMikrofone();
    });
    abbrechen.addEventListener('click', function () { dialog.close(); });
    entfernen.addEventListener('click', function () {
      geraet.schreib('schluessel', '');
      schluessel.value = '';
      entfernen.hidden = true;
      zeigeDialogFehler('Der Schlüssel ist von diesem Gerät entfernt.');
    });
    form.addEventListener('submit', async function (ev) {
      ev.preventDefault();
      const neu = schluessel.value.trim();
      const gewaehlt = werListe.querySelector('input:checked');
      if (!neu && !geraet.lies('schluessel')) { zeigeDialogFehler('Trag bitte deinen Aufnahmeschlüssel ein.'); schluessel.focus(); return; }
      if (!wer.hidden && !gewaehlt) { zeigeDialogFehler('Wähl bitte, wer spricht.'); return; }
      speichern.disabled = true;
      try {
        if (neu && neu !== geraet.lies('schluessel')) {
          await api('GET', '', null, neu);   // gilt der Schlüssel für das Aufnahme-Repo?
          geraet.schreib('schluessel', neu);
        }
      } catch (e) {
        zeigeDialogFehler(e.grund === 'rechte' ? 'Dieser Schlüssel hat keinen Zugriff auf das Aufnahme-Archiv. Frag Jürgen.' : meldungZu(e));
        return;
      } finally {
        speichern.disabled = false;
      }
      if (gewaehlt) geraet.schreib('sprecher', gewaehlt.value);
      if (mikrofonWahl.value !== geraet.lies('mikrofon')) {
        geraet.schreib('mikrofon', mikrofonWahl.value);
        mikrofonAus();
      }
      geraet.schreib('mikrofon-name', mikrofonWahl.selectedOptions[0].dataset.name);
      dialog.close();
      const danach = nachDialog;
      nachDialog = null;
      if (danach) danach();
    });
  }
  function zeigeDialogFehler(text) {
    teileDialog.fehler.textContent = text;
    teileDialog.fehler.hidden = !text;
  }
  async function fuelleMikrofone() {
    zeigeMikrofone([]);
    try {
      zeigeMikrofone((await navigator.mediaDevices.enumerateDevices()).filter(function (g) { return g.kind === 'audioinput' && g.deviceId && g.deviceId !== 'default'; }));
    } catch (e) { /* ohne Liste bleiben der Standard und das gemerkte Mikrofon */ }
  }
  /* Ohne Freigabe nennt der Browser keine Geräte, und ein ausgestecktes fehlt in der Liste. Das
     gemerkte steht trotzdem da, sonst ginge die Wahl beim Speichern verloren. */
  function zeigeMikrofone(geraete) {
    const wahl = teileDialog.mikrofonWahl;
    const gemerkt = geraet.lies('mikrofon');
    const dazu = function (id, text, name) {
      const option = element('option', '', text);
      option.value = id;
      option.dataset.name = name;
      wahl.appendChild(option);
    };
    wahl.textContent = '';
    dazu('', 'Standard des Systems', '');
    geraete.forEach(function (g, i) { dazu(g.deviceId, g.label || 'Mikrofon ' + (i + 1), g.label); });
    if (gemerkt && !geraete.some(function (g) { return g.deviceId === gemerkt; })) {
      const name = geraet.lies('mikrofon-name');
      dazu(gemerkt, (name || 'Zuletzt gewähltes Mikrofon') + (geraete.length ? ' (nicht angeschlossen)' : ''), name);
    }
    wahl.value = gemerkt;
  }
  /* namen: wer in dieser Lektion spricht (leer: ohne Auswahl, etwa auf der Übersicht) */
  function oeffneDialog(namen, danach) {
    if (!dialog) baueDialog();
    nachDialog = danach || null;
    const t = teileDialog;
    t.schluessel.value = '';
    t.schluessel.placeholder = geraet.lies('schluessel') ? 'gespeichert – nur zum Ändern neu eintragen' : 'github_pat_…';
    t.entfernen.hidden = !geraet.lies('schluessel');
    zeigeDialogFehler('');
    const liste = Array.from(new Set((namen || []).concat(geraet.lies('sprecher') ? [geraet.lies('sprecher')] : []))).filter(Boolean)
      .sort(function (a, b) { return a.localeCompare(b, 'de'); });
    t.wer.hidden = !namen || !namen.length;
    t.werListe.textContent = '';
    const vorwahl = geraet.lies('sprecher') || (liste.length === 1 ? liste[0] : '');
    liste.forEach(function (name) {
      const marke = element('label');
      const knopf = element('input');
      knopf.type = 'radio';
      knopf.name = 'aufnahme-sprecher';
      knopf.value = name;
      knopf.checked = name === vorwahl;
      marke.append(knopf, document.createTextNode(name));
      t.werListe.appendChild(marke);
    });
    fuelleMikrofone();
    dialog.showModal();
    (geraet.lies('schluessel') ? t.speichern : t.schluessel).focus();
  }

  /* ── Mikrofon und Pegel ────────────────────────────────────────────────── */
  let strom = null;
  let ersatzMikrofon = false;   // das gewählte ist nicht angeschlossen, es nimmt das des Systems auf
  let kontext = null;
  let messer = null;
  let pegelLaeuft = false;
  const messwerte = new Float32Array(2048);

  function stromLebt() { return !!strom && strom.getAudioTracks().some(function (t) { return t.readyState === 'live'; }); }
  async function mikrofon() {
    if (stromLebt() && !ersatzMikrofon) return strom;
    mikrofonAus();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.MediaRecorder) throw Object.assign(new Error('ohne Aufnahme'), { name: 'NichtUnterstuetzt' });
    /* Ohne die Hilfen des Browsers: Sie dämpfen Pausen weg und färben die Stimme */
    const wunsch = { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 };
    const gewaehlt = geraet.lies('mikrofon');
    ersatzMikrofon = false;
    try {
      strom = await navigator.mediaDevices.getUserMedia({ audio: gewaehlt ? Object.assign({ deviceId: { exact: gewaehlt } }, wunsch) : wunsch });
    } catch (e) {
      if (!gewaehlt || (e.name !== 'OverconstrainedError' && e.name !== 'NotFoundError')) throw e;
      strom = await navigator.mediaDevices.getUserMedia({ audio: wunsch });
      ersatzMikrofon = true;   // die Wahl bleibt: Beim nächsten Mal steckt es vielleicht wieder
    }
    const Kontext = window.AudioContext || window.webkitAudioContext;
    if (!kontext) kontext = new Kontext();
    if (kontext.state === 'suspended') await kontext.resume();
    messer = kontext.createAnalyser();
    messer.fftSize = messwerte.length;
    kontext.createMediaStreamSource(strom).connect(messer);
    if (!pegelLaeuft) { pegelLaeuft = true; requestAnimationFrame(zeichnePegel); }
    return strom;
  }
  function mikrofonAus() {
    if (strom) strom.getTracks().forEach(function (t) { t.stop(); });
    strom = null;
    messer = null;
  }
  function zeichnePegel() {
    if (!messer || !leiste) { pegelLaeuft = false; if (leiste) leiste.pegelFuellung.style.width = '0'; return; }
    messer.getFloatTimeDomainData(messwerte);
    let spitze = 0;
    for (let i = 0; i < messwerte.length; i++) { const b = messwerte[i] < 0 ? -messwerte[i] : messwerte[i]; if (b > spitze) spitze = b; }
    const db = 20 * Math.log10(spitze + 1e-9);
    leiste.pegelFuellung.style.width = Math.max(0, Math.min(100, (db + 60) / 60 * 100)) + '%';
    leiste.pegel.classList.toggle('zu-laut', spitze >= 0.98);
    requestAnimationFrame(zeichnePegel);
  }
  function meldungMikrofon(e) {
    const name = e && e.name;
    if (name === 'NotAllowedError' || name === 'SecurityError') return 'Der Browser darf das Mikrofon nicht benutzen. Erlaub es über das Symbol links in der Adressleiste und versuch es noch einmal.';
    if (name === 'NotFoundError') return 'Kein Mikrofon gefunden. Schließ eins an und versuch es noch einmal.';
    if (name === 'NotReadableError') return 'Das Mikrofon ist gerade belegt, etwa von einem Videoanruf. Beende den und versuch es noch einmal.';
    if (name === 'NichtUnterstuetzt') return 'Dieser Browser kann nicht aufnehmen. Nimm bitte einen aktuellen Chrome, Edge, Firefox oder Safari.';
    return 'Das Mikrofon ließ sich nicht starten (' + (name || 'unbekannt') + ').';
  }
  function endungZu(typ) {
    if (/mp4|aac|m4a/.test(typ)) return 'm4a';
    if (/ogg/.test(typ)) return 'ogg';
    return 'webm';
  }

  /* ── Lektion ───────────────────────────────────────────────────────────── */
  let seite = null;        // { lektionsId, st: Lernseite.steuerung, folien }
  let leiste = null;
  let zustand = 'bereit';  // bereit | startet | nimmt-auf | wertet-aus | probe | speichert
  let rekorder = null;
  let stuecke = [];
  let verwerfen = false;
  let probe = null;        // { folie, roh, typ, endung, werte, adresse, sekunden }
  let beginn = 0;
  let uhr = 0;
  let meldungText = '';
  let meldungArt = '';
  const vorschau = new Audio();

  function meldung(text, art) { meldungText = text || ''; meldungArt = art || ''; }
  function aktuelleFolie() {
    if (!seite) return null;
    const n = seite.st.aktuell();
    return seite.folien.find(function (f) { return f.index === n; }) || null;
  }
  function standVon(folie) {
    if (!folie.info) return 'platzhalter';
    return gleicherText(folie.info.text, folie.text) ? 'eigen' : 'geaendert';
  }

  function knopf(klasse, symbolName, text, taste) {
    const b = element('button', klasse);
    b.type = 'button';
    const symbol = Kurs.symbol(symbolName);
    const beschriftung = element('span', '', text);
    b.append(symbol, beschriftung);
    if (taste) {
      const kbd = element('kbd', '', taste);
      kbd.setAttribute('aria-hidden', 'true');
      b.appendChild(kbd);
    }
    return { knopf: b, symbol: symbol, text: beschriftung };
  }

  function baueLeiste() {
    const dock = document.querySelector('.dock');
    const steuerung = document.getElementById('steuerung');
    const wurzel = element('section', 'aufnahme');
    wurzel.setAttribute('aria-label', 'Aufnahme dieser Folie');

    const kopf = element('div', 'aufnahme-kopf');
    const wer = element('span', 'aufnahme-wer');
    wer.title = 'Wer diese Folie spricht';
    const stand = element('span', 'aufnahme-stand');
    const fremd = element('span', 'aufnahme-fremd');
    const meldungFeld = element('span', 'aufnahme-meldung');
    meldungFeld.setAttribute('role', 'status');
    const pegel = element('span', 'aufnahme-pegel');
    pegel.title = 'Pegel des Mikrofons';
    const pegelFuellung = element('span');
    pegel.appendChild(pegelFuellung);
    const einstellungen = element('button', 'rund aufnahme-einstellungen');
    einstellungen.type = 'button';
    einstellungen.setAttribute('aria-label', 'Aufnahme-Einstellungen: Schlüssel, Sprecherin, Mikrofon');
    einstellungen.title = 'Schlüssel, Sprecherin, Mikrofon';
    einstellungen.appendChild(Kurs.symbol('i-optionen'));
    kopf.append(wer, stand, fremd, meldungFeld, pegel, einstellungen);

    const text = element('p', 'aufnahme-text');

    const knoepfe = element('div', 'aufnahme-knoepfe');
    const start = knopf('knopf aufnahme-start', 'i-aufnahme-mikro', 'Aufnehmen', 'R');
    const zeit = element('span', 'aufnahme-zeit');
    zeit.setAttribute('aria-live', 'off');
    const anhoeren = knopf('knopf knopf-geist', 'i-kopfhoerer', 'Anhören');
    const uebernehmen = knopf('knopf knopf-primaer', 'i-haken', 'Übernehmen', 'Enter');
    const verwerfenKnopf = knopf('knopf knopf-geist', 'i-kreuz', 'Verwerfen');
    const naechste = knopf('knopf knopf-geist aufnahme-naechste', 'i-rechts', 'Nächste offene Folie');
    knoepfe.append(start.knopf, zeit, anhoeren.knopf, uebernehmen.knopf, verwerfenKnopf.knopf, naechste.knopf);

    wurzel.append(kopf, text, knoepfe);
    dock.insertBefore(wurzel, steuerung);

    einstellungen.addEventListener('click', function () { oeffneDialog(sprecherDerLektion(), neuGeladen); });
    start.knopf.addEventListener('click', function () { nimmAuf(); });
    anhoeren.knopf.addEventListener('click', function () {
      if (!probe) return;
      if (vorschau.paused) vorschau.play().catch(function () {}); else vorschau.pause();
    });
    uebernehmen.knopf.addEventListener('click', function () { uebernehme(); });
    verwerfenKnopf.knopf.addEventListener('click', function () { verwirfProbe(); meldung('Verworfen.'); zeichne(); });
    naechste.knopf.addEventListener('click', naechsteOffene);

    leiste = {
      wurzel: wurzel, wer: wer, stand: stand, fremd: fremd, meldung: meldungFeld, pegel: pegel, pegelFuellung: pegelFuellung,
      text: text, start: start, zeit: zeit, anhoeren: anhoeren, uebernehmen: uebernehmen, verwerfen: verwerfenKnopf, naechste: naechste
    };
  }

  function zeigeZeit() {
    if (!leiste) return;
    if (zustand === 'nimmt-auf') leiste.zeit.textContent = uhrzeit((performance.now() - beginn) / 1000);
    else if (probe) leiste.zeit.textContent = uhrzeit(probe.sekunden);
    else leiste.zeit.textContent = '';
  }

  function zeichne() {
    if (!leiste) return;
    const folie = aktuelleFolie();
    leiste.wurzel.hidden = !folie;
    if (!folie) return;
    const ich = geraet.lies('sprecher');
    const s = standVon(folie);
    leiste.wurzel.classList.toggle('nimmt-auf', zustand === 'nimmt-auf');
    leiste.wer.textContent = folie.stimme;
    leiste.stand.className = 'aufnahme-stand ' + s;
    if (s === 'platzhalter') leiste.stand.textContent = 'Platzhalterstimme';
    else if (s === 'eigen') leiste.stand.textContent = 'Eigene Aufnahme · ' + kurzDatum(folie.info.aufgenommen) + (folie.info.sprecher ? ' · ' + folie.info.sprecher : '');
    else leiste.stand.textContent = 'Text seit der Aufnahme geändert · neu einsprechen';
    if (folie.laedt && folie.laedt === folie.tonSha) leiste.stand.textContent += ' · lädt …';
    leiste.fremd.hidden = !ich || ich === folie.stimme;
    leiste.fremd.textContent = 'Diese Folie spricht ' + folie.stimme;
    leiste.text.textContent = folie.text;
    leiste.meldung.textContent = meldungText;
    leiste.meldung.className = 'aufnahme-meldung' + (meldungArt ? ' ' + meldungArt : '');

    const nimmt = zustand === 'nimmt-auf';
    leiste.start.knopf.disabled = zustand === 'startet' || zustand === 'wertet-aus' || zustand === 'speichert';
    leiste.start.text.textContent = nimmt ? 'Stopp' : (probe ? 'Neu aufnehmen' : 'Aufnehmen');
    leiste.start.symbol.querySelector('use').setAttribute('href', nimmt ? '#i-aufnahme-stopp' : '#i-aufnahme-mikro');
    leiste.start.symbol.classList.toggle('voll', nimmt);
    leiste.anhoeren.knopf.hidden = zustand !== 'probe';
    leiste.uebernehmen.knopf.hidden = !(zustand === 'probe' || zustand === 'speichert');
    leiste.uebernehmen.knopf.disabled = zustand === 'speichert';
    leiste.uebernehmen.text.textContent = zustand === 'speichert' ? 'Wird gespeichert …' : 'Übernehmen';
    leiste.verwerfen.knopf.hidden = zustand !== 'probe';
    leiste.naechste.knopf.hidden = !ich || nimmt;
    leiste.naechste.text.textContent = 'Nächste offene Folie von ' + ich;
    zeigeZeit();
  }

  async function nimmAuf() {
    const folie = aktuelleFolie();
    if (!folie || zustand === 'startet' || zustand === 'wertet-aus' || zustand === 'speichert') return;
    if (zustand === 'nimmt-auf') { stoppe(false); return; }
    if (!geraet.lies('schluessel') || !geraet.lies('sprecher')) { oeffneDialog(sprecherDerLektion(), neuGeladen); return; }
    seite.st.anhalten();
    verwirfProbe();
    zustand = 'startet';
    meldung('');
    zeichne();
    try {
      await mikrofon();
    } catch (e) {
      zustand = 'bereit';
      meldung(meldungMikrofon(e), 'fehler');
      zeichne();
      return;
    }
    if (aktuelleFolie() !== folie) { zustand = 'bereit'; zeichne(); return; }   // beim Freigeben gewechselt
    const typ = FORMATE.find(function (t) { return MediaRecorder.isTypeSupported(t); });
    try {
      rekorder = new MediaRecorder(strom, typ ? { mimeType: typ, audioBitsPerSecond: BITRATE } : { audioBitsPerSecond: BITRATE });
    } catch (e) {
      zustand = 'bereit';
      meldung(meldungMikrofon(e), 'fehler');
      zeichne();
      return;
    }
    stuecke = [];
    verwerfen = false;
    rekorder.ondataavailable = function (ev) { if (ev.data && ev.data.size) stuecke.push(ev.data); };
    rekorder.onstop = function () { auswerten(folie); };
    rekorder.start(250);
    zustand = 'nimmt-auf';
    beginn = performance.now();
    uhr = setInterval(zeigeZeit, 250);
    if (ersatzMikrofon) meldung('Dein gewähltes Mikrofon ist nicht angeschlossen, es läuft das Standardmikrofon. R stoppt.', 'warnung');
    else meldung('Aufnahme läuft. R stoppt.');
    zeichne();
  }

  function stoppe(wegwerfen) {
    if (!rekorder || rekorder.state === 'inactive') return;
    verwerfen = !!wegwerfen;
    clearInterval(uhr);
    zustand = 'wertet-aus';
    zeichne();
    rekorder.stop();
  }

  async function auswerten(folie) {
    const typ = (rekorder && rekorder.mimeType) || (stuecke[0] && stuecke[0].type) || 'audio/webm';
    const roh = new Blob(stuecke, { type: typ });
    rekorder = null;
    stuecke = [];
    if (verwerfen) { zustand = 'bereit'; zeichne(); return; }
    try {
      const Klang = window.AufnahmeKlang;
      const puffer = await Klang.dekodiere(new Uint8Array(await roh.arrayBuffer()));
      const proben = Klang.mono(puffer);
      const werte = Klang.analysiere(proben, puffer.sampleRate);
      if (verwerfen) { zustand = 'bereit'; zeichne(); return; }
      if (werte.leer) {
        zustand = 'bereit';
        meldung('Keine Sprache erkannt. Prüf das Mikrofon und nimm noch einmal auf.', 'fehler');
        zeichne();
        return;
      }
      const wav = Klang.alsWav(Klang.schneide(proben, puffer.sampleRate, werte), puffer.sampleRate);
      probe = {
        folie: folie, roh: roh, typ: typ, endung: endungZu(typ), werte: werte,
        adresse: URL.createObjectURL(new Blob([wav], { type: 'audio/wav' })), sekunden: werte.ende - werte.anfang
      };
      zustand = 'probe';
      const hinweise = [];
      if (werte.uebersteuert) hinweise.push('Übersteuert: Manche Stellen klingen verzerrt. Sprich etwas leiser oder mit mehr Abstand.');
      if (werte.leise) hinweise.push('Sehr leise: Geh näher ans Mikrofon.');
      meldung(hinweise.length ? hinweise.join(' ') : 'Hör sie dir an. Enter übernimmt, R nimmt noch einmal auf.', hinweise.length ? 'warnung' : '');
      zeichne();
      vorschau.src = probe.adresse;
      vorschau.play().catch(function () { /* ohne Abspielerlaubnis: dann per Knopf */ });
      leiste.uebernehmen.knopf.focus();
    } catch (e) {
      console.error(e);
      zustand = 'bereit';
      meldung('Die Aufnahme ließ sich nicht auswerten. Nimm sie bitte noch einmal auf.', 'fehler');
      zeichne();
    }
  }

  function verwirfProbe() {
    if (!probe) return;
    vorschau.pause();
    vorschau.removeAttribute('src');
    vorschau.load();
    URL.revokeObjectURL(probe.adresse);
    probe = null;
    if (zustand === 'probe') zustand = 'bereit';
  }

  async function uebernehme() {
    if (zustand !== 'probe' || !probe) return;
    const p = probe;
    zustand = 'speichert';
    meldung('');
    vorschau.pause();
    zeichne();
    try {
      const gespeichert = await speichere(p, seite.lektionsId);
      p.folie.info = gespeichert.info;
      p.folie.tonSha = gespeichert.tonSha;
      spieleAufnahme(p.folie, gespeichert.tonSha, p.adresse);   // ab jetzt im Aufnahmemodus statt der Platzhalterstimme
      probe = null;
      zustand = 'bereit';
      meldung('Gespeichert. Im Kurs ist die Aufnahme nach dem nächsten Veröffentlichen zu hören.');
    } catch (e) {
      console.error(e);
      zustand = 'probe';
      meldung(meldungZu(e) + ' Die Probe bleibt, Enter versucht es noch einmal.', 'fehler');
    }
    zeichne();
  }

  function naechsteOffene() {
    const ich = geraet.lies('sprecher');
    const jetzt = seite.st.aktuell();
    const folien = seite.folien;
    const reihe = folien.filter(function (f) { return f.index > jetzt; }).concat(folien.filter(function (f) { return f.index < jetzt; }));
    const ziel = reihe.find(function (f) { return f.stimme === ich && standVon(f) !== 'eigen'; });
    if (ziel) { seite.st.zeige(ziel.index); return; }
    const hier = aktuelleFolie();
    meldung(hier && hier.stimme === ich && standVon(hier) !== 'eigen'
      ? 'Nur diese Folie ist in der Lektion noch offen.'
      : 'In dieser Lektion ist alles von ' + ich + ' eingesprochen.');
    zeichne();
  }

  function sprecherDerLektion() {
    return seite ? Array.from(new Set(seite.folien.map(function (f) { return f.stimme; }))).sort(function (a, b) { return a.localeCompare(b, 'de'); }) : [];
  }

  /* Vorhandene Aufnahmen dieser Lektion: Infos sofort, Ton erst, wenn die Folie dran ist */
  async function ladeInfos() {
    if (!geraet.lies('schluessel')) return;
    try {
      await ladeStand();
    } catch (e) {
      meldung(meldungZu(e), 'fehler');
      zeichne();
      return;
    }
    await Promise.all(seite.folien.map(async function (folie) {
      const platz = stand[seite.lektionsId + '/' + folie.nr];
      if (!eingesprochen(platz)) return;
      try {
        folie.info = await holeInfo(platz.info.sha);
        folie.tonSha = platz.ton.sha;
      } catch (e) {
        console.warn('Angaben zur Aufnahme nicht lesbar:', platz.info.path, e);
      }
    }));
    zeichne();
    holeTon(aktuelleFolie());
  }
  /* tonSha: die Aufnahme, die zur Folie gehört; spielt: die, die sie gerade abspielt; laedt: die,
     die unterwegs ist. Kommt eine an, die inzwischen ersetzt ist, fällt sie weg. */
  function spieleAufnahme(folie, sha, adresse) {
    if (folie.tonAdresse) URL.revokeObjectURL(folie.tonAdresse);
    folie.spielt = sha;
    folie.tonAdresse = adresse;
    folie.schritt.dataset.ton = adresse;
    seite.st.tonNeu(folie.schritt);
  }
  function holeTon(folie) {
    if (!folie || !folie.info || !folie.tonSha || folie.spielt === folie.tonSha || folie.laedt === folie.tonSha) return;
    const sha = folie.tonSha;
    const schnitt = folie.info;
    folie.laedt = sha;
    zeichne();
    (async function () {
      try {
        const Klang = window.AufnahmeKlang;
        const puffer = await Klang.dekodiere(await holeBlob(sha));
        const wav = Klang.alsWav(Klang.schneide(Klang.mono(puffer), puffer.sampleRate, schnitt), puffer.sampleRate);
        if (folie.tonSha === sha) spieleAufnahme(folie, sha, URL.createObjectURL(new Blob([wav], { type: 'audio/wav' })));
      } catch (e) {
        console.warn('Aufnahme nicht abspielbar:', folie.datei, e);
      } finally {
        if (folie.laedt === sha) folie.laedt = null;
        zeichne();
      }
    })();
  }
  function neuGeladen() {
    seite.folien.forEach(function (f) { f.info = null; f.tonSha = null; });
    meldung('');
    zeichne();
    ladeInfos();
  }

  /* Mit Tab zu einem Knopf gegangen: Dann gelten Enter und Leertaste diesem Knopf. Nach einem Klick
     mit der Maus gilt weiter, was unten steht: Enter übernimmt. */
  let mitTab = false;
  function tastatur(ev) {
    if (ev.key === 'Tab') mitTab = true;
    if (!seite || document.querySelector('dialog[open]')) return;   // eigenes Fenster oder das eines Videos
    if (ev.altKey || ev.ctrlKey || ev.metaKey) return;
    const ziel = ev.target;
    if (ziel && ziel.closest && ziel.closest('input, textarea, select, [contenteditable]')) return;
    const taste = ev.key;
    /* Während der Aufnahme bleibt die Folie stehen, und nichts spielt ins Mikrofon */
    if (zustand === 'nimmt-auf' && (taste === 'ArrowLeft' || taste === 'ArrowRight' || taste === ' ' || taste === 'k')) {
      ev.preventDefault();
      ev.stopPropagation();
      return;
    }
    if (taste === 'r' || taste === 'R') {
      ev.preventDefault();
      ev.stopPropagation();
      if (!ev.repeat) nimmAuf();
      return;
    }
    const aufKnopf = !!(ziel && ziel.closest && ziel.closest('button, a, summary'));
    if (taste === 'Enter' && zustand === 'probe' && !(aufKnopf && mitTab)) {
      ev.preventDefault();
      ev.stopPropagation();
      uebernehme();
      return;
    }
    /* Mit einer Probe spielt die Leertaste die Probe, nicht die Folie */
    if (taste === ' ' && zustand === 'probe' && !aufKnopf) {
      ev.preventDefault();
      ev.stopPropagation();
      if (vorschau.paused) vorschau.play().catch(function () {}); else vorschau.pause();
    }
  }

  async function lektion(lektionsId) {
    await vorbereiten();
    const st = window.Lernseite && window.Lernseite.steuerung;
    if (!st || seite) return;
    const folien = tonFolien(st.schritte, 'data-ton-datei').map(function (f) {
      return {
        schritt: f.schritt, index: f.index, datei: f.datei, nr: f.nr, titel: f.schritt.dataset.titel || '',
        stimme: (f.sprech && f.sprech.dataset.sprecher) || STIMME_OHNE_NAMEN, text: textVon(f.sprech),
        info: null, tonSha: null, spielt: null, laedt: null, tonAdresse: null
      };
    });
    seite = { lektionsId: lektionsId, st: st, folien: folien };
    baueLeiste();
    window.addEventListener('keydown', tastatur, true);
    window.addEventListener('pointerdown', function () { mitTab = false; }, true);
    document.addEventListener('lernseite:schritt', function () {
      if (zustand === 'nimmt-auf') { stoppe(true); meldung('Aufnahme abgebrochen: Die Folie hat gewechselt.', 'warnung'); }
      else if (zustand === 'wertet-aus') verwerfen = true;
      else if (zustand === 'probe') { verwirfProbe(); meldung('Die Probe der vorigen Folie ist nicht übernommen.', 'warnung'); }
      else meldung('');
      zeichne();
      holeTon(aktuelleFolie());
    });
    window.addEventListener('beforeunload', function (ev) {
      if (zustand !== 'bereit' && zustand !== 'startet') { ev.preventDefault(); ev.returnValue = ''; }
    });
    zeichne();
    if (!geraet.lies('schluessel') || !geraet.lies('sprecher')) {
      meldung('Zum Speichern fehlt noch dein Aufnahmeschlüssel.', 'warnung');
      zeichne();
      oeffneDialog(sprecherDerLektion(), neuGeladen);
      return;
    }
    await ladeInfos();
  }

  /* ── Kursübersicht: je Lektion, wie viel schon eingesprochen ist ───────── */
  /* Hat sich der Text seit der Aufnahme geändert, ist die Folie nicht fertig: So sagt es die
     Lektion, und so zählt es die Übersicht. null, wenn es die Lektion noch nicht gibt. */
  async function zaehleLektion(kurs, l) {
    const artikel = await Kurs.ladeArtikel(kurs, l);
    if (!artikel) return null;
    const folien = tonFolien(artikel.querySelectorAll('.schritt'), 'data-ton');
    const zahl = { folien: folien.length, eingesprochen: 0, geaendert: 0 };
    await Promise.all(folien.map(async function (f) {
      const platz = stand[l.id + '/' + f.nr];
      if (!eingesprochen(platz)) return;
      zahl.eingesprochen += 1;
      try {
        if (!gleicherText((await holeInfo(platz.info.sha)).text, textVon(f.sprech))) zahl.geaendert += 1;
      } catch (e) {
        console.warn('Angaben zur Aufnahme nicht lesbar:', platz.info.path, e);
      }
    }));
    return zahl;
  }
  function zeigeZahl(karte, zahl) {
    karte.querySelectorAll('.lektion-aufnahmen').forEach(function (alt) { alt.remove(); });
    const fertig = zahl.eingesprochen - zahl.geaendert === zahl.folien;
    karte.appendChild(element('span', 'lektion-aufnahmen' + (fertig ? ' fertig' : ''), zahl.eingesprochen + ' von ' + zahl.folien + ' Folien eingesprochen'));
    if (zahl.geaendert) karte.appendChild(element('span', 'lektion-aufnahmen', zahl.geaendert + ' davon neu einsprechen: Text geändert'));
  }
  async function uebersicht(kurs) {
    await vorbereiten();
    const module = document.getElementById('module');
    if (!module) return;
    let band = document.querySelector('.aufnahme-band');
    if (!band) {
      band = element('div', 'aufnahme-band');
      module.parentNode.insertBefore(band, module);
    }
    band.textContent = '';
    const text = element('p', 'aufnahme-band-text');
    const knopfSchluessel = element('button', 'knopf knopf-geist knopf-klein', 'Aufnahmeschlüssel');
    knopfSchluessel.type = 'button';
    knopfSchluessel.addEventListener('click', function () { oeffneDialog([], function () { uebersicht(kurs); }); });
    band.append(text, knopfSchluessel);
    if (!geraet.lies('schluessel')) {
      text.textContent = 'Aufnahmemodus: Öffne eine Lektion und sprich Folie für Folie ein. Zum Speichern fehlt auf diesem Gerät noch der Aufnahmeschlüssel.';
      return;
    }
    text.textContent = 'Aufnahmemodus: Der Stand wird geladen …';
    try {
      await ladeStand();
    } catch (e) {
      text.textContent = 'Aufnahmemodus: ' + meldungZu(e);
      return;
    }
    const lektionen = Kurs.alleLektionen(kurs);
    const summe = { folien: 0, eingesprochen: 0, geaendert: 0 };
    const fehlen = [];
    /* Eine Lektion nach der anderen: GitHub mag nicht hundert Anfragen auf einmal */
    for (const karte of module.querySelectorAll('.lektion-karte')) {
      const link = karte.querySelector('a.lektion-titel');
      const id = link && new URL(link.href).searchParams.get('id');
      const l = lektionen.find(function (x) { return x.id === id; });
      const zahl = l && await zaehleLektion(kurs, l).catch(function (e) {
        console.warn('Lektion nicht geladen:', id, e);
        fehlen.push(l.nummer || l.titel);
        return null;
      });
      if (!zahl) continue;
      zeigeZahl(karte, zahl);
      Object.keys(summe).forEach(function (k) { summe[k] += zahl[k]; });
    }
    text.textContent = 'Aufnahmemodus: In diesem Kurs ' + (summe.eingesprochen === 1 ? 'ist 1' : 'sind ' + summe.eingesprochen) + ' von ' + summe.folien + ' Folien eingesprochen. ' +
      (summe.geaendert ? 'Neu einzusprechen, weil sich der Text seither geändert hat: ' + summe.geaendert + '. ' : '') +
      (fehlen.length ? 'Nicht mitgezählt, weil sie gerade nicht luden: ' + fehlen.join(', ') + '. Lade die Seite dafür neu. ' : '') +
      'Öffne eine Lektion und sprich Folie für Folie ein.';
  }

  window.Aufnahme = { lektion: lektion, uebersicht: uebersicht };
})();
