/* Figuren – gezeichneter Hund und Mensch für die Onlinekurse

   Hier liegt das Werkzeug: ein Hund mit Gelenken von der Seite und von oben,
   ein Mensch, Hände, Landschaft und Übungsraum, dazu die Bühne mit Pause,
   Zeitlupe und „Blick auf“. Was ein Kurs damit zeigt, steht nicht hier: Die
   Szenen sind Kursinhalt, liegen als szenen.js bei den Quellen des Kurses und
   kommen online verschlüsselt (Kurs.ladeFiguren in kurs.js lädt beides).

   Eine Szene sagt nur, wo Pfoten, Hüfte, Schulter und Kopf gerade sind. Knie,
   Sprunggelenk und Vorderfußwurzel rechnet der Hund selbst aus – deshalb
   bleiben aufgesetzte Pfoten am Boden stehen, während sich der Körper darüber
   bewegt.

   Im Markup einer Lektion:
     <figure data-figur="plattform" data-regler="tempo blick" data-text="…"></figure>
       data-figur    Name der Szene
       data-text     Beschreibung für alle, die das Bild nicht sehen
       data-regler   Bedienleiste: tempo (Zeitlupe), blick (Pfoten, Rücken, Gewicht),
                     wahl, schalter, stopp (hält einen Film an, siehe data-film)
       data-wahl     „entspannt:Entspannt|angst:Mit Angst“: Knöpfe für den Zustand;
                     ist keiner gedrückt, läuft die Szene von allein
       data-schalter „musik:Musik|vorhang:Vorhänge“: jeder für sich an und aus (stand.an)
       data-zustand  Startzustand einer Szene mit mehreren Zuständen
       data-rahmen   anderer Ausschnitt „x y Breite Höhe“ (sonst der der Szene)
       data-beginn   Startzeit in Sekunden, damit gleiche Szenen nicht im Takt laufen
       alles Weitere liest die Szene selbst
     <ol data-mitlauf><li><button>…     Schritte laufen mit den Phasen der Szene mit
     <ul data-pruefung><li><button data-zustand="…">…   Antippen zeigt den Zustand
     <div data-film> mit je einem Radioknopf zu den Phasen: Wer den Film anhält, hat gewählt
   Ohne Bedienleiste ist das ganze Bild ein Knopf, der die Bewegung anhält.
   Der Abspieler blättert erst weiter, wenn die Zeichnung jeden Punkt der Liste einmal
   gezeigt hat: zeigtNoch(schritt) fragt danach, figur:bereit meldet das Ende der Runde.

   Eine Szene ist { rahmen, baue(svg, wahl) } und bei Bedarf phasen (Beginn je
   Schritt, am Ende die Länge) und stand (Sekunden je Zustand). baue liefert
   zeichne(zeit, stand, dt); stand ist { zustand, seit, blick, an }.

   Maße: Der Hund rechnet in eigenen Einheiten, ungefähr Zentimeter bei 62 cm
   Schulterhöhe, Boden y = 0, oben negativ, Blick nach rechts. Winkel in Grad,
   0 zeigt nach rechts, −90 nach oben. Szenen zeichnen auf 640 × 400 und lassen
   Hintergrund weit über den Rand laufen: Gezeigt wird immer der ganze Rahmen
   und so viel darum herum, wie das Feld hergibt.

   Farben kommen aus lernseite.css, zugeordnet in figuren.css. */
window.Figuren = (function () {
  'use strict';

  /* ── Rechnen ──────────────────────────────────────────────────────────── */
  const GRAD = Math.PI / 180;
  const sin = Math.sin;
  const cos = Math.cos;
  function rund(x) { return Math.round(x * 100) / 100; }
  function mische(a, b, t) { return a + (b - a) * t; }
  function grenze(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function weich(t) { t = grenze(t, 0, 1); return t * t * (3 - 2 * t); }
  function rest(x, n) { return ((x % n) + n) % n; }
  /* Wert im Lauf der Zeit: [[Sekunde, Wert], …], dazwischen weich */
  function spur(liste, t) {
    if (t <= liste[0][0]) return liste[0][1];
    for (let i = 1; i < liste.length; i++) {
      if (t <= liste[i][0]) return mische(liste[i - 1][1], liste[i][1], weich((t - liste[i - 1][0]) / (liste[i][0] - liste[i - 1][0])));
    }
    return liste[liste.length - 1][1];
  }
  /* 0 → 1 → 0: da zwischen von und bis, mit weichem Rand */
  function fenster(t, von, bis, rand) {
    const r = rand || 0.5;
    return weich((t - von) / r) * weich((bis - t) / r);
  }

  function el(name, attribute, eltern) {
    const e = document.createElementNS('http://www.w3.org/2000/svg', name);
    Object.keys(attribute || {}).forEach(function (k) { e.setAttribute(k, attribute[k]); });
    if (eltern) eltern.appendChild(e);
    return e;
  }
  function setze(e, attribute) { Object.keys(attribute).forEach(function (k) { e.setAttribute(k, attribute[k]); }); }

  /* ── Formen ───────────────────────────────────────────────────────────── */
  /* Glied: zwei Kreise mit ihren äußeren Tangenten, also ein Bein, das sich verjüngt */
  function glied(ax, ay, ra, bx, by, rb) {
    const dx = bx - ax;
    const dy = by - ay;
    const d = Math.hypot(dx, dy);
    if (d <= Math.abs(ra - rb) + 0.01) {
      const r = Math.max(ra, rb);
      return 'M' + rund(ax - r) + ' ' + rund(ay) + 'a' + r + ' ' + r + ' 0 1 1 ' + 2 * r + ' 0a' + r + ' ' + r + ' 0 1 1 ' + -2 * r + ' 0Z';
    }
    const w = Math.atan2(dy, dx);
    const b = Math.acos((ra - rb) / d);
    const p = function (x, y, r, a) { return rund(x + r * cos(a)) + ' ' + rund(y + r * sin(a)); };
    return 'M' + p(ax, ay, ra, w + b) +
      'A' + ra + ' ' + ra + ' 0 ' + (b < Math.PI / 2 ? 1 : 0) + ' 1 ' + p(ax, ay, ra, w - b) +
      'L' + p(bx, by, rb, w - b) +
      'A' + rb + ' ' + rb + ' 0 ' + (b > Math.PI / 2 ? 1 : 0) + ' 1 ' + p(bx, by, rb, w + b) + 'Z';
  }
  /* Gelenk zwischen a und b bei festen Knochenlängen; seite −1 beugt nach vorn (rechts) */
  function gelenk(ax, ay, bx, by, l1, l2, seite) {
    const d = Math.hypot(bx - ax, by - ay);
    if (d >= l1 + l2) return [ax + (bx - ax) * l1 / (l1 + l2), ay + (by - ay) * l1 / (l1 + l2)];
    const w = Math.atan2(by - ay, bx - ax) + seite * Math.acos(grenze((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
    return [ax + l1 * cos(w), ay + l1 * sin(w)];
  }
  /* Geschlossene, runde Linie durch alle Punkte */
  function rundherum(punkte) {
    const n = punkte.length;
    const q = function (i) { return punkte[(i + n) % n]; };
    let d = 'M' + rund(punkte[0][0]) + ' ' + rund(punkte[0][1]);
    for (let i = 0; i < n; i++) {
      const a = q(i - 1), b = q(i), c = q(i + 1), e = q(i + 2);
      d += 'C' + rund(b[0] + (c[0] - a[0]) / 6) + ' ' + rund(b[1] + (c[1] - a[1]) / 6) + ' ' +
        rund(c[0] - (e[0] - b[0]) / 6) + ' ' + rund(c[1] - (e[1] - b[1]) / 6) + ' ' + rund(c[0]) + ' ' + rund(c[1]);
    }
    return d + 'Z';
  }

  /* ── Haltungen des Hunds von der Seite ────────────────────────────────── */
  /* Pfoten: v vorn, h hinten, n nah, f fern; je [x, y, Kippung, trägt 0..1].
     ohr positiv = angelegt, negativ = aufmerksam nach vorn; zunge und maul 0..1;
     starr 0..1 zeigt das Weiße im Auge, unter 0 sind die Augen zu */
  const PFOTEN = ['hf', 'vf', 'hn', 'vn'];
  const STAND = {
    huefte: [-25, -45], schulter: [25, -44], ellbogen: [-2, 11], durchhang: 0,
    hals: -50, kopf: 2, ohr: 0, schwanz: -122, zunge: 0, maul: 0, starr: 0, schwerpunkt: 0,
    vn: [20.5, 0, 0, 1], vf: [23.5, 0, 0, 1], hn: [-29.5, 0, 0, 1], hf: [-26.5, 0, 0, 1]
  };
  const SITZ = {
    huefte: [-14.5, -17], schulter: [14.5, -47], ellbogen: [2, 15], hals: -58, kopf: 4, schwanz: -190, ohr: 2,
    vn: [20.5, 0, 0, 1], vf: [24.5, 0, 0, 1], hn: [2.5, 0, 0, 1], hf: [6.5, 0, 0, 1]
  };
  const PLATZ = {
    huefte: [-22, -16], schulter: [24, -20], ellbogen: [7, 11], hals: -34, kopf: 8, schwanz: -182,
    vn: [54, 0, 0, 1], vf: [57, 0, 0, 1], hn: [-2, 0, 0, 1], hf: [2, 0, 0, 1]
  };
  function pose(aenderung, grundlage) {
    const n = {};
    [STAND, grundlage || {}, aenderung || {}].forEach(function (p) {
      Object.keys(p).forEach(function (k) { n[k] = Array.isArray(p[k]) ? p[k].slice() : p[k]; });
    });
    PFOTEN.forEach(function (b) { if (n[b].length < 4) n[b] = [n[b][0], n[b][1], n[b][2] || 0, 1]; });
    return n;
  }
  function zwischen(a, b, t) {
    const n = {};
    Object.keys(STAND).forEach(function (k) {
      n[k] = Array.isArray(a[k]) ? a[k].map(function (v, i) { return mische(v, b[k][i], t); }) : mische(a[k], b[k], t);
    });
    return n;
  }
  function verschiebe(p, x, y) {
    const n = pose(p);
    ['huefte', 'schulter'].concat(PFOTEN).forEach(function (k) { n[k][0] += x; n[k][1] += y || 0; });
    return n;
  }

  /* ── Hund von der Seite ───────────────────────────────────────────────── */
  /* klasse: anderes Fell, siehe figuren.css (hell, grau) */
  function baueHund(eltern, klasse) {
    const g = el('g', { class: klasse ? 'kh ' + klasse : 'kh' }, eltern);
    const boden = el('g', {}, g);
    const schatten = el('ellipse', { class: 'kh-schatten', cy: 1, ry: 5 }, boden);
    const last = {};
    PFOTEN.forEach(function (b) { last[b] = el('ellipse', { class: 'kh-last' }, boden); });
    const teile = {};
    function bein(name) {
      const fern = name.charAt(1) === 'f';
      const gr = el('g', { class: fern ? 'kh-fern' : 'kh-fell' }, g);
      teile[name] = {
        gruppe: gr, oben: el('path', {}, gr), mitte: el('path', {}, gr), unten: el('path', {}, gr),
        pfote: el('ellipse', { class: fern ? 'kh-weiss-fern' : 'kh-weiss', rx: 6.3, ry: 2.9 }, gr)
      };
    }
    bein('hf'); bein('vf');
    const schwanz = el('path', { class: 'kh-schwanz' }, g);
    const rumpf = el('path', { class: 'kh-fell' }, g);
    const brust = el('path', { class: 'kh-weiss' }, g);
    bein('vn'); bein('hn');
    const falte = el('path', { class: 'kh-falte' }, g);
    const kopfteil = el('g', {}, g);
    const hals = el('path', { class: 'kh-fell' }, kopfteil);
    const band = el('rect', { class: 'kh-band', x: -10, y: -3.1, width: 20, height: 6.2, rx: 3.1 }, kopfteil);
    const kopf = el('g', {}, kopfteil);
    /* Unterkiefer: liegt bei geschlossenem Maul verdeckt und dreht sich zum Bellen auf */
    const maul = el('g', { display: 'none' }, kopf);
    const rachen = el('path', { class: 'kh-rachen' }, maul);
    const kiefer = el('path', { class: 'kh-weiss', d: 'M7 5 L25.4 6.6 C28.6 7 28.4 10.8 24.8 11 L11 11 C6 10.6 5 6.4 7 5 Z' }, maul);
    el('path', { class: 'kh-fell', d: 'M-6 -4 C-6 -14 2 -20 10 -18 C16 -17 19 -12 20 -8 C26 -8 31 -5 31 0 C31 5 26 8 20 8 L8 8 C0 8 -6 4 -6 -4 Z' }, kopf);
    const zunge = el('path', { class: 'kh-zunge', d: 'M18.5 6 C18.4 12 20.4 16.5 24 16.5 C27.6 16.5 28.4 12 27.6 4 Z' }, kopf);
    el('path', { class: 'kh-weiss', d: 'M18 -8.6 C23 -8 31 -5 31 0 C31 5 26 8 20 8 L16 8 C14 4 14.5 -3 18 -8.6 Z' }, kopf);
    el('ellipse', { class: 'kh-dunkel', cx: 29.5, cy: -3.2, rx: 3.4, ry: 3 }, kopf);
    const augenweiss = el('ellipse', { class: 'kh-weiss', cx: 12.6, cy: -8.7, rx: 4.1, ry: 3.5 }, kopf);
    const auge = el('ellipse', { class: 'kh-dunkel', cx: 12, cy: -8.5, rx: 2.3, ry: 2.3 }, kopf);
    const ohr = el('path', { class: 'kh-dunkel kh-ohr', d: 'M1 -16.5 C-5 -16 -8 -4 -5.5 7 C-1.5 8.5 3 1 5.5 -11 C5 -14 3.5 -16.5 1 -16.5 Z' }, kopf);

    /* Muskeln, um die es gerade geht, leuchten auf */
    const schein = el('g', {}, g);
    const muskeln = { rumpf: el('path', { class: 'kh-muskel' }, schein), vorderhand: el('path', { class: 'kh-muskel' }, schein), hinterhand: el('path', { class: 'kh-muskel' }, schein) };
    const linie = el('path', { class: 'kh-linie' }, g);
    const ringe = {};
    PFOTEN.forEach(function (b) { ringe[b] = el('ellipse', { class: 'kh-ring ' + (b.charAt(0) === 'v' ? 'vorn' : 'hinten'), rx: 11, ry: 6.4 }, g); });
    let kopfHinten = false;

    /* Haltung auf die Zeichnung übertragen. blick: was hervorgehoben wird –
       pfoten, vorderpfoten, hinterpfoten, ruecken, gewicht (ja oder nein),
       rumpf, vorderhand, hinterhand (Stärke 0..1) */
    function stelle(p, zeit, blick) {
      const b0 = blick || {};
      const hx = p.huefte[0], hy = p.huefte[1];
      const w = Math.atan2(p.schulter[1] - hy, p.schulter[0] - hx);
      const f = Math.hypot(p.schulter[0] - hx, p.schulter[1] - hy) / 50;
      /* Punkt im Rumpf: x von der Hüfte (0) zur Schulter (50), y nach unten */
      const T = function (x, y) { x *= f; return [hx + x * cos(w) - y * sin(w), hy + x * sin(w) + y * cos(w)]; };
      const t = function (x, y) { const q = T(x, y); return rund(q[0]) + ' ' + rund(q[1]); };
      const s = p.durchhang;
      const atem = 0.35 * sin((zeit || 0) * 1.9);

      rumpf.setAttribute('d', 'M' + t(-1, -15.5) +
        'C' + t(12, -18.5 + s * 0.9) + ' ' + t(30, -19 + s * 1.2) + ' ' + t(44, -17.5 + s * 0.15) +
        'C' + t(56, -16.5) + ' ' + t(62, -8) + ' ' + t(61, 2) +
        'C' + t(60, 11) + ' ' + t(53, 16 + atem) + ' ' + t(43, 15 + atem) +
        'C' + t(33, 14.5 + s * 0.8 + atem) + ' ' + t(24, 9.5 + s) + ' ' + t(14, 9 + s * 0.5) +
        'C' + t(6, 9) + ' ' + t(-3, 12) + ' ' + t(-7, 4) +
        'C' + t(-11, -4) + ' ' + t(-9, -13) + ' ' + t(-1, -15.5) + 'Z');
      brust.setAttribute('d', 'M' + t(56, -13.5) + 'C' + t(62.2, -10) + ' ' + t(63, 0) + ' ' + t(57.5, 9) + 'C' + t(53.6, 4) + ' ' + t(52, -6) + ' ' + t(56, -13.5) + 'Z');
      linie.setAttribute('d', 'M' + t(-3, -20.5) + 'C' + t(12, -23.5 + s * 0.9) + ' ' + t(28, -24 + s * 1.2) + ' ' + t(41, -22.5 + s * 0.2));

      PFOTEN.forEach(function (name) {
        const b = p[name];
        const fern = name.charAt(1) === 'f';
        const y0 = b[1] - (fern ? 3.4 : 0);
        const k = b[2] * GRAD;
        const ex = b[0] - 1.4 * cos(k) + 3.4 * sin(k);
        const ey = y0 - 1.4 * sin(k) - 3.4 * cos(k);
        const teil = teile[name];
        if (name.charAt(0) === 'v') {
          /* Der Ellbogen geht beim Ausgreifen etwas mit */
          const schub = grenze((b[0] - (p.schulter[0] - 4.5)) * 0.24, -9, 9) * grenze(1 - Math.abs(p.ellbogen[0] + 2) / 4, 0, 1);
          const S = T(46, -2);
          const E = [S[0] + p.ellbogen[0] + schub, S[1] + p.ellbogen[1]];
          const C = gelenk(E[0], E[1], ex, ey, 18.2, 14, -1);
          teil.oben.setAttribute('d', glied(S[0], S[1], 9, E[0], E[1], 6.4));
          teil.mitte.setAttribute('d', glied(E[0], E[1], 6.4, C[0], C[1], 4.7));
          teil.unten.setAttribute('d', glied(C[0], C[1], 4.7, ex, ey, 4));
          if (!fern) muskeln.vorderhand.setAttribute('d', glied(S[0], S[1], 8, E[0], E[1], 5.4));
        } else {
          /* Oberschenkel und Mittelfuß stehen beim Hund annähernd parallel: Damit
             wird aus drei Knochen ein Dreieck, das sich eindeutig lösen lässt. */
          const J = T(3, 0);
          const V = gelenk(J[0], J[1], ex, ey, 31, 19.5, -1);
          const K = [mische(J[0], V[0], 17 / 31), mische(J[1], V[1], 17 / 31)];
          const H = [K[0] + ex - V[0], K[1] + ey - V[1]];
          teil.oben.setAttribute('d', glied(J[0], J[1], 11.6, K[0], K[1], 8.2));
          teil.mitte.setAttribute('d', glied(K[0], K[1], 8, H[0], H[1], 4.7));
          teil.unten.setAttribute('d', glied(H[0], H[1], 4.7, ex, ey, 4));
          if (!fern) {
            const q = T(9, 6);
            falte.setAttribute('d', 'M' + rund(q[0] + 4.5) + ' ' + rund(q[1] - 5) + 'Q' + rund(K[0] + 9.5) + ' ' + rund((q[1] + K[1]) / 2) + ' ' + rund(K[0] + 7.4) + ' ' + rund(K[1] + 3));
            muskeln.hinterhand.setAttribute('d', glied(J[0], J[1], 10, K[0], K[1], 7));
          }
        }
        /* Die Pfote liegt so tief und so weit hinten, dass das runde Beinende (Radius 4 um ex/ey) nicht darunter hervorschaut */
        const px = b[0] + 0.9 * cos(k) + 1.8 * sin(k);
        const py = y0 + 0.9 * sin(k) - 1.8 * cos(k);
        teil.pfote.setAttribute('transform', 'translate(' + rund(px) + ' ' + rund(py) + ') rotate(' + rund(b[2]) + ')');
        /* Der Ring leuchtet, solange die Pfote trägt: So sieht man die Reihenfolge der Tritte */
        setze(ringe[name], { cx: rund(px), cy: rund(py + 0.4), 'stroke-opacity': rund(b[3]) });
      });
      const m1 = T(9, -5), m2 = T(37, -3);
      muskeln.rumpf.setAttribute('d', glied(m1[0], m1[1], 7, m2[0], m2[1], 9));

      /* Hals und Kopf */
      const B = T(45, -7);
      const h = p.hals * GRAD;
      const N = [B[0] + 25 * cos(h), B[1] + 25 * sin(h)];
      hals.setAttribute('d', glied(B[0], B[1], 11.2, N[0], N[1], 7.8));
      band.setAttribute('transform', 'translate(' + rund(mische(B[0], N[0], 0.5)) + ' ' + rund(mische(B[1], N[1], 0.5)) + ') rotate(' + rund(p.hals + 90) + ')');
      kopf.setAttribute('transform', 'translate(' + rund(N[0] - 1.5) + ' ' + rund(N[1] - 3) + ') rotate(' + rund(p.kopf) + ')');
      ohr.setAttribute('transform', 'rotate(' + rund(p.ohr) + ' 1 -15)');
      const lid = rest(zeit || 0, 4.3);
      auge.setAttribute('ry', (lid < 0.13 && p.starr < 0.5) || p.starr < 0 ? 0.4 : 2.3);   // starr < 0: schläft
      auge.setAttribute('cx', rund(12 - 1.1 * grenze(p.starr, 0, 1)));
      augenweiss.style.opacity = grenze(p.starr, 0, 1);
      maul.setAttribute('display', p.maul > 0.02 ? 'inline' : 'none');
      if (p.maul > 0.02) {
        const m = 25 * p.maul * GRAD;
        kiefer.setAttribute('transform', 'rotate(' + rund(25 * p.maul) + ' 8 3)');
        rachen.setAttribute('d', 'M8 2 L28 4 L' + rund(8 + 19 * cos(m) - 4 * sin(m)) + ' ' + rund(3 + 19 * sin(m) + 4 * cos(m)) + ' L9 9 Z');
      }
      zunge.setAttribute('transform', 'translate(0 ' + rund(5 * (1 - p.zunge)) + ') scale(1 ' + rund(0.02 + 0.98 * p.zunge) + ')');
      /* Senkt er den Kopf zwischen die Vorderbeine, liegt das nahe Bein davor */
      const hinten = p.hals > 40 && p.hals < 160;
      if (hinten !== kopfHinten) {
        kopfHinten = hinten;
        g.insertBefore(kopfteil, hinten ? teile.vn.gruppe : schein);
      }

      /* Rute; eingeklemmt sieht man die Spitze unter dem Bauch */
      const a = T(-5, -9);
      const lang = mische(30, 38, grenze((-200 - p.schwanz) / 80, 0, 1));
      const c = p.schwanz * GRAD;
      const c1 = (p.schwanz + mische(-34, 46, grenze((-165 - p.schwanz) / 60, 0, 1))) * GRAD;
      schwanz.setAttribute('d', 'M' + rund(a[0]) + ' ' + rund(a[1]) + 'Q' + rund(a[0] + 15 * cos(c1)) + ' ' + rund(a[1] + 15 * sin(c1)) + ' ' + rund(a[0] + lang * cos(c)) + ' ' + rund(a[1] + lang * sin(c)));

      setze(schatten, { cx: rund((hx + p.schulter[0]) / 2 - 1), rx: rund(44 * Math.max(f, 0.86) - grenze(-44 - (hy + p.schulter[1]) / 2, 0, 30) * 0.5) });
      const lasten = verteile(p);
      PFOTEN.forEach(function (name) {
        const b = p[name];
        const l = lasten[name];
        setze(last[name], { cx: rund(b[0] + 1.5), cy: rund(b[1] - (name.charAt(1) === 'f' ? 3.4 : 0) - 0.4), rx: rund(l < 0.02 ? 0 : 5 + 27 * l), ry: rund(l < 0.02 ? 0 : 1.8 + 9.5 * l) });
      });
      ['pfoten', 'vorderpfoten', 'hinterpfoten', 'ruecken', 'gewicht'].forEach(function (was) { g.classList.toggle('zeigt-' + was, !!b0[was]); });
      g.classList.toggle('ruecken-haengt', s > 4.5);
      Object.keys(muskeln).forEach(function (m) { muskeln[m].style.opacity = rund(0.8 * (b0[m] || 0)); });

      const kw = p.kopf * GRAD;
      return {
        punkt: T, hals: N, lasten: lasten,
        nase: [N[0] - 1.5 + 32 * cos(kw) + 2 * sin(kw), N[1] - 3 + 32 * sin(kw) - 2 * cos(kw)]
      };
    }
    return { gruppe: g, stelle: stelle, pfote: function (name) { return teile[name].gruppe; } };
  }
  /* Wer wie viel trägt: Hebel zwischen Vorder- und Hinterpfoten, angehobene Pfoten
     tragen nichts. Nur ein Bild für „mehr“ und „weniger“, keine Messung. */
  function verteile(p) {
    const schwer = mische(p.huefte[0], p.schulter[0], 0.62) + p.schwerpunkt;
    const paar = function (a, b) {
      const s = p[a][3] + p[b][3];
      return { x: s ? (p[a][0] * p[a][3] + p[b][0] * p[b][3]) / s : (p[a][0] + p[b][0]) / 2, s: s };
    };
    const v = paar('vn', 'vf');
    const h = paar('hn', 'hf');
    let anteil = grenze((schwer - h.x) / (v.x - h.x || 1), 0.08, 0.92);
    if (!v.s) anteil = 0;
    if (!h.s) anteil = 1;
    const teil = function (b, seite, wie) { return seite.s ? wie * p[b][3] / seite.s : 0; };
    return { vn: teil('vn', v, anteil), vf: teil('vf', v, anteil), hn: teil('hn', h, 1 - anteil), hf: teil('hf', h, 1 - anteil) };
  }

  /* ── Gangarten ────────────────────────────────────────────────────────── */
  /* weite = Einheiten je Takt, stuetze = Anteil am Boden, einsatz = wann im Takt
     die Pfote aufsetzt. Schritt: hinten links, vorn links, hinten rechts, vorn
     rechts; Trab und Rückwärtsschritt: diagonal.
     ziel (nur Schritt): So landet jede Pfote in der Mitte zwischen zwei Stangen
     im Abstand einer Weite und hebt sich genau über der Stange am höchsten. */
  const GANGART = {
    schritt: { weite: 66, stuetze: 0.68, einsatz: { hf: 0, vf: 0.2424, hn: 0.5, vn: 0.7424 }, ziel: { hf: 0.75, vf: 0.75, hn: 0.25, vn: 0.25 }, wippen: 0.8 },
    trab: { weite: 92, stuetze: 0.47, einsatz: { hf: 0, vn: 0.02, hn: 0.5, vf: 0.52 }, wippen: 1.9 },
    diagonal: { weite: 30, stuetze: 0.7, einsatz: { hf: 0, vn: 0.06, hn: 0.5, vf: 0.56 }, wippen: 0.5 }
  };
  const NEUTRAL = { hf: -26.5, vf: 23.5, hn: -29.5, vn: 20.5 };
  const eile = function (u) { return u - sin(2 * Math.PI * u) / (2 * Math.PI) * 0.8; };
  Object.keys(GANGART).forEach(function (art) {
    const G = GANGART[art];
    G.reich = G.stuetze * G.weite / 2;
    G.gipfel = {};
    PFOTEN.forEach(function (b) {
      G.gipfel[b] = 1;
      if (!G.ziel) return;
      let u = 0.5;
      for (let i = 0; i < 400; i++) {
        u = i / 400;
        if ((eile(u) * 2 * G.reich + u * G.weite * (1 - G.stuetze)) / G.weite >= G.ziel[b]) break;
      }
      G.gipfel[b] = Math.log(0.5) / Math.log(grenze(u, 0.2, 0.8));
    });
  });
  /* Haltung im Takt t (1 = ein ganzer Durchgang); hub = wie hoch die Pfoten kommen.
     Läuft t rückwärts, geht er rückwärts. */
  function gehe(art, t, hub) {
    const G = GANGART[art];
    const p = pose();
    PFOTEN.forEach(function (b) {
      const tau = rest(t - G.einsatz[b], 1);
      const vorn = b.charAt(0) === 'v';
      if (tau < G.stuetze) {
        const s = tau / G.stuetze;
        p[b] = [NEUTRAL[b] + G.reich * (1 - 2 * s), 0, 0, weich(s / 0.12) * weich((1 - s) / 0.12)];
      } else {
        const u = (tau - G.stuetze) / (1 - G.stuetze);
        const hoch = Math.pow(Math.max(0, sin(Math.PI * Math.pow(u, G.gipfel[b]))), 0.85);
        p[b] = [NEUTRAL[b] - G.reich + 2 * G.reich * eile(u), -(vorn ? hub : hub * 0.9) * hoch,
          (vorn ? 62 : 44) * hoch * (1 - 0.55 * u) - 8 * weich((u - 0.75) / 0.25), 0];
      }
    });
    const zwei = 4 * Math.PI * t;
    p.huefte = [-25, -45 + G.wippen * sin(zwei)];
    p.schulter = [25, -44 + G.wippen * sin(zwei + (art === 'schritt' ? 1.4 : 0.3))];
    p.hals = -33 + 2.4 * sin(zwei + 0.5);
    p.kopf = 17 + 2 * sin(zwei + 1.1);
    p.schwanz = -128 + 9 * sin(2 * Math.PI * t);
    p.ohr = (art === 'trab' ? 7 : 3) * sin(zwei + 0.2);
    return p;
  }
  /* Pfote, die nacheinander versetzt wird: [[Start, Ende, x, y], …] ab [x0, y0] */
  function tritte(start, liste, t, hub, kipp) {
    let von = start;
    for (let i = 0; i < liste.length; i++) {
      const s = liste[i];
      if (t < s[0]) return [von[0], von[1], 0, 1];
      if (t < s[1]) {
        const u = (t - s[0]) / (s[1] - s[0]);
        const hoch = sin(Math.PI * u);
        const e = weich(u);
        return [mische(von[0], s[2], e), mische(von[1], s[3], Math.pow(u, von[1] > s[3] ? 0.55 : 1.8)) - hub * hoch, kipp * hoch * (1 - 0.5 * u), 0];
      }
      von = [s[2], s[3]];
    }
    return [von[0], von[1], 0, 1];
  }

  /* ── Wege für die Ansicht von oben ────────────────────────────────────── */
  /* Aus einer Kurve f(0..1) → [x, y] ein Weg mit gleichmäßigem Maßstab:
     ort(s) liefert nach s Einheiten [x, y, Richtung]. Geschlossene Wege laufen
     endlos weiter, offene geradeaus über ihr Ende hinaus. */
  function bahne(f, geschlossen) {
    const N = 900;
    const roh = [];
    const summe = [0];
    for (let i = 0; i <= N; i++) {
      roh.push(f(i / N));
      if (i) summe.push(summe[i - 1] + Math.hypot(roh[i][0] - roh[i - 1][0], roh[i][1] - roh[i - 1][1]));
    }
    const lang = summe[N];
    const punkte = [];
    for (let i = 0, k = 0; i <= N; i++) {
      const s = lang * i / N;
      while (k < N - 1 && summe[k + 1] < s) k++;
      const u = (s - summe[k]) / (summe[k + 1] - summe[k] || 1);
      punkte.push([mische(roh[k][0], roh[k + 1][0], u), mische(roh[k][1], roh[k + 1][1], u)]);
    }
    const stelle = function (s) {
      if (!geschlossen && s < 0) {
        const a = punkte[0], b = punkte[4], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        return [a[0] + (b[0] - a[0]) / d * s, a[1] + (b[1] - a[1]) / d * s];
      }
      if (!geschlossen && s > lang) {
        const a = punkte[N - 4], b = punkte[N], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        return [b[0] + (b[0] - a[0]) / d * (s - lang), b[1] + (b[1] - a[1]) / d * (s - lang)];
      }
      const x = (geschlossen ? rest(s, lang) : s) / lang * N;
      const i = Math.min(N - 1, Math.floor(x));
      return [mische(punkte[i][0], punkte[i + 1][0], x - i), mische(punkte[i][1], punkte[i + 1][1], x - i)];
    };
    return {
      lang: lang,
      ort: function (s) {
        const p = stelle(s), a = stelle(s - 3), b = stelle(s + 3);
        return [p[0], p[1], Math.atan2(b[1] - a[1], b[0] - a[0]) / GRAD];
      },
      linie: function () { return 'M' + punkte.filter(function (p, i) { return i % 6 === 0; }).map(function (p) { return rund(p[0]) + ' ' + rund(p[1]); }).join('L') + (geschlossen ? 'Z' : ''); }
    };
  }

  /* ── Hund von oben ────────────────────────────────────────────────────── */
  const PFOTEN_OBEN = ['vl', 'vr', 'hl', 'hr'];
  /* Halbe Breite des Rumpfs vom Rutenansatz bis zur Brust, Hüfte bei 0, Schulter bei 46 */
  const UMRISS = [[-13, 4], [-9, 10], [-1, 13.2], [10, 13.4], [22, 12.8], [33, 14.6], [43, 17], [52, 16.4], [59, 12], [63.5, 5.5]];
  const KOPF_OBEN = -42;   // Drehpunkt des Kopfs in seiner Zeichnung

  function baueHundOben(eltern) {
    const g = el('g', { class: 'kh' }, eltern);
    const last = {}, beine = {}, pfoten = {};
    PFOTEN_OBEN.forEach(function (b) { last[b] = el('ellipse', { class: 'kh-last' }, g); });
    const schatten = el('path', { class: 'kh-schatten', transform: 'translate(3 5)' }, g);
    PFOTEN_OBEN.forEach(function (b) { beine[b] = el('path', { class: 'kh-fern' }, g); });
    PFOTEN_OBEN.forEach(function (b) {
      const q = el('g', {}, g);
      pfoten[b] = { gruppe: q, ring: el('ellipse', { class: 'kh-ring', rx: 9.6, ry: 11.4 }, q), pfote: el('ellipse', { class: 'kh-weiss kh-rand', rx: 5.6, ry: 7 }, q) };
    });
    const schwanz = el('path', { class: 'kh-schwanz' }, g);
    const rumpf = el('path', { class: 'kh-fell' }, g);
    const falte = el('path', { class: 'kh-falte' }, g);
    const linie = el('path', { class: 'kh-linie' }, g);
    const hals = el('path', { class: 'kh-fell' }, g);
    const kopf = el('g', {}, g);
    const k = el('g', { transform: 'translate(0 ' + -KOPF_OBEN + ')' }, kopf);
    el('path', { class: 'kh-band', d: 'M-12.4 -33.5 C-6 -30.4 6 -30.4 12.4 -33.5 C13.6 -34 14.4 -38 13 -38.6 C6 -35.6 -6 -35.6 -13 -38.6 C-14.4 -38 -13.6 -34 -12.4 -33.5 Z' }, k);
    el('path', { class: 'kh-fell', d: 'M0 -66 C9.5 -66 13.5 -59 13 -51 C12.4 -43.6 7.6 -40 0 -40 C-7.6 -40 -12.4 -43.6 -13 -51 C-13.5 -59 -9.5 -66 0 -66 Z' }, k);
    el('path', { class: 'kh-weiss', d: 'M0 -80 C5.8 -80 8 -75.4 7.4 -69.6 C7 -65 4.6 -61.6 1.6 -60.4 C1 -57 0.6 -53 0 -49 C-0.6 -53 -1 -57 -1.6 -60.4 C-4.6 -61.6 -7 -65 -7.4 -69.6 C-8 -75.4 -5.8 -80 0 -80 Z' }, k);
    el('ellipse', { class: 'kh-dunkel', cx: 0, cy: -78.4, rx: 3.5, ry: 2.8 }, k);
    el('circle', { class: 'kh-dunkel', cx: -7.4, cy: -61.4, r: 1.7 }, k);
    el('circle', { class: 'kh-dunkel', cx: 7.4, cy: -61.4, r: 1.7 }, k);
    el('path', { class: 'kh-dunkel', d: 'M-9 -58.6 C-15 -60.6 -20.4 -54 -20 -46 C-19.8 -41 -16.6 -38.4 -13.8 -40.4 C-11 -43.4 -9.4 -50 -8.2 -55.4 Z M9 -58.6 C15 -60.6 20.4 -54 20 -46 C19.8 -41 16.6 -38.4 13.8 -40.4 C11 -43.4 9.4 -50 8.2 -55.4 Z' }, k);

    /* p: huefte, mitte, schulter [x, y]; hals, kopf Richtung; vl vr hl hr je [x, y, hoch 0..1, Richtung];
       wedel Ausschlag der Rute, streck Verlängerung des Halses */
    function stelle(p, zeit, blick) {
      const b0 = blick || {};
      const H = p.huefte, S = p.schulter;
      const M = p.mitte || [(H[0] + S[0]) / 2, (H[1] + S[1]) / 2];
      const Q = [2 * M[0] - (H[0] + S[0]) / 2, 2 * M[1] - (H[1] + S[1]) / 2];
      /* Punkt auf der Wirbelsäule, u in Einheiten ab der Hüfte, samt Richtung */
      const auf = function (u) {
        const t = grenze(u / 46, 0, 1);
        const x = (1 - t) * (1 - t) * H[0] + 2 * t * (1 - t) * Q[0] + t * t * S[0];
        const y = (1 - t) * (1 - t) * H[1] + 2 * t * (1 - t) * Q[1] + t * t * S[1];
        const r = Math.atan2((1 - t) * (Q[1] - H[1]) + t * (S[1] - Q[1]), (1 - t) * (Q[0] - H[0]) + t * (S[0] - Q[0]));
        const mehr = u - t * 46;
        return [x + mehr * cos(r), y + mehr * sin(r), r];
      };
      const seite = function (u, quer) { const q = auf(u); return [q[0] - quer * sin(q[2]), q[1] + quer * cos(q[2])]; };
      const rand = UMRISS.map(function (r) { return seite(r[0], r[1]); }).concat(UMRISS.slice().reverse().map(function (r) { return seite(r[0], -r[1]); }));
      const d = rundherum(rand);
      rumpf.setAttribute('d', d);
      schatten.setAttribute('d', d);
      const punkte = [-6, 8, 22, 36, 46].map(function (u) { return auf(u); });
      const lauf = 'M' + punkte.map(function (q) { return rund(q[0]) + ' ' + rund(q[1]); }).join('L');
      linie.setAttribute('d', lauf);
      const f1 = seite(48, 11), f2 = seite(38, 12.4), f3 = seite(48, -11), f4 = seite(38, -12.4);
      falte.setAttribute('d', lauf + 'M' + rund(f1[0]) + ' ' + rund(f1[1]) + 'L' + rund(f2[0]) + ' ' + rund(f2[1]) + 'M' + rund(f3[0]) + ' ' + rund(f3[1]) + 'L' + rund(f4[0]) + ' ' + rund(f4[1]));

      const v = auf(54);
      const lang = 16 + (p.streck || 0);   // gestreckter Hals
      const n = [v[0] + lang * cos(p.hals * GRAD), v[1] + lang * sin(p.hals * GRAD)];
      hals.setAttribute('d', glied(v[0], v[1], 12, n[0], n[1], 10));
      kopf.setAttribute('transform', 'translate(' + rund(n[0]) + ' ' + rund(n[1]) + ') rotate(' + rund(p.kopf + 90) + ')');

      const r = auf(-10);
      const zurueck = r[2] + Math.PI + (p.wedel || 0) * GRAD;
      schwanz.setAttribute('d', 'M' + rund(r[0]) + ' ' + rund(r[1]) + 'Q' + rund(r[0] + 14 * cos(r[2] + Math.PI)) + ' ' + rund(r[1] + 14 * sin(r[2] + Math.PI)) + ' ' + rund(r[0] + 27 * cos(zurueck)) + ' ' + rund(r[1] + 27 * sin(zurueck)));

      PFOTEN_OBEN.forEach(function (b) {
        const q = p[b];
        const links = b.charAt(1) === 'l' ? -1 : 1;
        const a = seite(b.charAt(0) === 'v' ? 45 : 1, 8 * links);
        beine[b].setAttribute('d', glied(a[0], a[1], 8, q[0], q[1], 4.6));
        pfoten[b].gruppe.setAttribute('transform', 'translate(' + rund(q[0]) + ' ' + rund(q[1]) + ') rotate(' + rund(q[3] + 90) + ')');
        pfoten[b].pfote.setAttribute('transform', 'scale(' + rund(1 + 0.18 * q[2]) + ')');
        pfoten[b].ring.setAttribute('stroke-opacity', rund(1 - q[2]));
        setze(last[b], { cx: rund(q[0]), cy: rund(q[1]), rx: 13 * (1 - q[2]), ry: 13 * (1 - q[2]) });
      });
      ['pfoten', 'ruecken', 'gewicht'].forEach(function (was) { g.classList.toggle('zeigt-' + was, !!b0[was]); });
      return { auf: auf, seite: seite, nase: [n[0] + 37 * cos(p.kopf * GRAD), n[1] + 37 * sin(p.kopf * GRAD)], halsende: n };
    }
    return { gruppe: g, stelle: stelle };
  }
  /* Stehend von oben: Ort der Schulter, Blickrichtung; kopf = Drehung des Kopfs zur Seite */
  function stehtOben(x, y, richtung, wahl) {
    const o = wahl || {};
    const w = richtung * GRAD;
    const ort = function (vor, quer) { return [x + vor * cos(w) - quer * sin(w), y + vor * sin(w) + quer * cos(w)]; };
    const pfote = function (vor, quer) { return ort(vor, quer).concat([0, richtung]); };
    const kopf = o.kopf || 0;
    return {
      huefte: ort(-46, o.huefte || 0), mitte: ort(-23, o.mitte === undefined ? (o.huefte || 0) / 2 : o.mitte), schulter: ort(0, 0),
      hals: richtung + kopf * 0.6, kopf: richtung + kopf * 1.35, wedel: o.wedel || 0,
      vl: pfote(5, -14), vr: pfote(5, 14), hl: pfote(-45, (o.huefte || 0) - 13), hr: pfote(-45, (o.huefte || 0) + 13)
    };
  }
  /* Gehend auf einem Weg; s = zurückgelegte Einheiten. Die Hinterpfoten folgen der
     Spur, und jede Pfote bleibt stehen, bis sie wieder an der Reihe ist. */
  function gehtOben(weg, s, weite) {
    const W = weite || 60;
    const stuetze = 0.66;
    const p = { huefte: weg.ort(s - 46), mitte: weg.ort(s - 23), schulter: weg.ort(s), hals: weg.ort(s + 14)[2], kopf: weg.ort(s + 34)[2], wedel: 10 * sin(s / W * 2 * Math.PI) };
    const einsatz = { hl: 0, vl: 0.25, hr: 0.5, vr: 0.75 };
    PFOTEN_OBEN.forEach(function (b) {
      const quer = (b.charAt(1) === 'l' ? -1 : 1) * (b.charAt(0) === 'v' ? 14 : 13);
      const basis = b.charAt(0) === 'v' ? 4 : -45;
      const u = s / W - einsatz[b];
      const n = Math.floor(u);
      const auf = function (k) {
        const q = weg.ort((k + einsatz[b] + stuetze / 2) * W + basis);
        return [q[0] - quer * sin(q[2] * GRAD), q[1] + quer * cos(q[2] * GRAD), 0, q[2]];
      };
      const a = auf(n);
      const tau = u - n;
      if (tau >= stuetze) {
        const e = (tau - stuetze) / (1 - stuetze);
        const z = auf(n + 1);
        const dreh = rest(z[3] - a[3] + 180, 360) - 180;
        p[b] = [mische(a[0], z[0], weich(e)), mische(a[1], z[1], weich(e)), sin(Math.PI * e), a[3] + dreh * e];
      } else p[b] = a;
    });
    return p;
  }

  /* ── Hände ────────────────────────────────────────────────────────────── */
  /* Alle kommen von rechts; der Nullpunkt ist die Stelle, an der sie anliegen.
     Glieder als [x, y, r, x, y, r]. */
  const HAENDE = {
    leckerli: { hand: [[-1, 0.6, 3, 9, -0.6, 5], [1, -4, 2, 9, -2, 4]], arm: [6, 0, 4.4, 62, -20, 7.4], aermel: [37, -11, 7.2, 64, -20.6, 9], keks: [-4, 0.4] },
    offen: { hand: [[3.9, -9, 4.1, 2.8, 9, 2.6], [5, -4.6, 2.8, 8, 1.2, 2.2]], arm: [4.8, -10, 4.3, 45, -50, 7.2], aermel: [28, -33, 7.2, 47, -52, 8.8] },
    flach: { hand: [[3.8, 8, 4.1, 2.8, -9, 2.6], [5, 3.4, 2.8, 8, -2.2, 2.2]], arm: [4.8, 9, 4.3, 60, 17, 7.2], aermel: [37, 13.6, 7.2, 62, 17.3, 8.8] },
    schale: { hand: [[11, 4.8, 4.1, -7, 3.4, 2.7], [5.4, 3.4, 2.8, 0.4, -1.4, 2.2]], arm: [12, 5, 4.3, 64, 12, 7.2], aermel: [40, 8.9, 7.2, 66, 12.3, 8.8] },
    auflegen: { hand: [[9, -4.4, 4.1, -9, -2.8, 2.6], [4, -5, 2.8, -1.2, -7.6, 2.2]], arm: [10, -5, 4.3, 50, -44, 7.2], aermel: [32, -26.5, 7.2, 52, -46, 8.8] },
    finger: { hand: [[8, 0, 4, 11, 0, 4.4], [1.6, 0, 1.7, 10, -0.8, 2.6]], arm: [11, 0, 4.4, 64, -14, 7.2], aermel: [38, -7.2, 7.2, 66, -14.5, 8.8] }
  };
  function baueHand(eltern, art) {
    const h = HAENDE[art];
    const g = el('g', { class: 'ha' }, eltern);
    el('path', { class: 'ha-haut', d: glied.apply(null, h.arm) }, g);
    el('path', { class: 'ha-aermel', d: glied.apply(null, h.aermel) }, g);
    el('path', { class: 'ha-haut', d: h.hand.map(function (q) { return glied.apply(null, q); }).join('') }, g);
    if (h.keks) el('circle', { class: 'ha-keks', cx: h.keks[0], cy: h.keks[1], r: 2.7 }, g);
    /* da = 0..1 Deckkraft; drehung in Grad; von links: gespiegelt */
    return function (x, y, da, drehung, vonLinks) {
      const o = da === undefined ? 1 : da;
      g.style.opacity = rund(o);
      if (o > 0) g.setAttribute('transform', 'translate(' + rund(x) + ' ' + rund(y) + ')' + (vonLinks ? ' scale(-1 1)' : '') + (drehung ? ' rotate(' + rund(drehung) + ')' : ''));
    };
  }

  /* ── Mensch ───────────────────────────────────────────────────────────── */
  /* Von der Seite, Blick nach rechts, Füße bei y = 0, rund 180 Einheiten hoch */
  const HAAR = 'M9.6 -5.5 C8 -10.5 3 -12.6 -2 -12.2 C-8 -11.6 -11.8 -6.5 -11.4 0.5 C-11.2 3.5 -9.8 5.8 -7.4 6.6 C-6.6 2.6 -4.8 -1.2 -1.2 -3.2 C2 -5 6 -5.6 9.6 -5.5 Z';
  /* klasse: andere Person, siehe figuren.css (zwei, praxis) */
  function baueMensch(eltern, klasse) {
    const g = el('g', { class: klasse ? 'me ' + klasse : 'me' }, eltern);
    const strich = function (klasse, breite, in_) { return el('path', { class: klasse, 'stroke-width': breite }, in_ || g); };
    const beinH = strich('me-hinten', 11);
    const schuhH = el('ellipse', { class: 'me-hinten-flaeche', rx: 9, ry: 3.6 }, g);
    const armH = strich('me-hinten', 9);
    const rumpf = el('g', {}, g);
    el('path', { class: 'me-hemd', d: 'M-12 -56 C-12 -64 -4 -68 4 -68 C12 -68 18 -64 18 -56 L16 0 C10 4 -6 4 -10 0 Z' }, rumpf);
    const beinV = strich('me-vorn', 12);
    const schuhV = el('ellipse', { class: 'me-flaeche', rx: 9.5, ry: 3.8 }, g);
    const oben = el('g', {}, g);
    const kopf = el('g', {}, oben);
    el('path', { class: 'me-haar me-zopf', d: 'M-9 -5 C-16 -6 -21 0 -20 8 C-19.5 12 -17.5 15 -15 17 C-16 12 -15.5 6 -12 2 Z' }, kopf);
    el('circle', { class: 'me-flaeche', r: 11 }, kopf);
    el('path', { class: 'me-flaeche', d: 'M9 -3 L14 2 L9 4 Z' }, kopf);
    el('path', { class: 'me-haar', d: HAAR }, kopf);
    el('path', { class: 'me-band', d: 'M9.2 -6.8 C5 -9.6 -3 -10 -10 -5.6' }, kopf);
    const arm = strich('me-vorn', 9.5);
    const aermel = strich('me-aermel', 13);
    /* huefte [x, y], vor = Neigung, vorn und hinten = Füße, hand und handH = Hände, kopf = Neigung */
    function stelle(p) {
      const hx = p.huefte[0], hy = p.huefte[1];
      const w = (p.vor || 0) * GRAD;
      const lehne = 'translate(' + rund(hx) + ' ' + rund(hy) + ') rotate(' + rund(p.vor || 0) + ')';
      rumpf.setAttribute('transform', lehne);
      oben.setAttribute('transform', lehne);
      kopf.setAttribute('transform', 'translate(4 -80) rotate(' + rund(p.kopf || 0) + ')');
      [[beinV, schuhV, p.vorn, hx + 4], [beinH, schuhH, p.hinten, hx - 2]].forEach(function (b) {
        const kn = gelenk(b[3], hy, b[2][0], b[2][1] - 6, 43, 41, -1);
        b[0].setAttribute('d', 'M' + rund(b[3]) + ' ' + rund(hy) + ' L' + rund(kn[0]) + ' ' + rund(kn[1]) + ' L' + rund(b[2][0]) + ' ' + rund(b[2][1] - 6));
        setze(b[1], { cx: rund(b[2][0] + 5), cy: rund(b[2][1] - 3) });
      });
      const schulter = function (x, y) { return [hx + x * cos(w) - y * sin(w), hy + x * sin(w) + y * cos(w)]; };
      const linie = function (s, h) { const e = gelenk(s[0], s[1], h[0], h[1], 27, 27, 1); return { e: e, d: 'M' + rund(s[0]) + ' ' + rund(s[1]) + ' L' + rund(e[0]) + ' ' + rund(e[1]) + ' L' + rund(h[0]) + ' ' + rund(h[1]) }; };
      const s = schulter(10, -52);
      const a = linie(s, p.hand);
      arm.setAttribute('d', a.d);
      aermel.setAttribute('d', 'M' + rund(s[0]) + ' ' + rund(s[1]) + ' L' + rund(mische(s[0], a.e[0], 0.5)) + ' ' + rund(mische(s[1], a.e[1], 0.5)));
      armH.setAttribute('d', linie(schulter(-4, -52), p.handH || [hx - 10, hy - 2]).d);
    }
    return { gruppe: g, stelle: stelle };
  }
  /* Stehen und Gehen; takt = Schritte / 2, WEITE_MENSCH Einheiten je Takt */
  const WEITE_MENSCH = 77;
  function mitFuessen(takt, geht, hand, handH) {
    const fuss = function (v) {
      const u = rest(takt + v, 1);
      return u < 0.6 ? [22 - 46 * u / 0.6, 0] : [-24 + 46 * weich((u - 0.6) / 0.4), -7 * sin(Math.PI * (u - 0.6) / 0.4)];
    };
    const schwung = geht ? 12 * sin(takt * 2 * Math.PI) : 0;
    return {
      huefte: [0, -88 + (geht ? 1.3 * sin(takt * 4 * Math.PI) : 0)],
      vorn: geht ? fuss(0) : [10, 0], hinten: geht ? fuss(0.5) : [-9, 0],
      hand: hand || [20 - schwung, -96], handH: handH || [2 + schwung, -96]
    };
  }

  /* Von oben: Schultern, Kopf mit Pferdeschwanz, Füße und Hände einzeln stellbar.
     Alles in eigenen Koordinaten, Blick nach rechts; ort dreht und schiebt ihn. */
  function baueMenschOben(eltern) {
    const unten = el('g', { class: 'me' }, eltern);      // Beine und Füße, liegen unter dem Hund
    const oben = el('g', { class: 'me' }, eltern);
    const beine = [0, 1].map(function () { return el('path', { class: 'me-flaeche' }, unten); });
    const fuesse = [0, 1].map(function () { return el('ellipse', { class: 'me-flaeche', rx: 11, ry: 5 }, unten); });
    el('ellipse', { class: 'kh-schatten', cx: 2, cy: 4, rx: 15, ry: 25 }, oben);
    const arme = [0, 1].map(function () { return [el('path', { class: 'ha-haut' }, oben), el('path', { class: 'ha-aermel' }, oben)]; });
    el('ellipse', { class: 'me-hemd', rx: 11.5, ry: 22 }, oben);
    const kopf = el('g', {}, oben);
    el('path', { class: 'me-haar', d: 'M-9 -4 C-19 -6 -25 -2 -25 0 C-25 2 -19 6 -9 4 Z' }, kopf);
    el('path', { class: 'me-flaeche', d: 'M9 -3.4 L14.6 0 L9 3.4 Z' }, kopf);
    el('circle', { class: 'me-haar', r: 11 }, kopf);
    el('path', { class: 'me-band', d: 'M5 -9.8 C8.6 -4 8.6 4 5 9.8' }, kopf);
    return {
      unten: unten, oben: oben,
      stelle: function (p) {
        const t = 'translate(' + rund(p.ort[0]) + ' ' + rund(p.ort[1]) + ') rotate(' + rund(p.ort[2] || 0) + ')';
        unten.setAttribute('transform', t);
        oben.setAttribute('transform', t);
        kopf.setAttribute('transform', 'translate(3 0) rotate(' + rund(p.kopf || 0) + ')');
        (p.fuesse || [[2, -9], [2, 9]]).forEach(function (f, i) {
          beine[i].setAttribute('d', glied(0, i ? 7 : -7, 7.4, f[0] - 3, f[1], 4.6));
          setze(fuesse[i], { cx: rund(f[0]), cy: rund(f[1]) });
        });
        (p.haende || [[4, -20], [4, 20]]).forEach(function (h, i) {
          const s = [1, i ? 19 : -19];
          const m = [mische(s[0], h[0], 0.55), mische(s[1], h[1], 0.55)];
          arme[i][0].setAttribute('d', glied(m[0], m[1], 5, h[0], h[1], 3.8));
          arme[i][1].setAttribute('d', glied(s[0], s[1], 7.6, m[0], m[1], 5.8));
        });
      }
    };
  }

  /* ── Hintergründe ─────────────────────────────────────────────────────── */
  const BODEN = 312;   // Höhe des Bodens auf der Bühne
  const MASS = 2.5;    // Bühnenpunkte je Hund-Einheit
  const wenigBewegung = window.matchMedia('(prefers-reduced-motion: reduce)');
  const TANNE = 'M0 -34 L10 -14 L5 -14 L13 2 L-13 2 L-5 -14 L-10 -14 Z';

  function tanne(eltern, x, y, gross, klasse) {
    el('path', { class: klasse || 'la-tanne', d: TANNE, transform: 'translate(' + x + ' ' + y + ') scale(' + gross + ')' }, eltern);
  }
  function gras(eltern, x, y, gross, blume) {
    const g = el('g', { transform: 'translate(' + x + ' ' + y + ') scale(' + (gross || 1) + ')' }, eltern);
    if (!blume) { el('path', { class: 'la-gras', d: 'M-8 6 C-8 0 -10 -4 -13 -8 M0 6 V-10 M8 6 C8 0 10 -4 13 -7' }, g); return; }
    for (let k = 0; k < 6; k++) el('ellipse', { class: 'la-bluete', cx: 0, cy: -5.2, rx: 2.7, ry: 4.4, transform: 'rotate(' + k * 60 + ')' }, g);
    el('circle', { class: 'la-mitte', r: 2.6 }, g);
  }

  /* Berge, Hügel, Weg und Wiese; schiebe(px) lässt sie vorbeiziehen. Vier Kacheln
     nebeneinander, damit auch breite Felder und der Versatz gefüllt sind. */
  function landschaft(svg) {
    const g = el('g', {}, svg);
    const KACHELN = [-1280, -640, 0, 640, 1280];
    el('rect', { class: 'la-himmel', x: -1400, y: -900, width: 3600, height: 1300 }, g);
    el('circle', { class: 'la-hof', cx: 548, cy: 40, r: 40 }, g);
    el('circle', { class: 'la-sonne', cx: 548, cy: 40, r: 25 }, g);
    const fern = el('g', {}, g);
    const mitte = el('g', {}, g);
    KACHELN.forEach(function (x) {
      const f = el('g', { transform: 'translate(' + x + ' 0)' }, fern);
      el('path', { class: 'la-berg', d: 'M-1 262 L-1 176.8 L46 138 L84 166 L150 92 L196 142 L224 122 L286 188 L340 150 L384 178 L452 104 L508 160 L548 138 L604 182 L641 176 L641 262 Z' }, f);
      el('path', { class: 'la-schnee', d: 'M150 92 L172 116 L160 124 L150 116 L139 126 L128 116 Z M452 104 L472 124 L461 132 L452 124 L441 134 L431 126 Z' }, f);
      const m = el('g', { transform: 'translate(' + x + ' 0)' }, mitte);
      el('path', { class: 'la-huegel', d: 'M-1 290 L-1 226.4 C70 196 130 204 196 224 C268 246 320 202 398 206 C478 210 532 244 641 226 L641 290 Z' }, m);
      [[58, 214, 0.9], [84, 212, 1.15], [352, 211, 1], [380, 208, 1.3], [404, 209, 0.9], [566, 234, 1]].forEach(function (b) { tanne(m, b[0], b[1], b[2]); });
    });
    el('path', { class: 'la-wiese', d: 'M-1400 262 H0 C120 250 240 256 340 262 C450 268 560 254 640 260 H2200 V1400 H-1400 Z' }, g);
    el('path', { class: 'la-weg', d: 'M-1400 286 H0 C160 280 420 282 640 286 H2200 V338 H640 C430 343 180 342 0 337 H-1400 Z' }, g);
    const nah = el('g', {}, g);
    KACHELN.forEach(function (x) {
      [[42, 366], [148, 382], [262, 362], [372, 386], [486, 364], [588, 380]].forEach(function (b, i) {
        gras(nah, x + b[0], b[1], 1);
        if (i % 2 === 0) gras(nah, x + b[0] + 34, b[1] + 2, 1, true);
      });
    });
    return {
      gruppe: g,
      schiebe: function (weg) {
        if (!wenigBewegung.matches) {
          fern.setAttribute('transform', 'translate(' + rund(-rest(weg * 0.05, 640)) + ' 0)');
          mitte.setAttribute('transform', 'translate(' + rund(-rest(weg * 0.16, 640)) + ' 0)');
        }
        nah.setAttribute('transform', 'translate(' + rund(-rest(weg * 1.15, 640)) + ' 0)');
      }
    };
  }

  /* Übungsraum mit Matte, Sprossenwand und Blick auf die Berge */
  function raum(svg, ohneMatte) {
    const g = el('g', {}, svg);
    el('rect', { class: 'ra-wand', x: -1400, y: -1000, width: 3600, height: 1300 }, g);
    el('rect', { class: 'ra-boden', x: -1400, y: 280, width: 3600, height: 1300 }, g);
    el('rect', { class: 'ra-leiste', x: -1400, y: 271, width: 3600, height: 9 }, g);
    const f = el('g', { transform: 'translate(408 34)' }, g);
    el('rect', { class: 'la-himmel', width: 180, height: 124 }, f);
    el('path', { class: 'la-berg', d: 'M0 124 V84 L30 58 L58 80 L100 30 L136 70 L154 56 L180 78 V124 Z' }, f);
    el('path', { class: 'la-schnee', d: 'M100 30 L116 48 L107 54 L100 47 L92 55 L84 49 Z' }, f);
    el('path', { class: 'la-huegel', d: 'M0 124 V104 C46 90 112 112 180 98 V124 Z' }, f);
    el('path', { class: 'ra-rahmen', d: 'M0 0 H180 V124 H0 Z M90 0 V124' }, f);
    const s = el('g', { transform: 'translate(-26 0)' }, g);
    for (let i = 0; i < 10; i++) el('rect', { class: 'ra-sprosse', x: 4, y: 22 + i * 25, width: 108, height: 6, rx: 3 }, s);
    el('path', { class: 'ra-holm', d: 'M0 0 H9 V276 H0 Z M107 0 H116 V276 H107 Z' }, s);
    el('circle', { class: 'ra-ball', cx: 652, cy: 244, r: 38 }, g);
    if (!ohneMatte) {
      el('path', { class: 'ra-matte', d: 'M74 294 H566 L606 336 H34 Z' }, g);
      el('path', { class: 'ra-matte-kante', d: 'M34 336 H606 V343 H34 Z' }, g);
    }
    return g;
  }

  /* Von oben: Wiese mit Blumen, oder der Boden im Übungsraum */
  function wieseOben(svg) {
    el('rect', { class: 'la-wiese', x: -1400, y: -1200, width: 3600, height: 2800 }, svg);
    const g = el('g', {}, svg);
    [-1280, -640, 0, 640, 1280].forEach(function (x) {
      for (let i = 0; i < 26; i++) gras(g, x + (i * 247) % 640, -420 + (i * 233) % 1240, 0.9, i % 3 === 0);
    });
    return { schiebe: function (weg) { g.setAttribute('transform', 'translate(' + rund(-rest(weg, 640)) + ' 0)'); } };
  }
  function bodenOben(svg) {
    const g = el('g', {}, svg);
    el('rect', { class: 'ra-boden', x: -1400, y: -1200, width: 3600, height: 2800 }, g);
    for (let i = -12; i < 22; i++) el('path', { class: 'ra-diele', d: 'M-1400 ' + (i * 62 + 14) + ' H2200' }, g);
    return { schiebe: function () {} };
  }

  /* ── Zeichen im Bild ──────────────────────────────────────────────────── */
  /* Haken oder Kreuz an der Stelle, auf die es ankommt */
  function baueMarke(eltern) {
    const g = el('g', { class: 'ma' }, eltern);
    el('circle', { r: 15 }, g);
    const p = el('path', {}, g);
    return function (x, y, art) {
      g.setAttribute('transform', 'translate(' + rund(x) + ' ' + rund(y) + ')');
      g.setAttribute('class', 'ma ' + (art || 'weg'));
      p.setAttribute('d', art === 'nein' ? 'M-5.5 -5.5 L5.5 5.5 M5.5 -5.5 L-5.5 5.5' : 'M-6.5 0.5 L-2 5 L7 -5');
    };
  }
  /* Kleiner Strahlenkranz: Jetzt kommt der Marker („Klick“); u = 0..1 */
  function baueKlick(eltern) {
    const g = el('g', { class: 'kl' }, eltern);
    const striche = [];
    for (let i = 0; i < 9; i++) striche.push([el('line', {}, g), i * 40 * GRAD]);
    return function (x, y, u, gross) {
      const m = gross || 1;
      g.style.opacity = u <= 0 || u >= 1 ? 0 : rund(1 - u * u);
      if (u <= 0 || u >= 1) return;
      const a = (9 + 17 * (1 - Math.pow(1 - u, 3))) * m, b = (6 + 13 * weich(u)) * m;
      striche.forEach(function (s) { setze(s[0], { x1: rund(x + b * cos(s[1])), y1: rund(y + b * sin(s[1])), x2: rund(x + a * cos(s[1])), y2: rund(y + a * sin(s[1])) }); });
    };
  }
  /* Pfeil von a nach b; staerke 0..1 blendet ein und macht ihn kräftiger */
  function bauePfeil(eltern, klasse) {
    const p = el('path', { class: 'pf ' + (klasse || '') }, eltern);
    return function (ax, ay, bx, by, staerke, beide) {
      const k = staerke === undefined ? 1 : staerke;
      p.style.opacity = rund(grenze(k * 1.6, 0, 1));
      if (k <= 0) return;
      const w = Math.atan2(by - ay, bx - ax);
      const spitze = function (x, y, r) { return 'M' + rund(x + 11 * cos(r + 2.55)) + ' ' + rund(y + 11 * sin(r + 2.55)) + 'L' + rund(x) + ' ' + rund(y) + 'L' + rund(x + 11 * cos(r - 2.55)) + ' ' + rund(y + 11 * sin(r - 2.55)); };
      p.setAttribute('d', 'M' + rund(ax) + ' ' + rund(ay) + 'L' + rund(bx) + ' ' + rund(by) + spitze(bx, by, w) + (beide ? spitze(ax, ay, w + Math.PI) : ''));
      p.setAttribute('stroke-width', rund(3.2 + 2.2 * k));
    };
  }

  /* ── Bühne ────────────────────────────────────────────────────────────── */
  const szenen = Object.create(null);
  const alle = [];
  const schmal = window.matchMedia('(max-width: 760px), (max-aspect-ratio: 1/1)');
  const BLICKE = [['pfoten', 'Pfoten'], ['ruecken', 'Rücken'], ['gewicht', 'Gewicht']];
  const PAUSE = 'M7 4.5h3.4v15H7zM13.6 4.5H17v15h-3.4z';
  const SPIEL = 'M7 4.5v15a1 1 0 0 0 1.5.86l12.5-7.5a1 1 0 0 0 0-1.72L8.5 3.64A1 1 0 0 0 7 4.5z';

  function symbol(d) {
    const s = el('svg', { viewBox: '0 0 24 24', class: 'symbol voll', 'aria-hidden': 'true' });
    el('path', { d: d }, s);
    return s;
  }

  function richteEin(figure) {
    const wahl = figure.dataset;
    const szene = szenen[wahl.figur];
    if (!szene) { console.error('Szene fehlt:', wahl.figur); return; }
    const regler = (wahl.regler || '').split(' ').filter(Boolean);
    const svg = el('svg', { role: 'img', 'aria-label': wahl.text || '', preserveAspectRatio: 'xMidYMid meet' }, figure);
    const rahme = function () {
      const r = (wahl.rahmen || szene.rahmen).split(' ').map(Number);
      /* Unter der Bedienleiste soll nichts Wichtiges liegen: Dann reicht der Ausschnitt weiter nach unten */
      if (regler.length) r[3] *= schmal.matches ? 1.07 : 1.16;
      svg.setAttribute('viewBox', r.map(rund).join(' '));
    };
    rahme();
    schmal.addEventListener('change', rahme);

    const s = {
      figure: figure, svg: svg, szene: szene, zeit: Number(wahl.beginn) || 0, laeuft: true, tempo: Number(wahl.tempo) || 1, imBild: false, offen: false,
      stand: { zustand: wahl.zustand || '', seit: 0, blick: {}, an: {} }, zeichne: null, nach: null, zeigePause: function () {}
    };
    (wahl.blick || '').split(' ').filter(Boolean).forEach(function (b) { s.stand.blick[b] = true; });

    /* Ohne Leiste ist das ganze Bild der Pausenknopf. Ein Bild in einem Link bleibt Link. */
    if (regler.length) figure.appendChild(baueLeiste(s, regler));
    else if (!figure.closest('a')) figure.appendChild(bauePause(s, 'figur-halt'));
    figure.figur = s;
    alle.push(s);
    beobachter.observe(figure);
  }
  /* Gebaut wird eine Szene erst, wenn sie zum ersten Mal zu sehen ist: Eine Lektion hat
     ein gutes Dutzend davon, jede mit ein paar Hundert Teilen. */
  function baueSzene(s) {
    if (s.zeichne) return;
    s.zeichne = s.szene.baue(s.svg, s.figure.dataset);
    s.zeichne(s.zeit, s.stand, 1);
  }

  function bauePause(s, klasse) {
    const b = document.createElement('button');
    b.type = 'button';
    s.zeigePause = function () {
      b.className = klasse + (s.laeuft ? '' : ' steht');
      b.replaceChildren(symbol(s.laeuft ? PAUSE : SPIEL));
      b.setAttribute('aria-label', s.laeuft ? 'Bewegung anhalten' : 'Bewegung abspielen');
    };
    b.addEventListener('click', function () { schalte(s, !s.laeuft); });
    s.zeigePause();
    return b;
  }
  function schalte(s, laeuft) { s.laeuft = laeuft; s.zeigePause(); }

  /* Die Teile der Bedienleiste nach ihrem Namen in data-regler. knopf(text, an, tu) legt
     einen Knopf an, der gedrückt bleibt; tu bekommt, ob er nun gedrückt ist. */
  const REGLER = {
    tempo: function (s, knopf) {
      const normal = s.tempo;
      knopf('Zeitlupe', false, function (an) { s.tempo = an ? normal * 0.35 : normal; });
    },
    blick: function (s, knopf, leiste) {
      const titel = document.createElement('span');
      titel.textContent = 'Blick auf';
      leiste.appendChild(titel);
      BLICKE.forEach(function (w) { knopf(w[1], !!s.stand.blick[w[0]], function (an) { s.stand.blick[w[0]] = an; }); });
    },
    wahl: function (s, knopf) {
      const knoepfe = eintraege(s.figure.dataset.wahl).map(function (w) {
        return knopf(w[1], s.stand.zustand === w[0], function (an, dieser) {
          knoepfe.forEach(function (b) { if (b !== dieser) b.setAttribute('aria-pressed', 'false'); });
          s.stand.zustand = an ? w[0] : '';
          s.stand.seit = 0;
        });
      });
    },
    schalter: function (s, knopf) { eintraege(s.figure.dataset.schalter).forEach(function (w) { knopf(w[1], false, function (an) { s.stand.an[w[0]] = an; }); }); },
    stopp: function (s, knopf) { knopf('Stopp, hier!', null, function () { s.halteFilm(); }).className = 'stopp'; }
  };
  /* „a:Text|b:Text“ → [[a, Text], …] */
  function eintraege(text) { return text.split('|').map(function (x) { return x.split(':'); }); }
  function baueLeiste(s, regler) {
    const leiste = document.createElement('div');
    leiste.className = 'figur-leiste';
    const knopf = function (text, an, tu) {
      const b = document.createElement('button');
      b.type = 'button';
      b.append(text);
      if (an !== null) b.setAttribute('aria-pressed', String(an));
      b.addEventListener('click', function () {
        const nun = b.getAttribute('aria-pressed') !== 'true';
        if (an !== null) b.setAttribute('aria-pressed', String(nun));
        tu(nun, b);
      });
      leiste.appendChild(b);
      return b;
    };
    leiste.appendChild(bauePause(s, 'nur-symbol'));
    regler.forEach(function (r) { REGLER[r](s, knopf, leiste); });
    return leiste;
  }

  /* s.offen: Die Zeichnung hat noch nicht jeden Punkt der Liste gezeigt, der Abspieler wartet
     mit dem Weiterblättern. Wer selbst antippt, beendet die Runde. */
  function beendeRunde(s) {
    if (!s.offen) return;
    s.offen = false;
    s.figure.dispatchEvent(new CustomEvent('figur:bereit', { bubbles: true }));
  }
  /* Trainingsschritte in der Textspalte laufen mit den Phasen der Szene mit;
     Antippen springt zum Schritt. */
  function koppleSchritte(liste) {
    const s = liste.closest('.schritt').querySelector('[data-figur]').figur;
    if (!s) return;
    const phasen = s.szene.phasen;
    const runde = phasen[phasen.length - 1];
    const punkte = Array.from(liste.children);
    const ende = s.zeit + runde;
    s.offen = true;
    punkte.forEach(function (li, i) {
      li.querySelector('button').addEventListener('click', function () {
        s.offen = false;
        s.zeit = Math.floor(s.zeit / runde) * runde + phasen[i] + 0.05;
        schalte(s, true);
      });
    });
    s.nach = function () {
      const t = rest(s.zeit, runde);
      punkte.forEach(function (li, i) { li.classList.toggle('laeuft', t >= phasen[i] && t < phasen[i + 1]); });
      if (s.zeit >= ende) beendeRunde(s);
    };
  }
  /* Punkte zum Antippen, etwa im Qualitätscheck: Die Zeichnung zeigt den Zustand.
     Bis jemand selbst tippt, geht sie alle der Reihe nach durch. */
  function kopplePruefung(liste) {
    const s = liste.closest('.schritt').querySelector('[data-figur]').figur;
    if (!s) return;
    const punkte = Array.from(liste.querySelectorAll('[data-zustand]'));
    let selbst = false;
    let nr = 0;
    const waehle = function (i) {
      nr = i;
      punkte.forEach(function (b, k) { b.setAttribute('aria-pressed', String(k === i)); });
      s.stand.zustand = punkte[i].dataset.zustand;
      s.stand.seit = 0;
    };
    punkte.forEach(function (b, i) {
      b.addEventListener('click', function () { selbst = true; s.offen = false; schalte(s, true); waehle(i); });
    });
    s.offen = punkte.length > 1;
    waehle(0);
    const tipp = document.createElement('p');
    tipp.className = 'tipp';
    tipp.textContent = 'Tippe einen Punkt an, dann siehst du ihn am Hund.';
    liste.after(tipp);
    s.nach = function () {
      if (selbst || punkte.length < 2 || s.stand.seit <= (s.szene.stand || 4)) return;
      if (nr === punkte.length - 1) beendeRunde(s);
      waehle((nr + 1) % punkte.length);
    };
  }

  /* Film mit Stopp-Knopf: Der Moment, in dem jemand anhält, wird als Antwort angekreuzt
     (Radioknopf, gespeichert wie jedes Feld). Antippen einer Zeile springt zu ihrem Moment.
     data-fall zeigt den passenden Satz: laeuft, gewaehlt oder ende. */
  function koppleFilm(liste) {
    const schritt = liste.closest('.schritt');
    const s = schritt.querySelector('[data-figur]').figur;
    if (!s) return;
    const phasen = s.szene.phasen;
    const momente = Array.from(liste.querySelectorAll('input[type="radio"]'));
    const stopp = s.figure.querySelector('.stopp');
    const saetze = Array.from(schritt.querySelectorAll('[data-fall]'));
    let fall = '';
    const zeige = function (neu) {
      fall = neu;
      saetze.forEach(function (x) { x.hidden = x.dataset.fall !== fall; });
      stopp.textContent = fall === 'laeuft' ? 'Stopp, hier!' : 'Noch einmal ansehen';
      stopp.classList.toggle('neu', fall !== 'laeuft');
      schalte(s, fall === 'laeuft');
    };
    const jetzt = function () { return phasen.filter(function (p) { return s.zeit >= p; }).length - 1; };
    s.halteFilm = function () {
      if (stopp.classList.contains('neu')) { s.zeit = 0; zeige('laeuft'); return; }
      const m = momente[grenze(jetzt(), 0, momente.length - 1)];
      m.checked = true;
      m.dispatchEvent(new Event('change', { bubbles: true }));
    };
    const springe = function (i) { s.zeit = phasen[i] + 0.7; zeige('gewaehlt'); };
    /* Nach „Stopp“ bleibt das Bild, wo es ist; nur wer eine Zeile antippt, springt */
    momente.forEach(function (m, i) { m.addEventListener('change', function (e) { if (e.isTrusted) springe(i); else zeige('gewaehlt'); }); });
    s.nach = function () {
      const i = jetzt();
      momente.forEach(function (m, k) { m.closest('label').classList.toggle('vorbei', k <= i); });
      if (!s.laeuft || s.zeit <= phasen[phasen.length - 1]) return;
      /* Wer am Ende auf Abspielen drückt, sieht den Film von vorn */
      if (fall === 'ende') { s.zeit = 0; zeige('laeuft'); } else zeige('ende');
    };
    const schon = momente.findIndex(function (m) { return m.checked; });
    if (schon < 0) zeige('laeuft'); else springe(schon);
  }

  /* Gezeichnet wird nur, was gerade zu sehen ist; ist nichts zu sehen, ruht die Schleife */
  let vorher = 0;
  let wach = false;
  function schleife(jetzt) {
    const dt = Math.min(0.05, (jetzt - vorher) / 1000);
    vorher = jetzt;
    let nochEine = false;
    alle.forEach(function (s) {
      if (!s.imBild) return;
      nochEine = true;
      const schritt = s.laeuft ? dt * s.tempo : 0;
      s.zeit += schritt;
      s.stand.seit += schritt;
      s.zeichne(s.zeit, s.stand, schritt);
      if (s.nach) s.nach();
    });
    wach = nochEine;
    if (nochEine) requestAnimationFrame(schleife);
  }
  const beobachter = new IntersectionObserver(function (eintraege) {
    eintraege.forEach(function (e) {
      e.target.figur.imBild = e.isIntersecting;
      if (e.isIntersecting) baueSzene(e.target.figur);
    });
    if (!wach && alle.some(function (s) { return s.imBild; })) {
      wach = true;
      vorher = performance.now();
      requestAnimationFrame(schleife);
    }
  });

  function starte(wurzel) {
    wurzel.querySelectorAll('[data-figur]').forEach(function (f) { if (!f.figur) richteEin(f); });
    wurzel.querySelectorAll('[data-mitlauf]').forEach(koppleSchritte);
    wurzel.querySelectorAll('[data-pruefung]').forEach(kopplePruefung);
    wurzel.querySelectorAll('[data-film]').forEach(koppleFilm);
  }
  /* Kommen auf dieser Folie noch Punkte? Nicht mehr, wenn die Zeichnung angehalten oder aus dem Bild
     gerollt ist. Wer erst nach dem Ton weiterrollt, liest noch: Dann bleibt die Folie stehen, bis die
     Zeichnung wieder zu sehen ist und ihre Runde beendet. */
  function zeigtNoch(schritt) {
    return alle.some(function (s) { return s.offen && s.laeuft && s.imBild && schritt.contains(s.figure); });
  }
  /* Für Prüfaufnahmen: eine Figur anhalten und auf einen Zeitpunkt stellen. Gerechnet
     wird in kleinen Schritten von null an, weil manche Szenen sich einschwingen. */
  function stelleAuf(figure, zeit, zustand) {
    const s = figure.figur;
    s.laeuft = false;
    if (zustand !== undefined) s.stand.zustand = zustand;
    baueSzene(s);
    for (let t = 0; t < zeit; t += 1 / 30) { s.stand.seit = t; s.zeichne(t, s.stand, 1 / 30); }
    s.zeit = zeit;
    s.stand.seit = zeit;
    s.zeichne(zeit, s.stand, 0);
  }

  return {
    szene: function (name, inhalt) { szenen[name] = inhalt; }, szenen: szenen,
    starte: starte, zeigtNoch: zeigtNoch, stelleAuf: stelleAuf, alle: alle,
    /* Baukasten für die Szenen */
    GRAD: GRAD, BODEN: BODEN, MASS: MASS, PFOTEN: PFOTEN, SITZ: SITZ, PLATZ: PLATZ, GANGART: GANGART, NEUTRAL: NEUTRAL, WEITE_MENSCH: WEITE_MENSCH, wenigBewegung: wenigBewegung,
    rund: rund, mische: mische, grenze: grenze, weich: weich, rest: rest, spur: spur, fenster: fenster,
    el: el, glied: glied, tanne: tanne, gras: gras,
    pose: pose, zwischen: zwischen, verschiebe: verschiebe, gehe: gehe, tritte: tritte,
    baueHund: baueHund, baueHundOben: baueHundOben, stehtOben: stehtOben, gehtOben: gehtOben, bahne: bahne,
    baueHand: baueHand, baueMensch: baueMensch, mitFuessen: mitFuessen, baueMenschOben: baueMenschOben,
    landschaft: landschaft, raum: raum, wieseOben: wieseOben, bodenOben: bodenOben,
    baueMarke: baueMarke, baueKlick: baueKlick, bauePfeil: bauePfeil
  };
})();
