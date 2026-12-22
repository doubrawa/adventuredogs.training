/* Einstein bellt: Der Hund im Logo dreht den Kopf zu dir, bellt zweimal, blinzelt
   und dreht zurück. Gezeichnet im Dezember 2026 für die Logo-Animation, im Strich
   und in den Farben des Logos.

   Das SVG liegt deckungsgleich über dem Logobild und rechnet in dessen
   Koordinaten (690,377 × 690,377). Geladen wird die Datei erst, wenn jemand sie
   braucht: beim Tippen aufs Logo in der Fußzeile und auf der 404-Seite.

   belle(ort)               ort umschließt das Logobild und ist position: relative
   belle(ort, { ton })      ton ist ein laufender AudioContext, dann ist er zu hören */

const TON = new URL('wuff.wav', import.meta.url);

/* Zeiten in Sekunden, Dreh- und Angelpunkte in Logo-Koordinaten */
const ZEIT = { schwenk: 0.14, bellt: [0.4, 0.9], blinzelt: 1.45, zurueck: 1.9, ende: 2.1 };
const NACKEN = [466, 272];

const OHR = '<path d="M-14-38C-16-50-24-62-36-66C-46-68-56-62-62-52C-64-48-62-45-58-44C-54-42-50-38-48-32C-47-28-46-24-44-19Z" fill="#1f1608"/><path d="M-19-37C-21-47-27-57-36-60C-44-62-51-58-56-51C-53-50-50-48-47-45C-45-40-44-33-41-24Z" fill="#98562c"/><path d="M-21-36C-24-45-29-52-36-55C-36-47-37-38-37-29Z" fill="#bc8860"/><path d="M-27-55C-35-57-45-55-53-48" fill="none" stroke="#1f1608" stroke-width="3" stroke-linecap="round"/>';

const zeichnung = id => `
<svg class="einstein" viewBox="0 0 690.377 690.377" aria-hidden="true" focusable="false">
  <defs>
    <clipPath id="${id}-ring"><circle cx="345.19" cy="345.19" r="231.96"/></clipPath>
    <clipPath id="${id}-kopf"><path d="M300 100H700V188.2L509.6 315.8L500 311L482 301L458 288L434 276L412 268L404 266L300 266Z"/></clipPath>
  </defs>
  <g class="e-berg" clip-path="url(#${id}-kopf)">
    <path transform="translate(11.598 -.336)" fill="#7697a0" stroke="#7697a0" stroke-width="4" stroke-linejoin="round" d="M395.02 256.99C398.51 250.15 402.93 243.91 408.28 238.28C411.55 234.85 415.6 232.08 420.45 229.98C420.54 229.97 420.52 229.83 420.43 229.84C415.84 229.72 411.66 228.24 407.91 225.39C405.06 223.24 402.42 218.91 407.33 216.81C411.49 215.03 415.85 212.97 420.41 210.64C424.18 208.7 428.28 205.56 432.71 201.21C437.29 196.7 445.78 197.53 451.29 199.9C452.97 200.63 455.49 201.94 458.84 203.83C459.78 204.36 461.07 204.46 462.15 204.4C462.47 204.38 462.79 204.29 463.08 204.14C464.57 203.35 465.96 203.15 467.24 203.53C467.59 203.64 467.83 203.52 467.97 203.19C469.52 199.58 472.13 197.04 475.99 197.02C477.38 197.01 479.81 197.81 483.26 199.41C487.75 201.5 492.23 203.21 496.69 204.54C499.12 205.27 500.2 207.09 499.92 210.01C499.54 213.96 497.51 216.44 493.83 217.46C493.43 217.57 493.36 217.79 493.63 218.11C497.77 223.12 500.88 227.13 501.25 234.01C501.32 235.23 501.42 236.23 501.55 237.01C501.6 237.35 501.79 237.59 502.11 237.73C511.66 241.89 519.66 245.64 526.12 248.98C527.41 249.65 528.79 250.64 530.26 251.97C532.43 253.92 531.84 257.12 531.13 259.4C528.76 266.92 525.39 273.82 518.18 277.37C517.81 277.56 517.74 277.82 517.99 278.16C519.5 280.29 520.52 283.41 521.03 287.51C521.5 291.3 520.37 294.33 517.64 296.59C511.53 301.66 504.96 295.98 502.38 290C502.29 289.8 502.14 289.68 501.93 289.65L489.47 287.92C489.15 287.87 489.07 287.99 489.23 288.27C494.99 298.49 497.93 306.68 497.42 317.41L509.07 309.74Z"/>
    <path fill="#3c636d" d="M392 246.5L472 290.5V340H392Z"/>
  </g>
  <g clip-path="url(#${id}-ring)"><g class="e-vorn">
    <path d="M402 268L414 252L452 262L499 266L503 288L505 318L501 318.5L498 311.5L490 312L484 303.5L474 303L468 295L458 295L452 286.5L442 287L436 278.5L426 280L420 272.5L410 274Z" fill="#ffffff"/><path d="M446 266C453 277 460 285 469 291C460 290 451 284 444 273Z M492 284C496 295 498 305 500 315C495 307 492 297 490 287Z" fill="#1f1608"/><path d="M430 270C436 278 444 284 452 287C444 286 436 281 428 274Z" fill="#f3d8bc"/><path d="M414 250C410 256 406 262 401 271" fill="none" stroke="#1f1608" stroke-width="5.5" stroke-linecap="round"/><path d="M499 263C502 279 504 297 505.5 322" fill="none" stroke="#1f1608" stroke-width="7" stroke-linecap="round"/>
    <g class="e-gesicht">
      <g class="e-ohr-l">${OHR}</g><g class="e-ohr-r"><g transform="scale(-1 1)">${OHR}</g></g>
      <path d="M0-44C-14-44-30-40-38-28C-44-18-46-6-46 2L-53 9L-46 13L-54 22L-46 26L-51 35L-40 38C-34 47-20 56 0 58C20 56 34 47 40 38L51 35L46 26L54 22L46 13L53 9L46 2C46-6 44-18 38-28C30-40 14-44 0-44Z" fill="#1f1608"/><path d="M0-39.5C-13-39.5-27-36-34-25.5C-39.5-16.5-41.5-6-41.5 1.5L-47 8.5L-41.5 12L-48 21L-41.5 24.5L-45.5 32L-37 34.5C-31.5 43-18.5 51.5 0 53.5C18.5 51.5 31.5 43 37 34.5L45.5 32L41.5 24.5L48 21L41.5 12L47 8.5L41.5 1.5C41.5-6 39.5-16.5 34-25.5C27-36 13-39.5 0-39.5Z" fill="#d6ac8c"/><path d="M-6-38C-18-38-30-33-36-22C-40-13-41-1-39 10C-31 8-22 6-13 5C-11-6-9-21-6-38Z M6-38C18-38 30-33 36-22C40-13 41-1 39 10C31 8 22 6 13 5C11-6 9-21 6-38Z" fill="#ac6d40"/><path d="M-10-24C-19-24-28-19-31-10C-32-4-31 3-28 7C-21 5-15 3-11 1Z M10-24C19-24 28-19 31-10C32-4 31 3 28 7C21 5 15 3 11 1Z" fill="#98562c"/><path d="M-4-40C-2-41 2-41 4-40C5-27 6-14 10-4C17 4 22 13 24 26C25 40 17 51 0 53C-17 51-25 40-24 26C-22 13-17 4-10-4C-6-14-5-27-4-40Z" fill="#ffffff"/><path d="M-39 14C-35 22-30 29-25 34C-31 34-37 31-41 27Z M39 14C35 22 30 29 25 34C31 34 37 31 41 27Z" fill="#f3d8bc"/>
      <g class="e-augen"><path d="M-27 0C-24-7-14-8-9-2C-13 5-23 6-27 0Z M27 0C24-7 14-8 9-2C13 5 23 6 27 0Z" fill="#1f1608"/><circle cx="-17" cy="-1.3" r="3.8" fill="#5c361a"/><circle cx="17" cy="-1.3" r="3.8" fill="#5c361a"/><circle cx="-17" cy="-1.3" r="2.2" fill="#1f1608"/><circle cx="17" cy="-1.3" r="2.2" fill="#1f1608"/><circle cx="-15.5" cy="-2.9" r="1.2" fill="#fce9d8"/><circle cx="18.5" cy="-2.9" r="1.2" fill="#fce9d8"/></g>
      <path d="M0 32V37" fill="none" stroke="#1f1608" stroke-width="2.4" stroke-linecap="round"/>
      <g class="e-maul"><path d="M-18 36C-11 41-5 42 0 39C5 42 11 41 18 36C16 46 9 51 0 51C-9 51-16 46-18 36Z" fill="#2a1b0a"/><path d="M-8 44C-7 51-3 55 0 55C3 55 7 51 8 44C4 46-4 46-8 44Z" fill="#98562c"/></g>
      <path d="M-10 22C-10 17 10 17 10 22C10 28 5 32 0 33C-5 32-10 28-10 22Z" fill="#1f1608"/><ellipse cx="-3.5" cy="21" rx="3.4" ry="1.4" fill="#7b614a"/>
    </g>
  </g></g>
</svg>
<span class="einstein-wuff" aria-hidden="true">Wuff!</span>`;

const glatt = u => u < 0 ? 0 : u > 1 ? 1 : u * u * (3 - 2 * u);
/* 0 → 1 → 0 ab t0: hinauf, halten, zurück */
const stoss = (t, t0, hin, halten, her) => glatt((t - t0) / hin) * (1 - glatt((t - t0 - hin - halten) / her));

let zaehler = 0, laut = null;
const ruhig = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function spiele(ton, wann) {
  laut ||= fetch(TON).then(r => r.arrayBuffer()).then(b => ton.decodeAudioData(b));
  return laut.then(klang => () => wann.forEach(s => {
    const q = ton.createBufferSource();
    q.buffer = klang; q.connect(ton.destination); q.start(ton.currentTime + s);
  }));
}

export async function belle(ort, { ton } = {}) {
  if (ort.dataset.bellt) return;
  ort.dataset.bellt = '1';
  /* Bleibt der Ton aus (Datei fehlt, Browser erlaubt ihn nicht), bellt er eben stumm. */
  const los = ton ? await spiele(ton, ZEIT.bellt).catch(() => null) : null;
  const huelle = document.createElement('span');
  huelle.innerHTML = zeichnung('einstein-' + ++zaehler);
  ort.append(huelle);
  const q = s => huelle.querySelector(s);
  const [berg, vorn, gesicht, ohrL, ohrR, augen, maul, wuff] =
    ['.e-berg', '.e-vorn', '.e-gesicht', '.e-ohr-l', '.e-ohr-r', '.e-augen', '.e-maul', '.einstein-wuff'].map(q);

  const bild = (t, bewegt) => {
    /* Der Schwenk: kurz schmaler werden, das liest sich als Drehung um den Nacken */
    const da = bewegt ? glatt(t / ZEIT.schwenk) * (1 - glatt((t - ZEIT.zurueck) / ZEIT.schwenk)) : t < ZEIT.zurueck ? 1 : 0;
    berg.style.opacity = da > 0.35 ? 1 : 0;
    vorn.style.opacity = da;
    vorn.setAttribute('transform', `translate(${NACKEN}) scale(${0.55 + 0.45 * da} 1) translate(${-NACKEN[0]} ${-NACKEN[1]})`);
    const b = Math.max(...ZEIT.bellt.map(s => stoss(t, s, 0.07, 0.06, 0.18))), m = bewegt ? b : 0;
    gesicht.setAttribute('transform', `translate(462 ${240 - 6 * m}) rotate(${8 - 7 * m})`);
    ohrL.setAttribute('transform', `rotate(${-10 * m} -30 -30)`);
    ohrR.setAttribute('transform', `rotate(${10 * m} 30 -30)`);
    maul.setAttribute('transform', `translate(0 36) scale(1 ${1 + 0.6 * b}) translate(0 -36)`);
    augen.setAttribute('transform', `translate(0 -1.3) scale(1 ${1 - 0.9 * (bewegt ? stoss(t, ZEIT.blinzelt, 0.05, 0.03, 0.08) : 0)}) translate(0 1.3)`);
    const w = Math.max(...ZEIT.bellt.map(s => stoss(t, s, 0.07, 0.24, 0.12)));
    wuff.style.opacity = w;
    wuff.style.transform = bewegt ? `scale(${0.7 + 0.3 * w})` : 'none';
  };

  const bewegt = !ruhig();
  los?.();
  await new Promise(fertig => {
    let start;
    const schritt = jetzt => {
      start ??= jetzt;
      const t = (jetzt - start) / 1000;
      if (t >= ZEIT.ende) return fertig();
      bild(t, bewegt);
      requestAnimationFrame(schritt);
    };
    requestAnimationFrame(schritt);
  });
  huelle.remove();
  delete ort.dataset.bellt;
}
