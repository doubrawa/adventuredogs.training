#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Erzeugt die Handyfassungen der Kopfbilder: hero-<name>-handy.webp.
Einige andere Fotos laufen mit, siehe OHNE_HERO.

Am Handy und auf hochkant gehaltenen Tablets steht das Foto ueber dem Text
statt dahinter (siehe assets/gemeinsam.css). Dafuer braucht es einen eigenen Ausschnitt: Im breiten
Bild stehen Julia und Einstein nebeneinander oder weit unten, am Handy war
davon je nach Seite nur ein halbes Gesicht zu sehen. Und es spart Gewicht:
Handys luden bis dahin dieselben 100 bis 500 KB wie ein 2560er-Schirm.

Jeder Eintrag nennt den Ausschnitt in Bruchteilen des Originals: linke Kante,
obere Kante, Breite. Die Hoehe ergibt sich aus dem Seitenverhaeltnis, das die
Kopfzeile am Handy zeigt. Oben bleibt Luft, weil dort Logo und Menue liegen.

Die Startseite ist eine Ausnahme: Ihr Bild ist ein <img>, der Ausschnitt
entsteht dort ueber object-position. Sie bekommt das ganze Bild, nur kleiner,
und waehlt es ueber srcset. Auch Alleinbleiben hat ein <img> mit srcset, dort
aber mit eigenem Ausschnitt wie die uebrigen Seiten.

Idempotent wie generate-thumbs.py: gebaut wird nur, was fehlt oder aelter ist
als seine Quelle. --force erzwingt alles.

  py tools/generate-handy-heroes.py [--force]
"""
import os
import sys

from PIL import Image

ASSETS = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'assets')
FORCE = '--force' in sys.argv

BREITE = 1080          # 390 px Handybreite bei knapp dreifacher Pixeldichte
VERHAELTNIS = 1080 / 950
QUALITAET = 74

# name: (links, oben, breite[, qualitaet, ausgabebreite])
AUSSCHNITTE = {
    'angebot':             (0.30, 0.17, 0.62),
    'ueber-mich':          (0.16, 0.06, 0.70),
    'kontakt':             (0.30, 0.00, 0.52),
    'alltagstipps':        (0.22, 0.09, 0.62),
    'gebucht':             (0.02, 0.00, 0.619),
    'welpenzeit':          (0.30, 0.04, 0.62),
    # Feuerwerk: tausende feine Striche. Kleiner und staerker komprimiert,
    # sonst waere die Handyfassung schwerer als manches grosse Kopfbild.
    'silvester':           (0.18, 0.00, 0.64, 58, 900),
    'urlaub':              (0.10, 0.00, 0.64),
    'winter':              (0.13, 0.02, 0.60),
    'alleinbleiben':       (0.00, 0.10, 0.70),
    'tierphysiotherapie':  (0.34, 0.00, 0.509),
    'ernaehrung':          (0.03, 0.00, 0.74),
    'hund-entlaufen':      (0.22, 0.08, 0.62),
    'welpenkurs':          (0.42, 0.10, 0.56),
    'leinenfuehrigkeit':   (0.285, 0.03, 0.62),
    'rueckruf':            (0.02, 0.00, 0.97),
    'hundebegegnungen':    (0.34, 0.14, 0.62),
    'jagen':               (0.27, 0.03, 0.73, 66),
    # Zwei deckungsgleiche Fassungen, Mensch und Hund (generate-hundeblick.py):
    # gleicher Ausschnitt, sonst passt die Grenze auf der Seite nicht mehr.
    # Birkenlaub: staerker komprimiert, bei q74 waeren es ueber 250 KB.
    # Am Handy laden beide, deshalb auch kleiner als die uebrigen.
    'hundeaugen':          (0.30, 0.08, 0.70, 34, 828),
    'hundeaugen-hund':     (0.30, 0.08, 0.70, 70, 560),
    # Kein Kopfbild, sondern das Foto weiter unten auf "Ueber mich": Der Kasten ist am
    # Handy hochkant und zeigt nur die Mitte.
    'ueber-mich-vision':   (0.1525, 0.00, 0.695, 66, 860),
}

# Namen, vor denen kein "hero-" steht.
OHNE_HERO = {'ueber-mich-vision', 'ballwiese', 'ballwiese-hund', 'thumb-hundeaugen'}

# Quelle, wenn es nicht das Kopfbild selbst ist: Das breite Bild zeigt nur Einstein
# und die Leine, am Handy ist Platz fuer Julia ganz.
QUELLE = {'leinenfuehrigkeit': 'julia-einstein-leine.webp'}

# Ganzes Bild, nur kleiner: name -> (Breite, Qualitaet). Das Startbild ist am Handy
# rund 470 px breit zu sehen (links und rechts abgeschnitten), mal dreifache Pixeldichte.
# Die Ballwiese steht im Hundeaugen-Artikel gleich unter dem Kopfbild und wuerde in
# voller Groesse mit ihm um die Leitung konkurrieren. Dasselbe gilt fuer die breite Karte
# "Neu" auf der Uebersicht der Alltagstipps.
GANZ = {'landing': (1400, QUALITAET), 'ballwiese': (840, 60), 'ballwiese-hund': (840, 70), 'thumb-hundeaugen': (840, 56)}

gebaut = aktuell = fehlend = 0

for name, (links, oben, breite, *extra) in [*AUSSCHNITTE.items(), *((n, (0, 0, 1)) for n in GANZ)]:
    stamm = name if name in OHNE_HERO else 'hero-' + name
    quelle = os.path.join(ASSETS, QUELLE.get(name, stamm + '.webp'))
    ziel = os.path.join(ASSETS, stamm + '-handy.webp')
    qualitaet, ausgabe = (*extra, *(QUALITAET, BREITE)[len(extra):])

    if not os.path.exists(quelle):
        print('  fehlt (Quelle): %s' % os.path.basename(quelle))
        fehlend += 1
        continue
    if not FORCE and os.path.exists(ziel) and os.path.getmtime(ziel) >= os.path.getmtime(quelle):
        aktuell += 1
        continue

    im = Image.open(quelle).convert('RGB')
    w, h = im.size
    bw = min(round(w * breite), w)
    bh = min(round(bw / VERHAELTNIS), h)
    if name in GANZ:
        (ausgabe, qualitaet), bh = GANZ[name], h
    x = min(round(w * links), w - bw)
    y = min(round(h * oben), h - bh)
    im = im.crop((x, y, x + bw, y + bh))
    if bw > ausgabe:        # nie hochrechnen
        im = im.resize((ausgabe, round(bh * ausgabe / bw)), Image.LANCZOS)

    # Erst in eine Tempdatei, dann umbenennen: Ein Abbruch mittendrin laesst
    # sonst ein halbes Bild im Ordner liegen.
    tmp = ziel + '.tmp'
    im.save(tmp, 'WEBP', quality=qualitaet, method=6)
    os.replace(tmp, ziel)
    gebaut += 1
    print('  OK   %s-handy.webp: %d KB (%dx%d) aus %d KB'
          % (stamm, os.path.getsize(ziel) / 1024, im.width, im.height, os.path.getsize(quelle) / 1024))

print('  %d gebaut, %d aktuell, %d fehlend' % (gebaut, aktuell, fehlend))
sys.exit(1 if fehlend else 0)
