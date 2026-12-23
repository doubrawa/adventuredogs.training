/* Szenenbau – gemeinsames Werkzeug für die Szenen der Onlinekurse

   figuren.js zeichnet Hund, Mensch, Hände und die Bühne. Hier liegt, was die Szenen
   mehrerer Kurse daraus machen:
     Zeichenbrett   seite, oben, wechsel – so entsteht eine Szene:
                      seite(name, { rahmen, ort, x, mass, phasen, stand, geraet, bild })
                      oben(name, { rahmen, boden, x, y, mass, phasen, stand, geraet, bild })
                      wechsel(name, { rahmen, phasen, stand, teile })   beides nacheinander
                    bild(b, t, stand, wahl) zeichnet ein Bild auf das Brett b. Was in einem
                    Bild nicht gezeichnet wird, ist unsichtbar. Alle Maße in Hund-Einheiten.
     Kulissen       draussen, raum, zimmer, strasse, dazu Fenster, Möbel, Feuerwerk
     Bewegung       stehen, einzelne Schritte, aufstehen, zu zweit unterwegs
     Figuren        tier, person, leine – weitere Hunde und Menschen in der Szene
     Haltungen      MENSCH.steht, .geht, .sitzt …; beim Hund angst, gespannt, hibbelig,
                    sitzt, liegt, schnueffelt, bellt, hechelt
     Zeichen        am Brett: marke, pfeil, schild, laut, gedanke, herz, zittern, wellen
     Übergänge      sanft, sanfteZahl – wer von einem Bild aufs nächste woanders stünde,
                    gleitet oder blendet hinüber; Figuren am Brett tun das von selbst
     Grundszenen    spaziergang, wedelt, wartet, schautHoch, ruht, gipfel
   Was ein Kurs damit erzählt, steht in seiner szenen.js. Geladen wird erst figuren.js,
   dann diese Datei, dann szenen.js (Kurs.ladeFiguren in kurs.js). */
window.Szenenbau = (function (F) {
  'use strict';

  const el = F.el, rund = F.rund, mische = F.mische, grenze = F.grenze, weich = F.weich, rest = F.rest, spur = F.spur;
  const pose = F.pose, zwischen = F.zwischen, gehe = F.gehe, tritte = F.tritte;
  const SITZ = F.SITZ, PLATZ = F.PLATZ, PFOTEN = F.PFOTEN, NEUTRAL = F.NEUTRAL, GANGART = F.GANGART;
  const BODEN = F.BODEN, MASS = F.MASS, GRAD = F.GRAD;
  const sin = Math.sin, cos = Math.cos;

  /* ── Kulissen ─────────────────────────────────────────────────────────── */
  /* Zimmer: Wand, Boden, Leiste. Alles andere stellen die Szenen als MOEBEL hinein. */
  function zimmer(svg, zeit) {
    const g = el('g', { class: zeit || 'tag' }, svg);
    el('rect', { class: 'zi-wand', x: -1400, y: -1000, width: 3600, height: 1300 }, g);
    el('rect', { class: 'zi-boden', x: -1400, y: 288, width: 3600, height: 1300 }, g);
    el('rect', { class: 'zi-leiste', x: -1400, y: 279, width: 3600, height: 9 }, g);
    return null;
  }
  function wand(svg, zeit) { el('rect', { class: 'zi-wand', x: -1400, y: -1000, width: 3600, height: 3000 }, el('g', { class: zeit || 'tag' }, svg)); return null; }
  /* Dorfstraße mit Häusern und Laternen; schiebe(px) lässt sie vorbeiziehen */
  const HAEUSER = [[14, 150, 96, 168, 'a', 2], [196, 104, 76, 208, 'b', 1], [322, 176, 118, 146, 'c', 3], [524, 96, 84, 190, 'a', 1]];   // x, Breite, First, Wand, Farbe, Fenster je Reihe
  function haus(eltern, h, i) {
    const x = h[0], b = h[1], first = h[2], wand = 282 - h[3];
    el('rect', { class: 'do-wand-' + h[4], x: x, y: wand, width: b, height: h[3] }, eltern);
    el('path', { class: 'do-dach', d: 'M' + (x - 9) + ' ' + (wand + 4) + 'L' + (x + b / 2) + ' ' + (first - 34) + 'L' + (x + b + 9) + ' ' + (wand + 4) + 'Z' }, eltern);
    const weite = b / (h[5] + 1);
    for (let r = 0; r < 2; r++) {
      for (let k = 1; k <= h[5]; k++) {
        const an = (i * 7 + r * 3 + k * 5) % 4 !== 0;
        el('rect', { class: an ? 'do-fenster hell' : 'do-fenster', x: rund(x + weite * k - 10), y: wand + 18 + r * 50, width: 20, height: 26, rx: 2 }, eltern);
      }
    }
    el('path', { class: 'do-tuer', d: 'M' + rund(x + b * 0.5 - 12) + ' 282 V' + (282 - 44) + ' h24 V282 Z' }, eltern);
  }
  function strasse(svg, zeit) {
    const g = el('g', { class: zeit || 'tag' }, svg);
    el('rect', { class: 'la-himmel', x: -1400, y: -1000, width: 3600, height: 1400 }, g);
    el('circle', { class: 'la-hof', cx: 604, cy: 26, r: 32 }, g);
    el('circle', { class: 'la-sonne', cx: 604, cy: 26, r: 19 }, g);
    const fern = el('g', {}, g);
    [-1280, -640, 0, 640, 1280].forEach(function (x) {
      const k = el('g', { transform: 'translate(' + x + ' 0)' }, fern);
      el('path', { class: 'la-huegel', d: 'M-1 290 V190 C80 150 170 176 250 158 C350 136 440 178 520 160 C570 150 610 170 641 190 V290 Z' }, k);
      HAEUSER.forEach(function (h, i) { haus(k, h, i); });
    });
    el('rect', { class: 'do-gehweg', x: -1400, y: 282, width: 3600, height: 60 }, g);
    el('rect', { class: 'do-kante', x: -1400, y: 340, width: 3600, height: 7 }, g);
    el('rect', { class: 'do-strasse', x: -1400, y: 347, width: 3600, height: 1000 }, g);
    const lampen = el('g', {}, g);
    [-1280, -640, 0, 640, 1280].forEach(function (x) { laterne(lampen, x + 474, 288); });
    return { schiebe: function (weg) { [fern, lampen].forEach(function (e) { e.setAttribute('transform', 'translate(' + rund(-rest(weg * (e === fern ? 0.55 : 1), 640)) + ' 0)'); }); } };
  }
  function laterne(eltern, x, y) {
    const g = el('g', { transform: 'translate(' + x + ' ' + y + ')' }, eltern);
    el('path', { class: 'do-schein', d: 'M-10 -196 L-86 14 H86 L10 -196 Z' }, g);
    el('path', { class: 'do-mast', d: 'M0 0 V-190' }, g);
    el('path', { class: 'do-lampe', d: 'M-12 -190 L-8 -212 H8 L12 -190 Z' }, g);
    el('path', { class: 'do-haube', d: 'M-13 -212 L0 -224 L13 -212 Z' }, g);
  }
  /* Landschaft von Adventure Fit, auf Wunsch am Abend oder in der Nacht */
  function draussen(svg, zeit) {
    const l = F.landschaft(svg);
    if (zeit) l.gruppe.setAttribute('class', zeit);
    return l;
  }
  const KULISSEN = { draussen: draussen, zimmer: zimmer, wand: wand, strasse: strasse, raum: function (svg) { F.raum(svg); return null; } };

  /* ── Fenster, Feuerwerk, Schall ───────────────────────────────────────── */
  /* Raketen, die nacheinander aufgehen: orte = [[x, y, Radius], …]; t = Sekunden seit dem Knall */
  function feuerwerk(eltern, orte) {
    const raketen = orte.map(function (o, i) {
      const g = el('g', { class: 'fw fw-' + i % 3, transform: 'translate(' + o[0] + ' ' + o[1] + ')' }, eltern);
      const striche = [];
      for (let k = 0; k < 12; k++) striche.push([el('line', {}, g), k * 30 * GRAD]);
      return function (u) {
        g.style.opacity = u <= 0 || u >= 1 ? 0 : rund(1 - u * u * u);
        if (u <= 0 || u >= 1) return;
        const a = o[2] * (1 - Math.pow(1 - u, 3)), b = o[2] * (1 - Math.pow(1 - Math.max(0, u - 0.22), 3));
        striche.forEach(function (s) { Object.entries({ x1: b * cos(s[1]), y1: b * sin(s[1]), x2: a * cos(s[1]), y2: a * sin(s[1]) }).forEach(function (e) { s[0].setAttribute(e[0], rund(e[1])); }); });
      };
    });
    return function (t) { raketen.forEach(function (r, i) { r((t - i * 0.26) / (1.5 - 0.1 * i)); }); };
  }
  /* Drei Bögen laufen von (x, y) weg. richtung in Grad, weit = wie weit sie kommen */
  function wellen(eltern, klasse) {
    const bogen = [0, 1, 2].map(function () { return el('path', { class: klasse ? 'welle ' + klasse : 'welle' }, eltern); });
    return function (x, y, t, stark, richtung, weit) {
      bogen.forEach(function (w, i) {
        const u = (t - i * 0.16) / 1.1;
        w.style.opacity = u <= 0 || u >= 1 ? 0 : rund(0.75 * stark * (1 - u));
        if (u <= 0 || u >= 1) return;
        const r = (weit || 100) * (0.2 + 0.8 * u), a = ((richtung || 0) - 32) * GRAD, b = ((richtung || 0) + 32) * GRAD;
        w.setAttribute('d', 'M' + rund(x + r * cos(a)) + ' ' + rund(y + r * sin(a)) + 'A' + rund(r) + ' ' + rund(r) + ' 0 0 1 ' + rund(x + r * cos(b)) + ' ' + rund(y + r * sin(b)));
      });
    };
  }
  /* Fenster mit Blick nach draußen, 196 × 150 Punkte mal gross; zeit tag, abend oder nacht */
  let laufnummer = 0;
  function fenster(eltern, x, y, gross, zeit) {
    const id = 'fenster-' + (++laufnummer);
    const g = el('g', { class: zeit || 'tag', transform: 'translate(' + x + ' ' + y + ') scale(' + gross + ')' }, eltern);
    el('rect', { width: 196, height: 150, rx: 6 }, el('clipPath', { id: id }, g));
    const innen = el('g', { 'clip-path': 'url(#' + id + ')' }, g);
    el('rect', { class: 'la-himmel', width: 196, height: 150 }, innen);
    el('circle', { class: 'la-sonne', cx: 150, cy: 36, r: 14 }, innen);
    if (zeit === 'nacht') [[22, 24], [58, 14], [84, 40], [118, 18], [176, 62], [112, 56], [30, 62]].forEach(function (s) { el('circle', { class: 'fe-stern', cx: s[0], cy: s[1], r: 1.5 }, innen); });
    const feuer = feuerwerk(innen, [[62, 52, 34], [142, 46, 42], [104, 76, 28]]);
    el('path', { class: 'fe-haus', d: 'M0 150 V120 L18 106 L36 120 V112 H58 V128 L78 110 L98 128 V118 H122 V98 L134 84 L146 98 V126 L164 112 L182 126 H196 V150 Z' }, innen);
    const zacke = el('path', { class: 'fe-zacke', d: 'M118 0 L96 44 L112 44 L88 96 L130 34 L112 34 L132 0 Z' }, innen);
    const regen = el('path', { class: 'fe-regen', d: tropfen() }, innen);
    const blitz = el('rect', { class: 'fe-blitz', width: 196, height: 150 }, innen);
    el('path', { class: 'fe-rahmen', d: 'M0 0 H196 V150 H0 Z M98 0 V150 M0 66 H196' }, g);
    el('rect', { class: 'fe-bank', x: -14, y: 150, width: 224, height: 11, rx: 3 }, g);
    const stoff = [[-16, 1], [212, -1]].map(function (s) { return { von: s[0], nach: s[1], p: el('path', { class: 'fe-vorhang' }, g), falten: el('path', { class: 'fe-falten' }, g) }; });
    el('rect', { class: 'fe-stange', x: -26, y: -19, width: 248, height: 6, rx: 3 }, g);
    const f = {
      mitte: [x + 98 * gross, y + 75 * gross],
      vorhang: function (zu) {   // 0 offen, 1 zu
        const b = mische(24, 118, zu);
        stoff.forEach(function (s) {
          s.p.setAttribute('d', 'M' + s.von + ' -16 H' + rund(s.von + s.nach * b) + ' C' + rund(s.von + s.nach * (b - 5)) + ' 60 ' + rund(s.von + s.nach * (b + 3)) + ' 110 ' + rund(s.von + s.nach * b) + ' 172 H' + s.von + ' Z');
          s.falten.setAttribute('d', [0.22, 0.45, 0.7, 0.9].map(function (a, i) { return 'M' + rund(s.von + s.nach * b * a) + ' -10 C' + rund(s.von + s.nach * (b * a + 2)) + ' 50 ' + rund(s.von + s.nach * (b * a - 3)) + ' 100 ' + rund(s.von + s.nach * b * a) + ' ' + (158 + 6 * (i % 2)); }).join(''));
        });
      },
      /* t = Sekunden seit dem Knall. Ein einziger weicher Schein je Knall, kein Flackern. */
      knall: function (t, stark) { feuer(t); blitz.style.opacity = t < 0 ? 0 : rund(0.4 * stark * grenze(1 - t / 0.35, 0, 1)); },
      gewitter: function (t, stark) { const k = t < 0 ? 0 : grenze(1 - t / 0.5, 0, 1); zacke.style.opacity = rund(stark * k); blitz.style.opacity = rund(0.3 * stark * k); },
      regen: function (t, stark) { regen.style.opacity = rund(0.8 * stark); regen.setAttribute('transform', 'translate(' + rund(-rest(t * 60, 40) * 0.3) + ' ' + rund(rest(t * 60, 40)) + ')'); }
    };
    f.vorhang(0); f.gewitter(-1, 0); f.regen(0, 0);
    return f;
  }
  function tropfen() {
    let d = '';
    for (let i = 0; i < 60; i++) d += 'M' + (i * 53) % 230 + ' ' + ((i * 37) % 200 - 44) + 'l-3 11';
    return d;
  }

  /* ── Möbel ────────────────────────────────────────────────────────────── */
  /* Maße in Zentimetern wie Hund und Mensch, x = linke Kante oder Mitte (m). Boden y = 0;
     was an der Wand steht, steht etwas höher. */
  /* Zwei Achtel mit Balken: Hals, Balken, Hals, Kopf, Kopf */
  const NOTE = 'M-1.5 0 V-11.6 H0.2 V0 Z M-1.5 -12 L7.2 -14.5 V-10.7 L-1.5 -8.2 Z M5.5 -13.6 H7.2 V-3 H5.5 Z M0.2 0 a3 2.4 0 1 1 -6 0 a3 2.4 0 1 1 6 0 Z M7.2 -3 a3 2.4 0 1 1 -6 0 a3 2.4 0 1 1 6 0 Z';
  const MOEBEL = {
    teppich: function (e, m, breit) { el('ellipse', { class: 'mo-teppich', cx: m, cy: 4, rx: breit / 2, ry: 11 }, e); },
    bild: function (e, x, y) {
      const g = el('g', { transform: 'translate(' + x + ' ' + y + ')' }, e);
      el('rect', { class: 'mo-bild', width: 90, height: 57, rx: 3 }, g);
      el('path', { class: 'la-berg', d: 'M6 51 V38 L23 20 L35 32 L55 12 L84 42 V51 Z' }, g);
      el('path', { class: 'la-schnee', d: 'M55 12 L63 20 L58 24 L54 20 L49 24 L47 20 Z' }, g);
    },
    /* Sessel von der Seite, wer darin sitzt, blickt nach rechts (Hüfte bei x + 34):
       Lehne und Sitz liegen hinter dem Menschen, die Armlehne davor */
    sesselHinten: function (e, x) {
      const g = el('g', { transform: 'translate(' + x + ' 0)' }, e);
      el('path', { class: 'mo-fuss', d: 'M12 -8 V0 M70 -8 V0' }, g);
      el('path', { class: 'mo-sessel-hinten', d: 'M6 -10 L-8 -82 C-10 -93 -3 -99 5 -98 C12 -97 15 -92 16 -85 L26 -44 H70 C76 -44 79 -40 79 -35 V-18 C79 -12 76 -10 70 -10 Z' }, g);
    },
    sesselVorn: function (e, x) { el('path', { class: 'mo-sessel', transform: 'translate(' + x + ' 0)', d: 'M14 -8 V-52 C8 -53 6 -63 14 -65 H56 C66 -64 66 -53 58 -52 L56 -8 Z' }, e); },
    tisch: function (e, x, breit, hoch) {
      const h = hoch || 74;
      el('path', { class: 'mo-bein', d: 'M' + (x + 9) + ' ' + -h + ' V-3 M' + (x + breit - 9) + ' ' + -h + ' V-3' }, e);
      el('rect', { class: 'mo-platte', x: x, y: -h - 7, width: breit, height: 8, rx: 3 }, e);
    },
    /* Futterschrank; offen(u) schwenkt die obere Tür auf */
    schrank: function (e, x) {
      const g = el('g', { transform: 'translate(' + x + ' -178)' }, e);
      el('rect', { class: 'mo-schrank', width: 88, height: 170, rx: 3 }, g);
      el('rect', { class: 'mo-fach', x: 6, y: 7, width: 76, height: 78 }, g);
      el('path', { class: 'mo-brett', d: 'M6 49 H82' }, g);
      el('path', { class: 'mo-sack', d: 'M15 47 V24 C15 20 37 20 37 24 V47 Z M44 84 V60 C44 54 72 54 72 60 V84 Z' }, g);
      el('path', { class: 'mo-knochen', d: 'M52 70 H63 M51 68 a2 2 0 1 0 0 4 M64 68 a2 2 0 1 1 0 4' }, g);
      const tuer = el('path', { class: 'mo-klappe' }, g);
      const griff = el('circle', { class: 'mo-griff', r: 2.8, cy: 50 }, g);
      el('path', { class: 'mo-fuge', d: 'M3 92 H85 M44 97 V166 M37 128 V138 M51 128 V138' }, g);
      const schwinge = sanfteZahl();
      return function (offen) {
        const u = schwinge(offen), b = mische(76, -32, weich(u));
        tuer.setAttribute('d', 'M82 7 L' + rund(82 - b) + ' ' + rund(7 - 5 * weich(u)) + ' V' + rund(85 + 5 * weich(u)) + ' L82 85 Z');
        griff.setAttribute('cx', rund(82 - b * 0.88));
      };
    },
    kommode: function (e, x) {
      el('path', { class: 'mo-schrank', d: 'M' + x + ' -62 H' + (x + 104) + ' V-8 H' + x + ' Z' }, e);
      el('path', { class: 'mo-fuge', d: 'M' + (x + 52) + ' -60 V-10 M' + (x + 42) + ' -42 h-6 M' + (x + 62) + ' -42 h6' }, e);
    },
    /* Lautsprecher; spielt(t, an) lässt Noten steigen, an: 0..1 */
    musik: function (e, x, y) {
      el('rect', { class: 'mo-box', x: x, y: y - 24, width: 38, height: 24, rx: 4 }, e);
      el('circle', { class: 'mo-ton', cx: x + 12, cy: y - 12, r: 6 }, e);
      el('circle', { class: 'mo-ton', cx: x + 28, cy: y - 12, r: 4 }, e);
      const noten = [0, 1, 2].map(function () { return el('path', { class: 'mo-note', d: NOTE }, e); });
      return function (t, an) {
        noten.forEach(function (n, i) {
          const u = rest(t * 0.36 + i / 3, 1);
          n.style.opacity = rund(an * sin(Math.PI * u));
          n.setAttribute('transform', 'translate(' + rund(x + 24 + 22 * u + 6 * sin(u * 7 + i)) + ' ' + rund(y - 28 - 50 * u) + ')');
        });
      };
    },
    /* Offene Höhle mit Kissen: hinten vor dem Hund bauen, vorn nach ihm */
    hoehleHinten: function (e, m) {
      el('path', { class: 'mo-hoehle', d: 'M' + (m - 77) + ' 0 C' + (m - 81) + ' -68 ' + (m - 48) + ' -93 ' + m + ' -93 C' + (m + 48) + ' -93 ' + (m + 81) + ' -68 ' + (m + 77) + ' 0 Z' }, e);
      el('path', { class: 'mo-hoehle-innen', d: 'M' + (m - 63) + ' 0 C' + (m - 66) + ' -55 ' + (m - 38) + ' -76 ' + m + ' -76 C' + (m + 38) + ' -76 ' + (m + 66) + ' -55 ' + (m + 63) + ' 0 Z' }, e);
    },
    hoehleVorn: function (e, m) { el('path', { class: 'mo-kissen', d: 'M' + (m - 75) + ' -9 C' + (m - 48) + ' -1 ' + (m + 48) + ' -1 ' + (m + 75) + ' -9 C' + (m + 81) + ' 0 ' + (m + 76) + ' 9 ' + (m + 64) + ' 9 H' + (m - 64) + ' C' + (m - 76) + ' 9 ' + (m - 81) + ' 0 ' + (m - 75) + ' -9 Z' }, e); },
    kissen: function (e, m) {
      el('path', { class: 'ki-rand', d: 'M' + (m - 75) + ' 6 C' + (m - 83) + ' -8 ' + (m - 69) + ' -17 ' + (m - 53) + ' -14 H' + (m + 53) + ' C' + (m + 71) + ' -17 ' + (m + 83) + ' -7 ' + (m + 75) + ' 6 C' + (m + 71) + ' 12 ' + (m - 71) + ' 12 ' + (m - 75) + ' 6 Z' }, e);
      el('ellipse', { class: 'ki-innen', cx: m, cy: -7, rx: 62, ry: 8 }, e);
    },
    /* Haustür in der Wand; offen(u) schwenkt sie auf, dahinter ist es draußen */
    tuer: function (e, x, zeit) {
      const g = el('g', { class: zeit || 'tag', transform: 'translate(' + x + ' -12)' }, e);
      el('rect', { class: 'mo-rahmen', x: -7, y: -204, width: 100, height: 204, rx: 2 }, g);
      el('rect', { class: 'la-himmel', width: 86, height: 197, y: -197 }, g);
      el('path', { class: 'la-huegel', d: 'M0 0 V-74 C24 -86 52 -70 86 -82 V0 Z' }, g);
      el('path', { class: 'la-weg', d: 'M28 0 C34 -26 44 -44 40 -66 H46 C54 -44 60 -24 74 0 Z' }, g);
      const blatt = el('path', { class: 'mo-tuer' }, g);
      const griff = el('circle', { class: 'mo-griff', r: 3 }, g), schwinge = sanfteZahl();
      return function (offen) {
        const u = schwinge(offen), b = mische(86, 17, weich(u));
        blatt.setAttribute('d', 'M0 -197 L' + rund(b) + ' ' + rund(-197 - 7 * weich(u)) + ' V' + rund(6 * weich(u)) + ' L0 0 Z');
        griff.setAttribute('cx', rund(b * 0.88)); griff.setAttribute('cy', -96);
      };
    },
    /* Hakenleiste mit Jacke, Tasche und Leine; das Ergebnis blendet jedes Stück einzeln ein */
    garderobe: function (e, x) {
      el('path', { class: 'mo-leiste', d: 'M' + x + ' -158 H' + (x + 92) }, e);
      const stueck = function (klasse, d) { const p = el('path', { class: klasse, d: d }, e); return function (da) { p.style.opacity = rund(da); }; };
      return {
        jacke: stueck('mo-jacke', 'M' + (x + 14) + ' -156 l-11 9 l-4 44 h9 l2 -26 v44 h22 v-44 l2 26 h9 l-4 -44 l-11 -9 q-7 6 -14 0 Z'),
        tasche: stueck('mo-tasche', 'M' + (x + 47) + ' -154 q9 -9 18 0 l0 20 h5 v31 h-28 v-31 h5 Z'),
        leine: stueck('mo-leine', 'M' + (x + 82) + ' -156 c-12 14 -12 42 0 50 c11 -8 11 -36 0 -50')
      };
    },
    /* Wanduhr; tempo = Umläufe des großen Zeigers je Sekunde */
    uhr: function (e, x, y, r) {
      const g = el('g', {}, e);
      el('circle', { class: 'mo-uhr', cx: x, cy: y, r: r }, g);
      const gross = el('path', { class: 'mo-zeiger' }, g), klein = el('path', { class: 'mo-zeiger' }, g), drehe = sanfteZahl();
      return mitAus(function (zeit) {
        const umlaeufe = drehe(zeit);
        g.style.opacity = 1;
        [[gross, umlaeufe, 0.74], [klein, umlaeufe / 12 + 0.3, 0.48]].forEach(function (z) {
          const w = z[1] * 2 * Math.PI - Math.PI / 2;
          z[0].setAttribute('d', 'M' + x + ' ' + y + 'L' + rund(x + r * z[2] * cos(w)) + ' ' + rund(y + r * z[2] * sin(w)));
        });
      }, g);
    },
    /* Lattenzaun quer über den Weg, von bis in Zentimetern */
    zaun: function (e, von, bis, hoch) {
      const h = hoch || 72, g = el('g', {}, e);
      el('path', { class: 'zaun-holm', d: 'M' + (von - 4) + ' ' + -(h - 12) + ' H' + bis + ' M' + (von - 4) + ' ' + -(h * 0.36) + ' H' + bis }, g);
      let d = '';
      for (let x = von; x < bis; x += 17) d += 'M' + x + ' 2 V' + -h + ' l5.5 -7 l5.5 7 V2 Z';
      el('path', { class: 'zaun', d: d }, g);
      return mitAus(function () { g.style.opacity = 1; }, g);
    },
    /* Abreißkalender; das Ergebnis setzt die Zahl */
    kalender: function (e, x, y, gross) {
      const g = el('g', { transform: 'translate(' + x + ' ' + y + ') scale(' + (gross || 1) + ')' }, e);
      el('rect', { class: 'kalender', width: 52, height: 56, rx: 5 }, g);
      el('path', { class: 'kalender-kopf', d: 'M5 0 H47 C50 0 52 2 52 5 V15 H0 V5 C0 2 2 0 5 0 Z' }, g);
      const zahl = el('text', { class: 'kalender-zahl', x: 26, y: 47, 'text-anchor': 'middle' }, g);
      return function (text) { if (zahl.textContent !== String(text)) zahl.textContent = text; };
    },
    /* Bank oder Stuhl von der Seite, Hüfte bei x + 26 */
    bank: function (e, x) {
      const g = el('g', { transform: 'translate(' + x + ' 0)' }, e);
      el('path', { class: 'mo-gestell', d: 'M6 0 L12 -42 L0 -88 M50 0 V-42' }, g);
      el('path', { class: 'mo-latte', d: 'M8 -44 H56 M3 -62 L0 -74 M-1 -78 L-4 -90' }, g);
    },
    napf: function (e, m) { el('path', { class: 'mo-napf', d: 'M' + (m - 13) + ' 2 L' + (m - 10) + ' -9 H' + (m + 10) + ' L' + (m + 13) + ' 2 Z' }, e); }
  };

  /* ── Weiche Übergänge ─────────────────────────────────────────────────── */
  /* Beginnt eine Geschichte von vorn oder schaltet jemand um, stünde eine Figur von einem
     Bild aufs nächste woanders. Stattdessen gleitet sie in die neue Haltung; ist der Weg
     weit, blendet sie aus und am neuen Ort wieder ein. Als Sprung gilt, was viel schneller
     geht als die Bewegung davor. */
  const GLEITEN = 0.34, BLENDEN = 0.46, WEIT_WEG = 30;
  let buehne = { dt: 0, nr: 0 };   // die Bühne, die gerade zeichnet
  function gemischt(a, b, u) {
    const n = {};
    Object.keys(b).forEach(function (k) {
      const x = a[k] === undefined ? b[k] : a[k];
      n[k] = Array.isArray(b[k]) ? b[k].map(function (v, i) { return mische(x[i] === undefined ? v : x[i], v, u); }) : mische(x, b[k], u);
    });
    return n;
  }
  /* Weitester Weg eines Teils in Einheiten; Winkel zählen etwa so wie der Weg an ihrem Ende */
  function abstand(a, b) {
    let m = Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y), 30 * Math.abs(a.r - b.r));
    Object.keys(b.p).forEach(function (k) {
      const v = a.p[k], n = b.p[k];
      if (v === undefined) return;
      m = Math.max(m, Array.isArray(n) ? Math.max(Math.abs(n[0] - v[0]), Math.abs(n[1] - v[1])) : 0.35 * Math.abs(n - v));
    });
    return m;
  }
  /* Aufruf je Bild mit { x, y, r, da, p }: Ort, Blickrichtung, Deckkraft und Haltung. Zurück
     kommt dasselbe, wie es gerade zu zeigen ist. nurNah: Weite Sprünge bleiben Sprünge. */
  function sanft(nurNah) {
    let ziel = null, gezeigt = null, von = null, u = 1, weit = false, tempo = 60, zuletzt = 0;
    const ort = function (a) { return a.x + (a.p.huefte ? a.p.huefte[0] : 0); };
    const beginne = function (neu) {
      weit = Math.abs(ort(neu) - ort(ziel)) > WEIT_WEG || Math.abs(neu.y - ziel.y) > WEIT_WEG || Math.abs(neu.r - ziel.r) > 1;
      von = gezeigt;
      u = weit && nurNah ? 1 : weit && von.da < 0.05 ? 0.5 : 0;
    };
    return function (neu) {
      const dt = buehne.dt, d = ziel ? abstand(ziel, neu) : 0;
      if (dt > 0.5 || (!ziel && buehne.nr < 3)) u = 1;                       // die Szene beginnt
      else if (!ziel || zuletzt !== buehne.nr - 1) { von = null; weit = true; u = nurNah ? 1 : 0.5; }   // tritt neu auf
      else if (dt === 0) { if (d > 0.05) u = 1; }                            // angehalten und verstellt
      else if (d > 7 && d > 2 * tempo * dt) beginne(neu);
      else tempo = Math.max(60, d / dt, tempo * Math.pow(0.2, dt));
      zuletzt = buehne.nr;
      ziel = neu;
      if (u < 1) u = Math.min(1, u + dt / (weit ? BLENDEN : GLEITEN));
      if (u === 1) gezeigt = neu;
      else if (!weit) { const k = weich(u); gezeigt = { x: mische(von.x, neu.x, k), y: mische(von.y, neu.y, k), r: mische(von.r, neu.r, k), da: mische(von.da, neu.da, k), p: gemischt(von.p, neu.p, k) }; }
      else if (u < 0.5) gezeigt = Object.assign({}, von, { da: von.da * (1 - weich(2 * u)) });
      else gezeigt = Object.assign({}, neu, { da: neu.da * weich(2 * u - 1) });
      return gezeigt;
    };
  }
  /* Dasselbe für eine einzelne Zahl von 0 bis 1, etwa wie weit eine Tür offen steht */
  function sanfteZahl() {
    const gleite = sanft();
    return function (u) { return gleite({ x: 0, y: 0, r: 1, da: 1, p: { u: 100 * u } }).p.u / 100; };
  }

  /* ── Zeichenbrett ─────────────────────────────────────────────────────── */
  /* Hält Hände, Pfeile und Zeichen bereit und blendet aus, was im aktuellen Bild
     nicht vorkommt. bild(x, y) rechnet Hund-Einheiten in Bühnenpunkte um. */
  function brett(svg, ebene, bild, neuerHund) {
    const vorrat = Object.create(null);
    const benutzt = new Set();
    const hole = function (art, name, baue) {
      let i = 0;
      while (benutzt.has(name + i)) i++;
      benutzt.add(name + i);
      if (!vorrat[name + i]) vorrat[name + i] = { zeichne: baue(), aus: art };
      return vorrat[name + i].zeichne;
    };
    const hund = neuerHund(ebene);
    const gleite = sanft(true), sicht = blickfeld(svg);
    const b = {
      ebene: ebene, hundGruppe: hund.gruppe, zeit: 0, dt: 0, nr: 0,
      anfang: function (zeit, dt) { b.zeit = zeit; b.dt = dt; b.nr++; buehne = b; benutzt.clear(); },
      ende: function () { Object.keys(vorrat).forEach(function (k) { if (!benutzt.has(k)) vorrat[k].aus(vorrat[k].zeichne); }); },
      /* traege: gleitet aus der letzten Haltung hinüber (Rest nach einer Sekunde) */
      hund: function (p, blick, traege) {
        b.haltung = traege && b.haltung ? zwischen(b.haltung, p, 1 - Math.pow(traege, b.dt)) : gleite({ x: 0, y: 0, r: 1, da: 1, p: p }).p;
        b.lage = hund.stelle(b.haltung, b.zeit, blick);
        return b.lage;
      },
      hand: function (art, x, y, da, drehung, vonLinks) {
        const h = hole(function (v) { v.zeige(0, 0, 0); }, 'hand-' + art, function () { return { zeige: F.baueHand(ebene, art), gleite: sanft() }; });
        const s = h.gleite({ x: x, y: y, r: 1, da: da === undefined ? 1 : da, p: { drehung: drehung || 0 } });
        h.zeige(s.x, s.y, s.da, s.p.drehung, vonLinks);
      },
      pfeil: function (ax, ay, bx, by, staerke, klasse, beide) {
        const a = bild(ax, ay), e = bild(bx, by);
        hole(function (p) { p(0, 0, 1, 1, 0); }, 'pfeil-' + (klasse || ''), function () { return F.bauePfeil(svg, klasse); })(a[0], a[1], e[0], e[1], staerke, beide);
      },
      marke: function (art, x, y) {
        const a = bild(x, y);
        hole(function (m) { m(0, 0, ''); }, 'marke', function () { return F.baueMarke(svg); })(a[0], a[1], art);
      },
      klick: function (x, y, u) {
        const a = bild(x, y);
        hole(function (k) { k(0, 0, 0); }, 'klick', function () { return F.baueKlick(svg); })(a[0], a[1], u);
      },
      wellen: function (x, y, t, stark, richtung, weit, klasse) {
        hole(function (w) { w(0, 0, -1, 0); }, 'wellen-' + (klasse || ''), function () { return wellen(ebene, klasse); })(x, y, t, stark, richtung, weit);
      },
      /* Beschriftung zur Stelle (x, y); dx und dy versetzen das Schild in Bühnenpunkten */
      schild: function (wort, x, y, dx, dy, an) {
        const a = bild(x, y);
        hole(function (s) { s(0, 0, 0, 0, '', false); }, 'schild', function () { return schild(svg, sicht); })(a[0] + dx, a[1] + dy, a[0], a[1], wort, an !== false);
      },
      /* Laut vor dem Maul: bellt, fiept oder knurrt; links: nach links */
      laut: function (art, x, y, stark, links) {
        const p = hole(function (q) { q.style.opacity = 0; }, 'laut-' + art, function () { return el('path', { class: 'laut ' + art, d: LAUTE[art] }, ebene); });
        p.style.opacity = rund(stark);
        p.setAttribute('transform', 'translate(' + rund(x) + ' ' + rund(y) + ')' + (links ? ' scale(-1 1)' : ''));
      },
      /* Gedankenblase über dem Kopf (x, y) mit einem Bild aus GEDANKEN */
      gedanke: function (was, x, y, da, links) {
        const q = hole(function (g) { g.gruppe.style.opacity = 0; }, 'gedanke', baueGedanke.bind(null, ebene));
        const s = q.gleite({ x: x, y: y, r: 1, da: da, p: {} });
        /* Sie ist 53 Einheiten hoch und rutscht nach unten, bevor sie oben anstößt */
        const feld = sicht(), hoch = bild(0, s.y - 53)[1], tiefer = feld ? Math.max(0, feld.oben + 4 * feld.s - hoch) / (bild(0, 1)[1] - bild(0, 0)[1]) : 0;
        q.gruppe.style.opacity = rund(s.da);
        q.gruppe.setAttribute('transform', 'translate(' + rund(s.x) + ' ' + rund(s.y + tiefer) + ')' + (links ? ' scale(-1 1)' : ''));
        q.zeichen.setAttribute('d', GEDANKEN[was]);
        q.zeichen.setAttribute('class', 'gd-zeichen ' + was);
        q.zeichen.setAttribute('transform', 'translate(21 -34)' + (links ? ' scale(-1 1)' : ''));
      },
      /* Klopfendes Herz; schnell 0..1 */
      herz: function (x, y, schnell, da) {
        const q = hole(function (h) { h.form.style.opacity = 0; }, 'herz', function () { return { form: el('path', { class: 'herz', d: 'M0 5 C-8 -1 -7 -8 -2.6 -8 C-1 -8 0 -6.6 0 -5.4 C0 -6.6 1 -8 2.6 -8 C7 -8 8 -1 0 5 Z' }, ebene), gleite: sanft() }; });
        const schlag = Math.pow(0.5 + 0.5 * sin(b.zeit * mische(4.4, 11, schnell)), 3);
        const s = q.gleite({ x: x, y: y, r: 1, da: da === undefined ? 1 : da, p: {} });
        q.form.style.opacity = rund(s.da);
        q.form.setAttribute('transform', 'translate(' + rund(s.x) + ' ' + rund(s.y) + ') scale(' + rund(mische(0.86, 0.95, schnell) + 0.32 * schlag) + ')');
      },
      /* Zitterstriche neben dem Körper */
      zittern: function (x, y, stark, links) {
        const p = hole(function (q) { q.style.opacity = 0; }, 'zittern', function () { return el('path', { class: 'zittern', d: 'M0 0 q5 5 0 10 q-5 5 0 10 M8 3 q4 4 0 8 q-4 4 0 8' }, ebene); });
        p.style.opacity = rund(stark * (0.55 + 0.45 * sin(b.zeit * 21)));
        p.setAttribute('transform', 'translate(' + rund(x) + ' ' + rund(y) + ')' + (links ? ' scale(-1 1)' : ''));
      },
      /* Freie Form: d in Hund-Einheiten */
      form: function (klasse, d, da) {
        const p = hole(function (x) { x.style.opacity = 0; }, 'form-' + klasse, function () { return el('path', { class: klasse }, ebene); });
        p.setAttribute('d', d);
        p.style.opacity = da === undefined ? 1 : rund(da);
      }
    };
    return b;
  }

  function baueGedanke(eltern) {
    const g = el('g', { class: 'gd' }, eltern);
    el('circle', { cx: 3, cy: -3, r: 2.2 }, g);
    el('circle', { cx: 8, cy: -10, r: 3.6 }, g);
    el('path', { d: 'M8 -22 C2 -26 3 -36 9 -39 C10 -48 21 -52 27 -47 C34 -49 41 -42 38 -35 C42 -29 37 -20 30 -21 C24 -15 13 -16 8 -22 Z' }, g);
    return { gruppe: g, zeichen: el('path', {}, g), gleite: sanft() };
  }

  /* ort: draussen (Vorgabe), raum, zimmer, wand (nur Zimmerwand, für nahe Ausschnitte)
     oder strasse; zeit: tag, abend, nacht. ohneHund: Die Szene stellt ihre Tiere selbst auf
     (geraet). lage(wahl) ändert Ort, x, mass oder boden je nach Angaben im Markup. */
  function seite(name, s) {
    F.szene(name, { rahmen: s.rahmen, phasen: s.phasen, stand: s.stand, zustaende: s.bild.namen, baue: function (svg, wahl) { return baueSeite(svg, wahl, s); } });
  }
  function baueSeite(svg, wahl, s) {
    if (s.lage) s = Object.assign({}, s, s.lage(wahl));
    const m = s.mass || MASS;
    const x0 = s.x === undefined ? 270 : s.x, boden = s.boden || BODEN;
    const ort = wahl.ort || s.ort || 'draussen', uhr = wahl.zeit || s.zeit;
    const kulisse = KULISSEN[ort](svg, uhr);
    const ebene = el('g', { transform: 'translate(' + x0 + ' ' + boden + ') scale(' + m + ')' }, svg);
    if (uhr === 'nacht' && ort !== 'zimmer' && ort !== 'wand') ebene.setAttribute('class', 'bei-nacht');
    const geraet = s.geraet ? s.geraet(ebene, wahl) : null;
    const b = brett(svg, ebene, function (x, y) { return [x0 + x * m, boden + y * m]; }, s.ohneHund ? function () { return {}; } : F.baueHund);
    b.geraet = geraet;
    /* Beginnt der Weg von vorn, läuft der Hintergrund ohne Sprung weiter */
    let versatz = 0, stand = 0;
    b.weiter = function (einheiten) {
      if (!kulisse) return;
      if (b.nr > 1 && Math.abs(einheiten - stand) > 40) versatz += stand - einheiten;
      stand = einheiten;
      kulisse.schiebe((einheiten + versatz) * m);
    };
    const mitspieler = Object.values(geraet || {}).filter(function (x) { return x && x.aus; });
    return function (zeit, stand, dt) {
      b.anfang(zeit, dt);
      mitspieler.forEach(function (x) { x.aus(); });
      s.bild(b, zeit, stand, wahl);
      b.ende();
    };
  }

  function oben(name, s) {
    F.szene(name, { rahmen: s.rahmen, phasen: s.phasen, stand: s.stand, baue: function (svg, wahl) { return baueOben(svg, wahl, s); } });
  }
  function baueOben(svg, wahl, s) {
    const m = s.mass || 1.9;
    const x0 = s.x === undefined ? 320 : s.x;
    const y0 = s.y === undefined ? 200 : s.y;
    const boden = (wahl.boden || s.boden) === 'raum' ? F.bodenOben(svg) : F.wieseOben(svg);
    const ebene = el('g', { transform: 'translate(' + x0 + ' ' + y0 + ') scale(' + m + ')' }, svg);
    const geraet = s.geraet ? s.geraet(ebene, wahl) : null;
    /* Der Mensch steckt um den Hund herum: Beine darunter, Rumpf und Arme darüber */
    let mensch = null;
    const b = brett(svg, ebene, function (x, y) { return [x0 + x * m, y0 + y * m]; }, function (e) {
      const unten = el('g', {}, e);
      const hund = F.baueHundOben(e);
      const drueber = el('g', {}, e);
      mensch = F.baueMenschOben(drueber);
      unten.appendChild(mensch.unten);
      return { gruppe: hund.gruppe, stelle: hund.stelle };
    });
    b.geraet = geraet;
    b.weiter = function (einheiten) { boden.schiebe(einheiten * m); };
    /* Von oben hat eine Haltung andere Teile, deshalb eigenes Hinübergleiten */
    b.hund = (function (stelle) {
      return function (p, blick, traege) {
        if (traege && b.haltung) {
          const u = 1 - Math.pow(traege, b.dt), n = {};
          Object.keys(p).forEach(function (k) { n[k] = Array.isArray(p[k]) ? p[k].map(function (v, i) { return mische(b.haltung[k][i], v, u); }) : mische(b.haltung[k] || 0, p[k], u); });
          b.haltung = n;
        } else b.haltung = p;
        b.lage = stelle(b.haltung, b.zeit, blick);
        return b.lage;
      };
    })(brettStelle(b));
    let da = 0;
    b.mensch = function (p, sicht) {
      da = 1;
      mensch.stelle(p);
      mensch.unten.style.opacity = mensch.oben.style.opacity = sicht === undefined ? 1 : rund(sicht);
    };
    return function (zeit, stand, dt) {
      b.anfang(zeit, dt);
      da = 0;
      s.bild(b, zeit, stand, wahl);
      if (!da) mensch.unten.style.opacity = mensch.oben.style.opacity = 0;
      b.ende();
    };
  }
  /* Szene mit mehreren Zuständen: bilder = { name: function (g, t, b, wahl) }, g ist, was
     geraet aufgebaut hat, t die Zeit im Zustand. Ohne passenden Zustand gilt der erste. */
  function zustaende(bilder) {
    const namen = Object.keys(bilder);
    const bild = function (b, zeit, stand, wahl) {
      bilder[bilder[stand.zustand] ? stand.zustand : namen[0]](b.geraet, stand.seit, b, wahl);
    };
    bild.namen = namen;   // damit pruefen.mjs einen vertippten data-zustand findet
    return bild;
  }
  function brettStelle(b) { const h = b.hund; return function (p, zeit, blick) { h(p, blick); return b.lage; }; }

  /* Zwei Ansichten in einer Szene, etwa erst von der Seite, dann von oben:
     teile = [{ wann(t, stand), ab, oben, …Szene }, …]. wann sagt, wann ein Teil zu sehen ist,
     ab zieht seinen Beginn von der Zeit ab, oben: true heißt Blick von oben */
  function wechsel(name, s) {
    F.szene(name, {
      rahmen: s.rahmen, phasen: s.phasen, stand: s.stand,
      baue: function (svg, wahl) {
        const teile = s.teile.map(function (t) {
          const g = el('g', { class: 'ansicht' }, svg);
          /* Jeder Teil rechnet in seinem eigenen Rahmen und wird auf den gemeinsamen eingepasst */
          const zeichne = (t.oben ? baueOben : baueSeite)(g, wahl, t);
          if (t.lage) g.setAttribute('transform', t.lage);
          return { g: g, zeichne: zeichne, wann: t.wann, ab: t.ab || 0 };
        });
        const runde = s.phasen ? s.phasen[s.phasen.length - 1] : 0;
        return function (zeit, stand, dt) {
          const t = runde ? rest(zeit, runde) : zeit;
          teile.forEach(function (x) {
            const an = x.wann(t, stand);
            x.g.style.display = an ? '' : 'none';
            if (an) x.zeichne(t - x.ab, stand, x.war ? dt : 1);
            x.war = an;
          });
        };
      }
    });
  }

  /* ── Weitere Figuren ──────────────────────────────────────────────────── */
  /* Hund oder Mensch an der Stelle x der Ebene; links: blickt nach links (oder eine Zahl aus
     wende), da: Deckkraft, y: höher oder tiefer. Zurück kommen die wichtigen Punkte in
     Koordinaten der Ebene. */
  function anDerStelle(g) {
    const gleite = sanft();
    let r = 1, x = 0, y = 0, anteil = 1;
    return {
      /* Gibt die Haltung zurück, die gerade zu zeichnen ist */
      setze: function (neuX, p, links, da, neuY) {
        const deckt = da === undefined ? 1 : da;
        const s = gleite({ x: neuX, y: neuY || 0, r: typeof links === 'number' ? links : links ? -1 : 1, da: deckt, p: p });
        x = s.x; y = s.y; r = s.r; anteil = deckt ? s.da / deckt : 1;
        if (Math.abs(r) < 0.3) r = r < 0 ? -0.3 : 0.3;   // nie hauchdünn
        g.setAttribute('transform', 'translate(' + rund(x) + ' ' + rund(y) + ')' + (r === 1 ? '' : ' scale(' + rund(r) + ' 1)'));
        g.style.opacity = rund(s.da);
        return s.p;
      },
      /* Der Punkt trägt mit, wie weit die Figur gerade ausgeblendet ist: Die Leine blendet dann mit */
      ort: function (q) { const o = [x + r * q[0], y + q[1]]; o.anteil = anteil; return o; }
    };
  }
  /* Umdrehen: 1 = nach rechts, −1 = nach links, u = 0..1 dazwischen */
  function wende(u) { return cos(Math.PI * weich(u)); }
  /* Was in einem Bild nicht mitspielt, blendet baueSeite vorher über .aus() aus */
  function mitAus(f, g) { f.aus = function () { g.style.opacity = 0; }; return f; }
  function tier(eltern, klasse) {
    const g = el('g', {}, eltern);
    const hund = F.baueHund(g, klasse);
    const stelle = anDerStelle(g);
    return mitAus(function (x, p, t, links, da, y, blick) {
      const lage = hund.stelle(stelle.setze(x, p, links, da, y), t, blick || {});
      return {
        nase: stelle.ort(lage.nase), hals: stelle.ort(lage.hals), halsband: stelle.ort(lage.punkt(47, -14)),
        punkt: function (u, v) { return stelle.ort(lage.punkt(u, v)); }
      };
    }, g);
  }
  function person(eltern, klasse) {
    const g = el('g', {}, eltern);
    const mensch = F.baueMensch(g, klasse);
    const stelle = anDerStelle(g);
    return mitAus(function (x, haltung, links, da, y) {
      const p = stelle.setze(x, haltung, links, da, y);
      mensch.stelle(p);
      return { hand: stelle.ort(p.hand), handH: stelle.ort(p.handH), kopf: stelle.ort([p.huefte[0] + 4 + 80 * sin((p.vor || 0) * GRAD), p.huefte[1] - 80 * cos((p.vor || 0) * GRAD)]) };
    }, g);
  }
  /* Leine von der Hand zum Halsband; straff 0..1 nimmt den Durchhang heraus */
  function leine(eltern, klasse) {
    const l = el('path', { class: klasse ? 'leine ' + klasse : 'leine', 'stroke-width': 1.5 }, eltern);
    return mitAus(function (hand, halsband, straff, da) {
      const durch = (9 + 0.2 * Math.hypot(halsband[0] - hand[0], halsband[1] - hand[1])) * (1 - (straff || 0));
      const anteil = Math.min.apply(null, [hand, halsband].map(function (o) { return o.anteil === undefined ? 1 : o.anteil; }));
      l.style.opacity = rund((da === undefined ? 1 : da) * anteil);
      l.setAttribute('d', 'M' + rund(hand[0]) + ' ' + rund(hand[1]) + 'Q' + rund(mische(hand[0], halsband[0], 0.55)) + ' ' + rund(mische(hand[1], halsband[1], 0.6) + durch) + ' ' + rund(halsband[0]) + ' ' + rund(halsband[1]));
    }, l);
  }
  /* Spielball, r = 8 */
  function ball(eltern) {
    const g = el('g', {}, eltern);
    el('circle', { class: 'ba', r: 8 }, g);
    el('path', { class: 'ba-naht', d: 'M-5.6 -5.6 C-1.8 -1.8 -1.8 1.8 -5.6 5.6 M5.6 -5.6 C1.8 -1.8 1.8 1.8 5.6 5.6' }, g);
    const gleite = sanft();
    return mitAus(function (x, y, dreh, da) {
      const s = gleite({ x: x, y: y, r: 1, da: da === undefined ? 1 : da, p: {} });
      g.style.opacity = rund(s.da);
      g.setAttribute('transform', 'translate(' + rund(s.x) + ' ' + rund(s.y - 8) + ') rotate(' + rund(dreh || 0) + ')');
    }, g);
  }
  /* Grundhaltungen des Menschen, a ändert einzelne Teile */
  const MENSCH = {
    steht: function (a) { return Object.assign({ huefte: [0, -88], vor: 0, vorn: [10, 0], hinten: [-9, 0], hand: [18, -93], handH: [2, -93], kopf: 0 }, a); },
    geht: function (weg, a) { return Object.assign(F.mitFuessen(weg / F.WEITE_MENSCH, true), a); },
    sitzt: function (a) { return Object.assign({ huefte: [0, -47], vor: -5, vorn: [45, 0], hinten: [37, 0], hand: [36, -60], handH: [26, -58], kopf: 4 }, a); },
    hockt: function (a) { return Object.assign({ huefte: [-6, -33], vor: 17, vorn: [17, 0], hinten: [-15, 0], hand: [42, -44], handH: [22, -34], kopf: 3 }, a); },
    amBoden: function (a) { return Object.assign({ huefte: [0, -11], vor: -7, vorn: [56, 0], hinten: [44, 0], hand: [30, -36], handH: [18, -14], kopf: 6 }, a); }
  };
  /* Übergang zwischen zwei Haltungen des Menschen */
  function menschZwischen(a, b, u) {
    const n = {}, k = weich(u);
    Object.keys(b).forEach(function (s) { n[s] = Array.isArray(b[s]) ? b[s].map(function (v, i) { return mische((a[s] || b[s])[i], v, k); }) : mische(a[s] || 0, b[s], k); });
    return n;
  }

  /* ── Stimmungen und Haltungen des Hunds ───────────────────────────────── */
  /* Angst, w = 0 (entspannt) bis 1: geduckt, Ohren angelegt, Rute eingeklemmt, Augen weit */
  function angst(w, t, zittert) {
    const z = (zittert === undefined ? w : zittert) * 0.55 * sin(t * 47);
    return pose({
      huefte: [mische(-25, -22, w) + z, mische(-45, -35.5, w)], schulter: [mische(25, 23, w) + z, mische(-44, -36.5, w)],
      durchhang: -8 * w, hals: mische(-44, -11, w) + (1 - w) * 1.5 * sin(t * 1.4), kopf: mische(4, 7, w) + z,
      ohr: 58 * w, schwanz: mische(-150 + 12 * sin(t * 5), -308, w), starr: w,
      vn: [mische(20.5, 24.5, w), 0, 0], vf: [mische(23.5, 28, w), 0, 0], hn: [mische(-29.5, -24, w), 0, 0], hf: [mische(-26.5, -20.5, w), 0, 0]
    });
  }
  /* Angespannt nach vorn, w = 0..1: fixiert, Gewicht vorn, Rute hoch und steif */
  function gespannt(w, t) {
    return pose({
      huefte: [-25 + 1.5 * w + 0.3 * w * sin(t * 41), -45], schulter: [25 + 3.5 * w + 0.3 * w * sin(t * 41), -44 - 0.8 * w], hals: mische(-50 + 1.2 * sin(t * 1.4), -34, w), kopf: mische(2, 6, w),
      ohr: -16 * w, schwanz: mische(wedelt(t), -106 + 2.4 * sin(t * 19), w), schwerpunkt: 5 * w
    });
  }
  /* Kann nicht stillstehen: trippelt, w = 0..1 */
  function hibbelig(w, t) {
    const p = pose({ hals: -52 - 14 * w + 5 * w * sin(t * 2.3), kopf: -10 * w, ohr: -14, schwanz: -122 + (6 + 20 * w) * sin(t * (4 + 9 * w)) });
    PFOTEN.forEach(function (n, i) {
      const u = rest(t * 2.6 + [0, 0.5, 0.5, 0][i], 1);
      const h = u < 0.5 ? sin(Math.PI * u * 2) * w : 0;
      p[n] = [NEUTRAL[n] + 4 * w * sin(t * 3 + i), -8 * h, 26 * h, 1 - h];
    });
    p.huefte = [-25, -45 + 1.3 * w * sin(t * 16)];
    p.schulter = [25, -44 + 1.3 * w * sin(t * 16 + 1)];
    return p;
  }
  /* Sitz, w = 0 ruhig bis 1 angespannt nach vorn */
  function sitzt(w, t, a) {
    const z = w * 0.32 * sin(t * 41);
    return pose(Object.assign({
      huefte: [-14.5 + 3 * w + z, -17 - 1.4 * w], schulter: [14.5 + 6 * w + z, -47 + 1.4 * w + 0.5 * sin(t * (1.5 + 9 * w))],
      hals: mische(-58 + 1.4 * sin(t * 1.1), -40, w), kopf: mische(4, 9, w), ohr: mische(2, -16, w), schwanz: mische(-190 + 5 * sin(t * 2), -200 + 3 * sin(t * 19), w)
    }, a), SITZ);
  }
  /* Platz, wach = 0 döst mit geschlossenen Augen bis 1 Kopf oben */
  function liegt(wach, t, a) {
    return pose(Object.assign({
      schulter: [24, -20 - 0.4 * sin(t * 1.5)], hals: mische(24, -52, wach), kopf: mische(-2, 2, wach), ohr: mische(-4, -10, wach), starr: wach < 0.25 ? -1 : 0, schwanz: -184 + 4 * wach * sin(t * 3)
    }, a), PLATZ);
  }
  /* Schnüffelt am Boden */
  function schnueffelt(t, a) {
    return pose(Object.assign({ huefte: [-25, -45], schulter: [24, -38], hals: 58 + 2.5 * sin(t * 5), kopf: 36 + 5 * sin(t * 5 + 1), ohr: -8, schwanz: wedelt(t, 9) }, a));
  }
  /* Springt an jemandem oder an etwas hoch, u = 0..1 */
  const HOCH = pose({ huefte: [-6, -52], schulter: [16, -97], hals: -62, kopf: -20, ohr: 18, schwanz: -150, hn: [-14, -5, 14], hf: [-9, -7, 14], vn: [44, -104, 24], vf: [48, -112, 24] });
  function springtHoch(p, u) { return u > 0 ? zwischen(p, HOCH, u) : p; }
  /* Bellen in Stößen, stark = 0..1: ändert p und liefert, wie weit das Maul gerade offen ist */
  function bellt(p, t, stark) {
    const u = rest(t, 1.5);
    const k = stark * Math.max(fensterlein(u, 0.05, 0.3), fensterlein(u, 0.45, 0.72));
    p.maul = k; p.hals -= 5 * k; p.kopf -= 9 * k; p.schulter[1] -= 1.6 * k;
    return k;
  }
  function fensterlein(u, a, b) { return u < a || u > b ? 0 : sin(Math.PI * (u - a) / (b - a)); }
  function hechelt(p, t, w) { p.zunge = w * (0.72 + 0.28 * sin(t * 16)); return p; }

  /* ── Bewegung ─────────────────────────────────────────────────────────── */
  const wedelt = function (t, stark) { return -122 + (stark || 5) * sin(t * (stark > 8 ? 8 : 2.4)); };
  const steht = function (t, aenderung) { return pose(Object.assign({ hals: -50 + 1.2 * sin(t * 1.4), schwanz: wedelt(t) }, aenderung)); };

  /* Einzelne Schritte auf der Stelle oder von der Stelle: liste = [[Beginn, Weite, Dauer], …],
     Weite negativ heißt rückwärts. Liefert die Haltung samt Versatz; diagonal versetzt. */
  function schritte(t, liste, hub, dauerhaft) {
    const wege = { hf: [], vf: [], hn: [], vn: [] };
    let weit = 0, koerper = 0;
    liste.forEach(function (s) {
      weit += s[1];
      const d = s[2];
      [['hn', 0], ['vf', 0.06], ['hf', 0.44], ['vn', 0.5]].forEach(function (b) {
        wege[b[0]].push([s[0] + b[1] * d, s[0] + (b[1] + 0.46) * d, NEUTRAL[b[0]] + weit, 0]);
      });
      koerper += s[1] * weich((t - s[0]) / d);
    });
    const p = pose({ huefte: [-25 + koerper, -45], schulter: [25 + koerper, -44], schwanz: wedelt(t) });
    PFOTEN.forEach(function (b) { p[b] = tritte([NEUTRAL[b], 0], wege[b], t, hub === undefined ? 7 : hub, dauerhaft ? 0 : 36); });
    p.weit = koerper;
    return p;
  }

  /* Vom Sitz (0) in den Stand (1). Die Vorderpfoten bleiben, wo sie sind; die
     Hinterpfoten setzen nacheinander zurück. */
  function aufstehen(u) {
    const p = zwischen(pose({}, SITZ), pose(), weich(u));
    const hoch = weich(u * 1.12);
    p.huefte = [mische(-14.5, -25, weich(u)), mische(-17, -45, hoch)];
    p.hf = tritte([6.5, 0], [[0.12, 0.46, -26.5, 0]], u, 5, 30);
    p.hn = tritte([2.5, 0], [[0.42, 0.78, -29.5, 0]], u, 5, 30);
    return p;
  }

  /* Mensch und Hund unterwegs. laeuft(t) = zurückgelegte Einheiten, trab 0..1 blendet
     zwischen Schritt und Trab, vor = Vorsprung des Hunds */
  const NEBEN = 1.5;
  function zuZweit(eltern) {
    const g = el('g', {}, eltern);
    const mensch = F.baueMensch(g);
    const leine = el('path', { class: 'leine', 'stroke-width': 1.5 }, eltern);
    return function (x, p, halsband) {
      g.setAttribute('transform', 'translate(' + rund(x) + ' 0)');
      mensch.stelle(p);
      const h = [x + p.hand[0], p.hand[1]];
      const locker = 10 + 0.22 * Math.abs(halsband[0] - h[0]);
      leine.setAttribute('d', 'M' + rund(h[0]) + ' ' + rund(h[1]) + 'Q' + rund(mische(h[0], halsband[0], 0.55)) + ' ' + rund(mische(h[1], halsband[1], 0.75) + locker) + ' ' + rund(halsband[0]) + ' ' + rund(halsband[1]));
    };
  }
  function unterwegs(b, weg, trab, vor, blick) {
    const a = gehe('schritt', weg / GANGART.schritt.weite, 7);
    const p = trab > 0 ? zwischen(a, gehe('trab', weg / GANGART.trab.weite, 11), trab) : a;
    p.hals = mische(-46, -40, trab) + 2 * sin(weg / 11); p.kopf = mische(5, 9, trab);
    if (vor) verschoben(p, vor);
    const lage = b.hund(p, blick);
    const m = F.mitFuessen(weg / F.WEITE_MENSCH, true, [22 - 5 * sin(weg / F.WEITE_MENSCH * 2 * Math.PI), -90]);
    m.vor = 5 * trab;
    const n = lage.punkt(47, -14);
    b.geraet(-42 - 10 * trab, m, n);
    b.weiter(weg);
  }
  function verschoben(p, x) { ['huefte', 'schulter'].concat(PFOTEN).forEach(function (k) { p[k][0] += x; }); }

  /* ── Zeichen ──────────────────────────────────────────────────────────── */
  /* Sichtbarer Ausschnitt in Bühnenpunkten, s = Bühnenpunkte je Bildschirmpunkt. Gemessen wird
     nur jede halbe Sekunde: Messen zwingt den Browser, die ganze Seite neu zu berechnen. */
  function blickfeld(svg) {
    let feld = null, gemessen = 0;
    return function () {
      const jetzt = performance.now();
      if (feld && jetzt - gemessen < 500) return feld;
      const m = svg.getScreenCTM();
      if (!m || !m.a) return null;
      const r = svg.getBoundingClientRect();
      gemessen = jetzt;
      feld = { s: grenze(1 / m.a, 0.3, 2.2), links: (r.left - m.e) / m.a, rechts: (r.right - m.e) / m.a, oben: (r.top - m.f) / m.d, unten: (r.bottom - m.f) / m.d };
      return feld;
    };
  }
  /* Beschriftung in fester Bildschirmgröße mit Strich zur gemeinten Stelle, alles in
     Bühnenpunkten. Sie bleibt im sichtbaren Ausschnitt und über der Bedienleiste. */
  function schild(svg, sicht) {
    const g = el('g', { class: 'sc' }, svg);
    const strich = el('path', { class: 'sc-strich' }, g);
    const punkt = el('circle', { class: 'sc-punkt' }, g);
    const k = el('g', {}, g);
    const flaeche = el('rect', { height: 32, y: -16, rx: 16 }, k);
    const text = el('text', { y: 6, 'text-anchor': 'middle' }, k);
    let war = null, breite = 100, fertig = false;
    return function (x, y, zx, zy, wort, an) {
      g.style.opacity = an ? 1 : 0;
      if (!wort) return;
      const feld = sicht(), s = feld ? feld.s : 1;
      if (wort !== war || !fertig) {
        text.textContent = war = wort;
        breite = text.getComputedTextLength() + 28;
        flaeche.setAttribute('width', rund(breite)); flaeche.setAttribute('x', rund(-breite / 2));
        fertig = document.fonts.status === 'loaded' && breite > 29;
      }
      if (feld) {
        x = grenze(x, feld.links + (breite / 2 + 10) * s, feld.rechts - (breite / 2 + 10) * s);
        y = grenze(y, feld.oben + 26 * s, feld.unten - 58 * s);
      }
      k.setAttribute('transform', 'translate(' + rund(x) + ' ' + rund(y) + ') scale(' + rund(s) + ')');
      strich.setAttribute('d', 'M' + rund(x) + ' ' + rund(y) + ' L' + rund(zx) + ' ' + rund(zy));
      strich.setAttribute('stroke-width', rund(2.2 * s));
      punkt.setAttribute('cx', rund(zx)); punkt.setAttribute('cy', rund(zy)); punkt.setAttribute('r', rund(4.5 * s));
    };
  }
  /* Laute vor dem Maul: bellt = drei Striche, fiept = drei Schlangenlinien */
  const LAUTE = {
    bellt: 'M9 -9 L17 -15 M12 0 H22 M9 9 L17 15',
    fiept: 'M8 6 q3.4 -4.6 0 -9.2 q-3.4 -4.6 0 -9.2 M15 4 q3.4 -4.6 0 -9.2 q-3.4 -4.6 0 -9.2 M22 2 q3.4 -4.6 0 -9.2 q-3.4 -4.6 0 -9.2',
    knurrt: 'M8 -2 l4 -5 l4 7 l4 -7 l4 7 l4 -5'
  };
  /* Womit sich eine Gedankenblase füllt, gezeichnet um die Mitte */
  const GEDANKEN = {
    knochen: 'M-5.5 0 H5.5 M-6.5 -2.4 a2.4 2.4 0 1 0 0 4.8 M6.5 -2.4 a2.4 2.4 0 1 1 0 4.8',
    ball: 'M-8 0 a8 8 0 1 0 16 0 a8 8 0 1 0 -16 0 M-5 -6 C-1 -2 -1 2 -5 6 M5 -6 C1 -2 1 2 5 6',
    leine: 'M-5 -9 a4 4 0 1 1 2 7 C-4 6 6 2 5 10',
    frage: 'M-4.6 -4.4 a4.8 4.8 0 1 1 6.6 4.6 C0.4 1.4 0 2.4 0 4.4 M0 9 v0.2',
    knall: 'M0 -10 L2.4 -3.4 L9 -5.6 L4.6 0 L9.6 4.6 L2.8 3.6 L0 10 L-2.8 3.6 L-9.6 4.6 L-4.6 0 L-9 -5.6 L-2.4 -3.4 Z',
    pfote: 'M-5 4 C-5 0 -2 -1 0 -1 C2 -1 5 0 5 4 C5 7 2 6.4 0 6.4 C-2 6.4 -5 7 -5 4 Z M-6.4 -3 v-0.2 M-2.3 -6.4 v-0.2 M2.3 -6.4 v-0.2 M6.4 -3 v-0.2'
  };
  /* Auge statt Haken oder Kreuz: hinschauen, nicht werten */
  function auge(b, x, y) {
    b.form('auge', 'M' + (x - 15) + ' ' + y + ' c7 -10 23 -10 30 0 c-7 10 -23 10 -30 0 Z');
    b.form('auge-innen', 'M' + (x - 4) + ' ' + y + ' a4 4 0 1 1 8 0 a4 4 0 1 1 -8 0 Z');
  }

  /* ── Bühne für Mensch und Hund ────────────────────────────────────────── */
  /* Mensch und Hund mit Platz daneben: x von −180 bis 180, Maß 1,5 */
  const WEIT = { rahmen: '50 26 540 322', x: 320, mass: 1.5, ohneHund: true, stand: 5 };
  /* Wer mitspielen kann, von hinten nach vorn */
  function besetzung(e) {
    return { anderer: tier(e, 'hell'), zweite: person(e, 'zwei'), mensch: person(e), leine: leine(e), hund: tier(e), ball: ball(e) };
  }
  /* Mensch bei x, Hund davor bei hx, dazwischen die Leine */
  function anDerLeine(g, x, m, hx, p, t, straff, dreh) {
    const h = g.hund(hx, p, t, dreh);
    const k = g.mensch(x, m, dreh);
    g.leine(k.hand, h.halsband, straff || 0);
    return h;
  }
  /* Etwas in der Hand oder am Boden, Nullpunkt = wo es gehalten wird */
  const DINGE = {
    'mo-leine': 'M0 2 c-12 14 -12 42 0 50 c11 -8 11 -36 0 -50',
    'mo-tasche': 'M-9 6 q9 -9 18 0 l0 8 h5 v26 h-28 v-26 h5 Z'
  };
  function ding(eltern, klasse) {
    const p = el('path', { class: klasse, d: DINGE[klasse] }, eltern);
    return mitAus(function (ort, da) { p.style.opacity = rund(da); p.setAttribute('transform', 'translate(' + rund(ort[0]) + ' ' + rund(ort[1]) + ')'); }, p);
  }
  /* Sprechblase neben dem Kopf von k, links: auf der linken Seite. laut: aufgeregter
     Wortschwall, sonst ein ruhiger Satz */
  function rede(b, k, t, laut, links) {
    const r = links ? -1 : 1, x = k.kopf[0] + 17 * r, y = k.kopf[1] + 12, zeile = links ? x - 43 : x + 15;
    b.form('blase', 'M' + rund(x) + ' ' + rund(y + 9) + ' l' + 9 * r + ' -8 v-14 q0 -7 ' + 7 * r + ' -7 h' + 34 * r + ' q' + 7 * r + ' 0 ' + 7 * r + ' 7 v18 q0 7 ' + -7 * r + ' 7 h' + -38 * r + ' Z', 1);
    b.form(laut ? 'blase-zeilen' : 'blase-zeilen ruhig', laut ? [0, 1, 2].map(function (i) { return 'M' + rund(zeile) + ' ' + rund(y - 13 + i * 6) + 'h' + rund(12 + 14 * Math.abs(sin(t * 5 + i * 2))); }).join('') : 'M' + rund(zeile + 2) + ' ' + rund(y - 7) + 'h22', 1);
  }

  /* ── Galopp und Sprung ────────────────────────────────────────────────── */
  /* Ein Galoppsprung, t = 0..1; aneinandergereiht läuft der Hund im Galopp */
  const SPRUNG = [
    [0.00, pose({ hals: -30, kopf: 14 })],
    [0.16, pose({ huefte: [-22, -37], schulter: [25, -46], hals: -44, hn: [-20, 0, 0], hf: [-17, 0, 0], vn: [25, -1, 10], vf: [28, -1, 10] })],
    [0.32, pose({ huefte: [-23, -50], schulter: [24, -66], hals: -40, kopf: -4, hn: [-39, -1, 30], hf: [-36, 0, 30], vn: [40, -36, 60, 0], vf: [44, -40, 60, 0], schwanz: -160, ohr: 24 })],
    [0.52, pose({ huefte: [-25, -68], schulter: [25, -68], hals: -26, kopf: 6, hn: [-51, -34, 70, 0], hf: [-48, -37, 70, 0], vn: [49, -34, 12, 0], vf: [53, -38, 12, 0], schwanz: -170, ohr: 34 })],
    [0.70, pose({ huefte: [-23, -62], schulter: [24, -49], hals: -20, kopf: 20, hn: [-30, -34, 70, 0], hf: [-26, -37, 70, 0], vn: [31, 0, -6], vf: [36, -8, -6, 0], schwanz: -110, ohr: -16 })],
    [0.86, pose({ huefte: [-24, -45], schulter: [25, -40], hals: -36, kopf: 18, hn: [-14, 0, 0], hf: [-10, 0, 0], vn: [17, 0, 0], vf: [21, 0, 0], ohr: -8 })],
    [1.00, pose({ hals: -30, kopf: 14 })]
  ];
  function springen(t) {
    for (let i = 1; i < SPRUNG.length; i++) {
      if (t > SPRUNG[i][0]) continue;
      const u = (t - SPRUNG[i - 1][0]) / (SPRUNG[i][0] - SPRUNG[i - 1][0]);
      return zwischen(SPRUNG[i - 1][1], SPRUNG[i][1], 0.6 * weich(u) + 0.4 * u);
    }
    return SPRUNG[0][1];
  }

  /* ── Grundszenen ──────────────────────────────────────────────────────── */
  seite('spaziergang', {
    rahmen: '120 10 410 336', x: 330, mass: NEBEN, geraet: zuZweit,
    bild: function (b, t, stand) { unterwegs(b, t * 30, 0, 0, stand.blick); }
  });
  seite('wedelt', {
    rahmen: '134 44 372 302', x: 292,
    bild: function (b, t) {
      const f = weich(sin(t * 0.8) + 0.6);
      b.hund(pose({ hals: -52 + 5 * sin(t * 0.7), kopf: 1 + 3 * sin(t * 0.9 + 1), schwanz: -118 + 17 * sin(t * 9) * f, zunge: 0.35 * f, huefte: [-25 + 0.7 * sin(t * 9) * f, -45] }), {});
    }
  });
  seite('wartet', {
    rahmen: '110 42 456 304', x: 252,
    bild: function (b, t) {
      const u = rest(t, 8);
      const s = spur([[1, 0], [2.4, 1], [5.4, 1], [6.8, 0]], u);
      const p = pose({ hals: mische(-62, 16, s) + 1.2 * sin(t * 1.4), kopf: mische(-4, 46, s), schwanz: -190 + 3 * sin(t * 2), ohr: 8 * (1 - s), schulter: [14.5 + 2 * s, -47 + 4 * s] }, SITZ);
      b.hund(p, {});
      b.hand('offen', 84, -70, 1);
    }
  });
  /* Sitzt, wedelt und schaut hoch, ohne dass etwas auf ihn wartet */
  seite('schautHoch', {
    rahmen: '110 42 456 304', x: 262,
    bild: function (b, t) {
      const hoch = F.fenster(rest(t, 7), 1.2, 5.6, 0.6);
      b.hund(sitzt(0, t, { hals: mische(-60, -76, hoch), kopf: mische(2, -20, hoch), schwanz: -190 + 9 * hoch * sin(t * 8) }), {});
    }
  });
  /* Pause: liegt auf seinem Kissen und schläft */
  seite('ruht', {
    rahmen: '120 96 420 250', ort: 'raum', x: 292,
    geraet: function (e) {
      el('path', { class: 'ki-rand', d: 'M-62 6 C-70 -8 -56 -17 -40 -14 H66 C84 -17 96 -7 88 6 C84 12 -58 12 -62 6 Z' }, e);
      el('ellipse', { class: 'ki-innen', cx: 13, cy: -7, rx: 62, ry: 8 }, e);
    },
    bild: function (b, t) {
      const atem = sin(t * 1.5);
      const p = pose({ huefte: [-22, -19 - 0.3 * atem], schulter: [24, -21 - 0.7 * atem], hals: 26, kopf: -3, ohr: -4, starr: -1, schwanz: -196 }, PLATZ);
      ['vn', 'vf', 'hn', 'hf'].forEach(function (n) { p[n][1] = -5; });
      const lage = b.hund(p, {});
      [0, 1, 2].forEach(function (i) {
        const u = rest(t * 0.28 + i / 3, 1), g = 2.6 + 3.4 * u;
        const x = lage.nase[0] - 8 + 24 * u + 2 * sin(u * 8), y = lage.nase[1] - 22 - 30 * u;
        b.form('zz', 'M' + rund(x) + ' ' + rund(y) + 'h' + rund(g) + 'l' + rund(-g) + ' ' + rund(g) + 'h' + rund(g), sin(Math.PI * u));
      });
    }
  });
  /* Oben angekommen: Mensch, Hund und Fahne auf dem Gipfel */
  F.szene('gipfel', {
    rahmen: '150 30 360 330',
    baue: function (svg) {
      F.landschaft(svg).gruppe.setAttribute('transform', 'translate(0 104)');   // tiefer als sonst: Er steht oben
      el('path', { class: 'gi-fels', d: 'M-1400 1400 V420 C-300 400 60 372 180 330 C240 308 300 300 352 304 C420 308 470 336 560 372 C760 420 1400 430 2200 440 V1400 Z' }, svg);
      el('path', { class: 'gi-kante', d: 'M180 330 C240 308 300 300 352 304 C420 308 470 336 560 372' }, svg);
      const ebene = el('g', { transform: 'translate(300 305) scale(1.42)' }, svg);
      const g = el('g', { transform: 'translate(-46 2)' }, ebene);
      const mensch = F.baueMensch(g);
      const hund = F.baueHund(ebene);
      const fahne = el('path', { class: 'fahne' }, svg);
      el('path', { class: 'ro-stange', d: 'M452 330 V186' }, svg);
      return function (t, stand) {
        mensch.stelle({ huefte: [0, -88], vorn: [9, 0], hinten: [-9, 1], hand: [22 + sin(t * 1.2), -98], handH: [-14, -92], kopf: -6 });
        hund.stelle(pose({ hals: -58 + 2 * sin(t * 0.9), kopf: -4, schwanz: -118 + 15 * sin(t * 7) }), t, stand.blick);
        fahne.setAttribute('d', wimpel(452, 188, 48, 27, t));
      };
    }
  });
  /* Fahne im Wind an der Stange x, oben bei y */
  function wimpel(x, y, b, h, t) {
    const w = 0.07 * b * sin(t * 3), v = 0.07 * b * sin(t * 3 + 1.4);
    return 'M' + x + ' ' + y + ' C' + rund(x + 0.3 * b) + ' ' + rund(y - 8 + w) + ' ' + rund(x + 0.6 * b) + ' ' + rund(y + 8 + v) + ' ' + rund(x + b) + ' ' + rund(y - 1 + w) +
      ' V' + rund(y + h - 1 + w) + ' C' + rund(x + 0.6 * b) + ' ' + rund(y + h + 8 + v) + ' ' + rund(x + 0.3 * b) + ' ' + rund(y + h - 8 + w) + ' ' + x + ' ' + (y + h) + 'Z';
  }

  return {
    seite: seite, oben: oben, wechsel: wechsel, zustaende: zustaende,
    MOEBEL: MOEBEL, fenster: fenster, feuerwerk: feuerwerk,
    tier: tier, person: person, leine: leine, ball: ball, wende: wende, mitAus: mitAus, sanft: sanft, sanfteZahl: sanfteZahl, MENSCH: MENSCH, menschZwischen: menschZwischen,
    angst: angst, gespannt: gespannt, hibbelig: hibbelig, sitzt: sitzt, liegt: liegt, schnueffelt: schnueffelt, springtHoch: springtHoch, bellt: bellt, hechelt: hechelt,
    wedelt: wedelt, steht: steht, schritte: schritte, aufstehen: aufstehen, verschoben: verschoben,
    WEIT: WEIT, besetzung: besetzung, anDerLeine: anDerLeine, ding: ding, rede: rede, springen: springen,
    NEBEN: NEBEN, zuZweit: zuZweit, unterwegs: unterwegs, auge: auge, wimpel: wimpel
  };
})(window.Figuren);
