#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Rechnet Fotos in die Sicht eines Hundes um: <name>.webp -> <name>-hund.webp.

Fuer den Alltagstipp /alltagstipps/hundeaugen/. Dort liegen beide Fassungen
deckungsgleich uebereinander, und eine Linie zieht die Grenze dazwischen.
Dazu entstehen aus dem Kopfbild zwei geteilte Bilder (links Mensch, rechts
Hund): das Vorschaubild der Uebersicht und das og:image.

Farbe     Hunde haben zwei Zapfenarten, ihr Farbsehen gleicht dem von
          Menschen mit Rot-Gruen-Blindheit (Neitz u. a. 1989, Siniscalchi
          u. a. 2017). Gerechnet wird mit der Matrix fuer Deuteranopie aus
          Machado u. a. 2009, und zwar in linearem Licht: Auf den
          gespeicherten sRGB-Werten kaemen die Mitteltoene zu dunkel heraus.
Schaerfe  Menschen sehen im Schnitt dreimal so scharf wie Hunde (Lind u. a.
          2017), bleiben also rund zehn Linienpaare je Grad. Wie viele Pixel
          das sind, haengt vom Bildwinkel der Aufnahme ab, deshalb steht er
          bei jedem Bild dabei (Bildbreite in Grad, aus der Brennweite).

Reihenfolge bei einem neuen Kopfbild: Foto als hero-hundeaugen.webp ablegen,
dieses Skript, dann generate-handy-heroes.py.

Idempotent wie generate-thumbs.py: gebaut wird nur, was fehlt oder aelter ist
als seine Quelle. --force erzwingt alles.

  py tools/generate-hundeblick.py [--force]
"""
import math
import os
import sys

from PIL import Image, ImageDraw, ImageFilter, ImageMath

ASSETS = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'assets')
FORCE = '--force' in sys.argv

MATRIX = ((0.367322, 0.860646, -0.227968),
          (0.280085, 0.672501, 0.047413),
          (-0.011820, 0.042940, 0.968881))
LINIENPAARE_JE_GRAD = 10
QUALITAET = 70          # weichgezeichnet, also trotzdem klein

# Foto -> (Bildwinkel in Grad ueber die ganze Bildbreite, Ausgabebreite)
#
# Das Kopfbild kommt kleiner heraus als seine Vorlage: Was die Hundesicht an
# Schaerfe uebrig laesst, passt auch in 1200 px, und es spart die Haelfte. Das
# Seitenverhaeltnis muss gleich bleiben (3 : 2), sonst liegen die beiden
# Fassungen auf der Seite nicht mehr aufeinander.
FOTOS = {
    'hero-hundeaugen': (43.2, 1200),    # 39 mm Kleinbild, quer, davon 86 % der Breite
    'ballwiese': (23.3, 1440),          # 52 mm Kleinbild, hochkant, davon 90 % der Breite
}

# Geteilte Bilder: Ziel -> (Foto, links, oben, breite, Ausgabemass, Speicherart)
GRENZE = 0.615          # dieselbe Stelle wie --x auf der Seite: mitten durch Julias Jacke
GETEILT = {
    'thumb-hundeaugen.webp': ('hero-hundeaugen', 0.34, 0.257, 0.66, (1200, 900), {'format': 'WEBP', 'quality': 56, 'method': 6}),
    'hero-hundeaugen.jpg': ('hero-hundeaugen', 0.20, 0.200, 0.80, (1200, 800), {'format': 'JPEG', 'quality': 82, 'optimize': True}),
}


def zu_linear(kanal):
    return ImageMath.lambda_eval(lambda a: ((a['float'](a['k']) / 255.0 + 0.055) / 1.055) ** 2.4, k=kanal)


def zu_srgb(kanal):
    return ImageMath.lambda_eval(lambda a: a['convert'](a['min'](a['max'](
        (1.055 * a['max'](a['k'], 0.0000001) ** (1 / 2.4) - 0.055) * 255.0 + 0.5, 0), 255), 'L'), k=kanal)


def hundeblick(bild, bildwinkel):
    r, g, b = (zu_linear(k) for k in bild.split())
    kanaele = [zu_srgb(ImageMath.lambda_eval(
        lambda a, z=zeile: a['r'] * z[0] + a['g'] * z[1] + a['b'] * z[2], r=r, g=g, b=b)) for zeile in MATRIX]
    # An der Grenze der Hundeschaerfe sollen noch 5 % Kontrast uebrig sein
    sigma = math.sqrt(math.log(20) / 2) / math.pi / LINIENPAARE_JE_GRAD * bild.width / bildwinkel
    return Image.merge('RGB', kanaele).filter(ImageFilter.GaussianBlur(sigma))


def pfad(name):
    return os.path.join(ASSETS, name)


def aktuell(ziel, *quellen):
    return not FORCE and os.path.exists(pfad(ziel)) and all(
        os.path.getmtime(pfad(ziel)) >= os.path.getmtime(pfad(q)) for q in quellen)


def speichere(bild, ziel, **art):
    # Erst in eine Tempdatei, dann umbenennen: Ein Abbruch mittendrin laesst
    # sonst ein halbes Bild im Ordner liegen.
    bild.save(pfad(ziel) + '.tmp', **art)
    os.replace(pfad(ziel) + '.tmp', pfad(ziel))
    print('  OK   %s: %d KB (%dx%d)' % (ziel, os.path.getsize(pfad(ziel)) / 1024, *bild.size))


def main():
    gebaut = fertig = 0
    for name, (bildwinkel, breite) in FOTOS.items():
        quelle, ziel = name + '.webp', name + '-hund.webp'
        if aktuell(ziel, quelle):
            fertig += 1
            continue
        bild = Image.open(pfad(quelle)).convert('RGB')
        bild = bild.resize((breite, round(bild.height * breite / bild.width)), Image.LANCZOS)
        speichere(hundeblick(bild, bildwinkel), ziel, format='WEBP', quality=QUALITAET, method=6)
        gebaut += 1

    for ziel, (name, links, oben, breite, masse, art) in GETEILT.items():
        quellen = (name + '.webp', name + '-hund.webp')
        if aktuell(ziel, *quellen):
            fertig += 1
            continue
        mensch, hund = (Image.open(pfad(q)).convert('RGB') for q in quellen)
        w, h = mensch.size
        grenze = round(w * GRENZE)
        mensch.paste(hund.resize((w, h), Image.LANCZOS).crop((grenze, 0, w, h)), (grenze, 0))
        strich = max(3, round(w * breite * 0.004))
        ImageDraw.Draw(mensch).rectangle((grenze - strich // 2, 0, grenze - strich // 2 + strich - 1, h), fill='white')
        x, y, b = round(w * links), round(h * oben), round(w * breite)
        speichere(mensch.crop((x, y, x + b, y + round(b * masse[1] / masse[0]))).resize(masse, Image.LANCZOS), ziel, **art)
        gebaut += 1

    print('  %d gebaut, %d aktuell' % (gebaut, fertig))


if __name__ == '__main__':
    main()
