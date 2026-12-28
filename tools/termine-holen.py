#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Holt die Termine aus dem Buchungsportal und schreibt sie fest in die Seiten.

Bis Dezember 2026 stand auf /angebot/ das Buchungsfenster von 123hundeschule als
iframe. Safari sperrte es (jedes iPhone, iPad und der Mac), und davor hing ein
Einwilligungsfenster. Jetzt liest dieses Skript die oeffentlichen Seiten des
Portals und schreibt die Termine als gewoehnliches HTML:

  angebot/index.html  der naechste Termin auf jeder Karte und die ganze Liste
  index.html          "Als Naechstes" mit drei Terminen
  welpenkurs/index.html  die naechsten Termine der Welpengruppe

Geschrieben wird NUR zwischen den Marken <!-- TERMINE:name --> und
<!-- /TERMINE:name -->. Alles andere bleibt Byte fuer Byte, wie es ist.

Sieht das Portal anders aus als erwartet, bricht das Skript ab, bevor es etwas
schreibt: Lieber drei Tage alte Termine als eine kaputte Seite. Der Lauf in
.github/workflows/termine.yml wird dann rot, und GitHub schickt eine Mail.

Was zwischen zwei Laeufen vorbeigeht, blendet assets/gemeinsam.js aus.

  py tools/termine-holen.py               holt und schreibt
  py tools/termine-holen.py --zeigen      holt und zeigt nur, was herauskaeme
  py tools/termine-holen.py --aus ORDNER  liest gespeicherte Seiten statt des Portals
  py tools/termine-holen.py --sichern ORDNER  legt die geholten Seiten dort ab
"""
import argparse
import html
import os
import re
import sys
import time
import unicodedata
import urllib.request
from dataclasses import dataclass, field
from datetime import date, datetime, timedelta

WURZEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORTAL = 'https://adventuredogs.123hundeschule.de'
KENNUNG = 'Mozilla/5.0 (compatible; Terminabruf)'
WHATSAPP = 'https://wa.me/491632652070?text='

# ── Was auf die Seite kommt ─────────────────────────────────────────────────

# Karten auf /angebot/: Name der Marke -> (Quelle, Muster im Titel, Ausschluss, Interesse).
# "Interesse" vervollstaendigt den Satz "Ich interessiere mich fuer ...", falls
# es gerade keinen Termin gibt.
KARTEN = {
    'welpen':        ('gruppen', r'welpe', None, 'die Welpengruppe'),
    'basis':         ('kurse', r'basis', r'fortgeschritten', 'den nächsten Basiskurs'),
    'jagd':          ('kurse', r'jagd|jagen', None, 'den nächsten Kurs zur Jagdkontrolle'),
    'mehrhunde':     ('gruppen', r'mehrhunde', None, 'die Mehrhundehalterstunde'),
    'sozialkontakt': ('gruppen', r'sozialkontakt', None, 'die Sozialkontaktstunde'),
    'socialwalk':    ('gruppen', r'social walk', None, 'den nächsten Social Walk'),
    'training':      ('erziehung', r'', None, 'die nächste Trainingsveranstaltung'),
    'quality':       ('quality', r'', None, 'das nächste Quality Time Event'),
    'trickdog':      ('kurse', r'trick', None, 'den nächsten Trickdog-Kurs'),
}

# Reisen stehen nur in der Liste, nie auf einer Karte oder der Startseite: Dort
# sollen Leute buchen, die Julia schon kennt (Entscheidung vom 22.12.2026).
# Erkannt werden sie auch ohne diese Namen, naemlich an mehreren Tagen am Stueck.
REISEN = r'trail & train|adventure days'

# Setzen einen frueheren Kurs oder ein Gespraech voraus. In der Liste ja, unter
# "Als Naechstes" auf der Startseite nein.
NICHT_FUER_NEUE = r'fortgeschritten|dranbleiber|powerhund'

# Schreibweisen des Portals, die auf der Website anders stehen.
NAMEN = {'Basis Kurs': 'Basiskurs'}

# Gruppen ohne eigene Unterzeile im Portal.
UNTERZEILEN = {
    'Welpengruppe': 'Eingewöhnung, Kontakte und Bindung',
    'Powerhunde': 'Für Hunde mit individuellem Bedarf',
}

TAGE = ['Mo.', 'Di.', 'Mi.', 'Do.', 'Fr.', 'Sa.', 'So.']
TAGE_JEWEILS = ['montags', 'dienstags', 'mittwochs', 'donnerstags', 'freitags', 'samstags', 'sonntags']
MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August',
          'September', 'Oktober', 'November', 'Dezember']
MONATE_KURZ = ['Jan.', 'Feb.', 'März', 'April', 'Mai', 'Juni', 'Juli', 'Aug.', 'Sept.', 'Okt.', 'Nov.', 'Dez.']

PFEIL = ('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" '
         'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7M7 7h10v10"/></svg>')


class Unerwartet(Exception):
    """Das Portal sieht anders aus als gedacht. Es wird nichts geschrieben."""


@dataclass
class Termin:
    beginn: date
    ende: date
    zeit: str = ''          # "16:00–16:45", leer bei Kursen und Reisen
    zustand: str = 'frei'   # frei, warteliste, voll
    am_stueck: bool = False # mehrere Tage hintereinander

    @property
    def bis(self):
        """Fuer data-bis: das Ende des Termins. Kurse und Reisen haben keine Uhrzeit,
        sie stehen bis zum Abend des ersten Tages da."""
        return '%sT%s' % (self.beginn, self.zeit.split('–')[1]) if self.zeit else str(self.beginn)


@dataclass
class Angebot:
    art: str                # kurse, gruppen, veranstaltungen
    titel: str
    link: str
    unterzeile: str = ''
    ort: str = ''
    termine: list = field(default_factory=list)

    @property
    def reise(self):
        return bool(re.search(REISEN, self.titel, re.I)) or any(t.am_stueck for t in self.termine)


# ── Holen ───────────────────────────────────────────────────────────────────

class Quelle:
    """Liefert Portalseiten, wahlweise aus einem Ordner (fuer Tests)."""

    def __init__(self, ordner=None, sichern=None):
        self.ordner, self.sichern, self.anfragen = ordner, sichern, 0

    @staticmethod
    def dateiname(pfad):
        return re.sub(r'[^a-z0-9-]+', '_', pfad.lower()).strip('_') + '.html'

    def seite(self, pfad):
        if self.ordner:
            with open(os.path.join(self.ordner, self.dateiname(pfad)), encoding='utf-8') as f:
                return f.read()
        if self.anfragen:
            time.sleep(1)       # das Portal nicht draengeln
        self.anfragen += 1
        anfrage = urllib.request.Request(PORTAL + pfad, headers={'User-Agent': KENNUNG})
        with urllib.request.urlopen(anfrage, timeout=30) as antwort:
            text = antwort.read().decode('utf-8')
        if self.sichern:
            os.makedirs(self.sichern, exist_ok=True)
            with open(os.path.join(self.sichern, self.dateiname(pfad)), 'w', encoding='utf-8', newline='') as f:
                f.write(text)
        return text


# ── Lesen ───────────────────────────────────────────────────────────────────

DATUM = r'(\d\d)\.(\d\d)\.(\d\d)'
EINZELN = re.compile(DATUM + r' \((?:Mo|Di|Mi|Do|Fr|Sa|So)\.\) von (\d\d:\d\d) bis (\d\d:\d\d) Uhr')
ZEITRAUM = re.compile(DATUM + r' – ' + DATUM + r'(?: \((?:Mo|Di|Mi|Do|Fr|Sa|So)\.\))?')
ZUSTAENDE = {'Ausgebucht': 'voll', 'Warteliste': 'warteliste'}


def zeilen(stueck):
    """Der sichtbare Text eines HTML-Stuecks, zeilenweise."""
    stueck = re.sub(r'(?s)<!--.*?-->|<svg.*?</svg>|<script.*?</script>|<style.*?</style>', '', stueck)
    text = html.unescape(re.sub(r'<[^>]+>', '\n', stueck))
    return [z for z in (re.sub(r'\s+', ' ', z).strip() for z in text.split('\n')) if z]


def tag(tt, mm, jj):
    return date(2000 + int(jj), int(mm), int(tt))


def lies_termin(zeile, zustand='frei'):
    m = EINZELN.fullmatch(zeile)
    if m:
        t = tag(*m.group(1, 2, 3))
        return Termin(t, t, '%s–%s' % m.group(4, 5), zustand)
    m = ZEITRAUM.fullmatch(zeile)
    if m:
        # Mit Wochentag ist es ein Kurs ("jeden Samstag"), ohne sind es Tage am Stueck.
        return Termin(tag(*m.group(1, 2, 3)), tag(*m.group(4, 5, 6)), '', zustand, not zeile.endswith(')'))
    return None


def sauber(text):
    """Ohne Emojis, ohne Versalien, mit den Schreibweisen der Website."""
    text = ''.join(c for c in text if unicodedata.category(c) not in ('So', 'Sk', 'Cs', 'Cf', 'Mn', 'Co'))
    text = re.sub(r'\s+', ' ', text.replace(' • ', ' · ').replace(' - ', ' – ')).strip()
    if len(re.findall(r'\b[A-ZÄÖÜ]{3,}\b', text)) >= 2:
        text = re.sub(r'\b[A-ZÄÖÜ]{3,}\b', lambda m: m.group(0).capitalize(), text)
    for alt, neu in NAMEN.items():
        text = text.replace(alt, neu)
    return text.rstrip('.') if text.count('.') == 1 else text


def lies_liste(seite, art):
    """Die Eintraege einer Listenseite (/kurse, /gruppen, /veranstaltungen)."""
    m = re.search(r'(?s)<ul role="list"[^>]*>(.*?)</ul>', seite)
    if not m:
        raise Unerwartet('/%s: Die Liste fehlt auf der Seite.' % art)
    muster = r'<a href="(%s/%s/\d+-[a-z0-9-]+)"' % (re.escape(PORTAL), art)
    angebote = []
    for stueck in re.split(r'<li>', m.group(1))[1:]:
        link = re.search(muster, stueck)
        if not link:
            raise Unerwartet('/%s: Eintrag ohne Link: %r' % (art, ' '.join(zeilen(stueck))[:80]))
        # Der Titel ist der erste Absatz, Etiketten stehen davor. Ein unbekanntes
        # ("Abgesagt") bricht ab: Frueher waere es als Titel eines freien Termins
        # auf der Website gelandet.
        absatz = re.search(r'<p[\s>]', stueck)
        text = [z for z in zeilen(stueck[absatz.start():]) if not z.startswith('Teilnehmer:innen')] if absatz else []
        if not text:
            raise Unerwartet('/%s: Eintrag ohne Titel (%s)' % (art, link.group(1)))
        etiketten = zeilen(stueck[:absatz.start()])
        for etikett in etiketten:
            if etikett not in ZUSTAENDE:
                raise Unerwartet('/%s: "%s" hat ein unbekanntes Etikett: %r' % (art, text[0], etikett[:80]))
        zustand = ZUSTAENDE[etiketten[-1]] if etiketten else 'frei'
        stellen = [i for i, z in enumerate(text) if lies_termin(z)]
        if art != 'gruppen' and len(stellen) != 1:
            raise Unerwartet('/%s: "%s" hat %d Zeitangaben statt einer.' % (art, text[0], len(stellen)))
        titel = sauber(text[0])
        if not 2 < len(titel) <= 90:
            raise Unerwartet('/%s: seltsamer Titel %r' % (art, text[0][:120]))
        a = Angebot(art, titel, link.group(1))
        if art == 'gruppen':
            rest = text[1:]
            a.unterzeile = sauber(rest[0]) if rest and not re.search(r'Uhr$|^Nach Vereinbarung$|Hundeplatz', rest[0]) else ''
            a.ort = next((z for z in rest if 'Hundeplatz' in z), '')
        else:
            i = stellen[0]
            a.termine = [lies_termin(text[i], zustand)]
            a.unterzeile = sauber(text[1]) if i > 1 else ''
            ort = text[i + 1] if len(text) > i + 1 else ''
            a.ort = '' if ort == 'Nach Vereinbarung' else ort
        a.unterzeile = a.unterzeile or UNTERZEILEN.get(titel, '')
        angebote.append(a)
    return angebote


def lies_gruppentermine(seite, gruppe):
    """Die Termine einer Gruppe aus der Auswahlliste auf ihrer Seite."""
    if gruppe.link.rsplit('/', 1)[1] not in seite:
        raise Unerwartet('Gruppe "%s": Die Seite gehoert nicht dazu.' % gruppe.titel)
    m = re.search(r'(?s)<select[^>]*wire:model="selectedEvent".*?</select>', seite)
    if not m:
        # Ohne Auswahlliste darf auch sonst kein Termin auf der Seite stehen.
        if EINZELN.search(' '.join(zeilen(seite))):
            raise Unerwartet('Gruppe "%s": Termine da, aber keine Auswahlliste.' % gruppe.titel)
        return []
    termine = []
    for stueck in re.findall(r'(?s)<option value="\d+"[^>]*>(.*?)</option>', m.group(0)):
        text = zeilen(stueck)
        t = lies_termin(text[0]) if text else None
        if not t:
            raise Unerwartet('Gruppe "%s": Termin nicht lesbar: %r' % (gruppe.titel, ' '.join(text)[:80]))
        rest = ' '.join(text[1:])
        if 'Warteliste' in rest:
            t.zustand = 'warteliste'
        elif 'Ausgebucht' in rest:
            t.zustand = 'voll'
        elif rest:
            raise Unerwartet('Gruppe "%s": unbekannter Zusatz %r' % (gruppe.titel, rest[:80]))
        termine.append(t)
    return sorted(termine, key=lambda t: (t.beginn, t.zeit))


def hole(quelle, heute):
    daten = {art: lies_liste(quelle.seite('/%s?embed=1' % art), art)
             for art in ('kurse', 'gruppen', 'veranstaltungen')}
    for gruppe in daten['gruppen']:
        gruppe.termine = lies_gruppentermine(quelle.seite(gruppe.link[len(PORTAL):]), gruppe)
    # Julia ordnet Veranstaltungen im Portal ueber Schlagworte zu.
    for name, wort in (('erziehung', 'Erziehung'), ('quality', 'Quality+Time')):
        links = {a.link for a in lies_liste(quelle.seite('/veranstaltungen?embed=1&tag=' + wort), 'veranstaltungen')}
        daten[name] = [a for a in daten['veranstaltungen'] if a.link in links]

    alle = [t for art in ('kurse', 'gruppen', 'veranstaltungen') for a in daten[art] for t in a.termine]
    if len(alle) < 3:
        raise Unerwartet('Nur %d Termine im ganzen Portal. Das ist verdaechtig wenig.' % len(alle))
    for t in alle:
        if not heute - timedelta(days=200) <= t.beginn <= heute + timedelta(days=600) or t.ende < t.beginn:
            raise Unerwartet('Unplausibles Datum: %s bis %s' % (t.beginn, t.ende))
    # Laufende Kurse kann niemand mehr buchen, vergangene Termine erst recht nicht.
    for art in ('kurse', 'gruppen', 'veranstaltungen'):
        for a in daten[art]:
            a.termine = [t for t in a.termine if t.beginn >= heute]
    for name in ('kurse', 'veranstaltungen', 'erziehung', 'quality'):
        daten[name] = sorted((a for a in daten[name] if a.termine), key=lambda a: a.termine[0].beginn)
    return daten


# ── Schreiben ───────────────────────────────────────────────────────────────

def e(text):
    return html.escape(text, quote=True)


def datum(d, wochentag=True):
    return (TAGE[d.weekday()] + ', ' if wochentag else '') + '%d.&nbsp;%s' % (d.day, MONATE[d.month - 1])


def wann(t):
    """"Mi., 30. Dezember, 16:00 Uhr" oder "1. bis 4. April"."""
    if t.am_stueck:
        if t.beginn.month == t.ende.month:
            return '%d. bis %s' % (t.beginn.day, datum(t.ende, False))
        return '%s bis %s' % (datum(t.beginn, False), datum(t.ende, False))
    return datum(t.beginn) + (', %s&nbsp;Uhr' % t.zeit.split('–')[0] if t.zeit else '')


def dauer(t):
    """Die zweite Zeile: Uhrzeit, Kursrhythmus oder letzter Tag."""
    if t.am_stueck:
        return wann(t)
    if t.zeit:
        return t.zeit + '&nbsp;Uhr'
    return '%s bis %s' % (TAGE_JEWEILS[t.beginn.weekday()], datum(t.ende, False))


def kodiert(text):
    return urllib.request.quote(text, safe='')


def fuss(attribute, versteckt, text, knopf):
    """Der untere Rand einer Angebotskarte: links der Termin, rechts der Knopf."""
    return ('<div class="offer-footer"' + attribute + (' hidden' if versteckt else '') + '>\n'
            '            <p class="offer-termin">' + text + '</p>\n'
            '            ' + knopf + '\n'
            '          </div>')


def bescheid(interesse, versteckt):
    """Fuss einer Karte ohne Termin: Nachricht statt Buchung."""
    satz = 'Hallo Julia, ich interessiere mich für %s. Sag mir gern Bescheid, wenn es einen Termin gibt.' % interesse
    return fuss('', versteckt,
                '<span>Gerade kein Termin geplant</span><a href="../kontakt/?interesse=%s#schreiben">Lieber per Formular</a>'
                % kodiert(interesse),
                '<a href="%s" class="btn-book" target="_blank" rel="noopener">Sag mir Bescheid %s</a>'
                % (WHATSAPP + kodiert(satz), PFEIL))


def kartenfuss(a, t, davor_voll, versteckt):
    kurs = a.art == 'kurse'
    if t.zustand == 'frei':
        kopf = 'Nächster freier %s' if davor_voll else 'Nächster %s'
        kopf %= ('Kurs' if davor_voll else 'Kursstart') if kurs else 'Termin'
        knopf = 'Kurs buchen' if kurs else 'Termin buchen'
    else:
        kopf = 'Ausgebucht'
        knopf = WEITER[t.zustand]
    zusatz = e(a.titel) if a.art == 'veranstaltungen' else dauer(t) if kurs else ''
    return fuss(' data-bis="%s"' % t.bis, versteckt,
                '<span>%s</span><strong>%s</strong>%s' % (kopf, wann(t), '<span>%s</span>' % zusatz if zusatz else ''),
                '<a href="%s" class="btn-book">%s %s</a>' % (e(a.link), knopf, PFEIL))


def karte(daten, name):
    quelle, muster, ausser, interesse = KARTEN[name]
    paare = [(t, a) for a in daten[quelle]
             if re.search(muster, a.titel, re.I) and not (ausser and re.search(ausser, a.titel, re.I)) and not a.reise
             for t in a.termine]
    paare.sort(key=lambda p: (p[0].beginn, p[0].zeit))
    frei = [p for p in paare if p[0].zustand == 'frei']
    # Sichtbar ist der erste, die uebrigen rueckt gemeinsam.js nach, wenn er vorbei ist.
    stuecke = []
    for t, a in (frei or paare)[:4]:
        davor_voll = any(v.zustand != 'frei' and v.beginn < t.beginn for v, _ in paare)
        stuecke.append(kartenfuss(a, t, davor_voll, versteckt=bool(stuecke)))
    stuecke.append(bescheid(interesse, versteckt=bool(stuecke)))
    return '<div data-naechster>\n          ' + '\n          '.join(stuecke) + '\n        </div>'


# Was im Portal am Ende auf dem Knopf steht, haengt am Schalter "Warteliste
# aktivieren" des Termins: Mit Warteliste setzt man sich darauf, ohne schickt man
# eine Anfrage. Eine Sackgasse ist keiner der drei Zustaende.
WEITER = {'frei': 'Buchen', 'warteliste': 'Zur Warteliste', 'voll': 'Anfragen'}


def stand(t):
    """Rechts in der Zeile: was mit diesem Termin noch geht."""
    etikett = '' if t.zustand == 'frei' else '<span class="termin-ausgebucht">Ausgebucht</span> '
    return '<span class="termin-stand">%s%s</span>' % (etikett, WEITER[t.zustand])


def stand_kurz(t):
    """Dasselbe fuer die schmalen Zeilen der Gruppentermine."""
    return '<span class="termin-stand">%s</span>' % {'warteliste': 'Warteliste', 'voll': 'Ausgebucht, anfragen'}.get(t.zustand, 'Buchen')


def blatt(t):
    return ('<time class="termin-tag" datetime="%s"><span>%s</span> <b>%d</b> <span>%s</span></time>'
            % (t.beginn, TAGE[t.beginn.weekday()], t.beginn.day, MONATE_KURZ[t.beginn.month - 1]))


def eintrag(a, t):
    nebenbei = [dauer(t)] + ([e(a.ort)] if a.ort else [])
    unter = '' if a.reise or not a.unterzeile else '<span>%s</span>' % e(a.unterzeile)
    return ('            <li data-bis="%s"><a class="termin" href="%s">\n'
            '              %s\n'
            '              <span class="termin-was"><strong>%s</strong><span>%s</span>%s</span>\n'
            '              %s\n'
            '            </a></li>') % (t.bis, e(a.link), blatt(t), e(a.titel), ' · '.join(nebenbei), unter, stand(t))


def gruppe(a):
    kopf = ('            <li class="gruppe">\n'
            '              <a class="gruppe-kopf" href="%s"><span class="termin-was"><strong>%s</strong>%s</span>'
            '<span class="termin-stand">Zur Gruppe</span></a>\n') % (
                e(a.link), e(a.titel), '<span>%s</span>' % e(a.unterzeile) if a.unterzeile else '')
    if not a.termine:
        return kopf + '              <p class="termine-leer">Neue Termine folgen.</p>\n            </li>'
    reihe = '\n'.join('                <li data-bis="%s"><a href="%s"><time datetime="%s">%s</time> <span>%s&nbsp;Uhr</span> %s</a></li>'
                      % (t.bis, e(a.link), t.beginn, datum(t.beginn), t.zeit.split('–')[0], stand_kurz(t))
                      for t in a.termine)
    return kopf + '              <ul class="gruppe-termine">\n' + reihe + '\n              </ul>\n            </li>'


def liste(daten, heute):
    spalten = []
    for art, name in (('kurse', 'Kurse'), ('gruppen', 'Gruppenstunden'), ('veranstaltungen', 'Veranstaltungen')):
        if art == 'gruppen':
            reihen = [gruppe(a) for a in sorted(daten[art], key=lambda a: (not a.termine, a.termine[0].beginn if a.termine else heute))]
        else:
            reihen = [eintrag(a, a.termine[0]) for a in daten[art]]
        inhalt = ('          <ul class="termine-reihe">\n' + '\n'.join(reihen) + '\n          </ul>') if reihen else \
            '          <p class="termine-leer">Gerade ist nichts geplant. Neue Termine folgen.</p>'
        spalten.append('        <div class="termine-spalte" id="termine-%s">\n          <h3>%s</h3>\n%s\n        </div>'
                       % (art, name, inhalt))
    return ('<div class="termine-spalten">\n' + '\n'.join(spalten) + '\n      </div>\n'
            '      <p class="termine-abruf">Stand: <time datetime="%s">%d.&nbsp;%s %d</time>. '
            'Ob gerade noch ein Platz frei ist, siehst du bei der Buchung.</p>'
            % (heute, heute.day, MONATE[heute.month - 1], heute.year))


def naechste(daten):
    """Startseite: je der naechste freie Kurs, die naechste Gruppe, die naechste Veranstaltung."""
    schlitze = []
    for art, name in (('kurse', 'Kurs'), ('gruppen', 'Gruppenstunde'), ('veranstaltungen', 'Veranstaltung')):
        paare = sorted(((t, a) for a in daten[art] if not a.reise and not re.search(NICHT_FUER_NEUE, a.titel, re.I)
                        for t in a.termine if t.zustand == 'frei'), key=lambda p: (p[0].beginn, p[0].zeit))[:4]
        if paare:
            schlitze.append((paare[0][0].beginn, name, paare))
    # Ist gerade alles ausgebucht, bleibt die Stelle leer. Das CSS der Startseite
    # blendet den Abschnitt dann aus.
    schlitze.sort(key=lambda s: s[0])
    aus = []
    for _, name, paare in schlitze:
        karten = []
        for i, (t, a) in enumerate(paare):
            nebenbei = dauer(t) + (' · ' + e(a.ort) if a.ort else '')
            karten.append(
                '        <a class="naechster" data-bis="%s"%s href="%s">\n'
                '          %s\n'
                '          <span class="termin-was"><span class="naechster-art">%s</span><strong>%s</strong><span>%s</span></span>\n'
                '        </a>' % (t.bis, ' hidden' if i else '', e(a.link), blatt(t), name, e(a.titel), nebenbei))
        aus.append('      <div data-naechster>\n' + '\n'.join(karten) + '\n      </div>')
    return '\n'.join(aus)


def gruppentermine(daten, name):
    """Die naechsten Termine einer Gruppe fuer ihre eigene Seite."""
    reihen = ['        <li data-bis="%s"><a class="termin" href="%s">\n'
              '          %s\n'
              '          <span class="termin-was"><strong>%s</strong><span>%s</span></span>\n'
              '          %s\n'
              '        </a></li>' % (t.bis, e(a.link), blatt(t), dauer(t), e(a.titel), stand(t))
              for a in daten['gruppen'] if re.search(KARTEN[name][1], a.titel, re.I) for t in a.termine[:5]]
    if not reihen:
        return '<p class="termine-leer">Gerade ist nichts geplant. Neue Termine folgen.</p>'
    return '<ul class="gruppe-termine welpen-termine">\n' + '\n'.join(reihen) + '\n      </ul>'


def ersetze(text, name, inhalt, einzug):
    muster = re.compile(r'(?s)(<!-- TERMINE:%s -->).*?(<!-- /TERMINE:%s -->)' % (name, name))
    if len(muster.findall(text)) != 1:
        raise Unerwartet('Die Marke TERMINE:%s fehlt oder ist doppelt.' % name)
    inhalt = einzug + inhalt.strip() + '\n' if inhalt.strip() else ''
    return muster.sub(lambda m: m.group(1) + '\n' + inhalt + einzug + m.group(2), text)


def lies_datei(pfad):
    with open(os.path.join(WURZEL, pfad), encoding='utf-8', newline='') as f:
        text = f.read()
    return text.replace('\r\n', '\n'), '\r\n' in text


def schreib_datei(pfad, text, crlf):
    ziel = os.path.join(WURZEL, pfad)
    with open(ziel + '.tmp', 'w', encoding='utf-8', newline='') as f:
        f.write(text.replace('\n', '\r\n') if crlf else text)
    os.replace(ziel + '.tmp', ziel)


def main():
    if hasattr(sys.stdout, 'reconfigure'):
        sys.stdout.reconfigure(encoding='utf-8')
    p = argparse.ArgumentParser(description='Termine aus dem Buchungsportal in die Seiten schreiben.')
    p.add_argument('--zeigen', action='store_true', help='nur anzeigen, nichts schreiben')
    p.add_argument('--aus', metavar='ORDNER', help='gespeicherte Seiten statt des Portals lesen')
    p.add_argument('--sichern', metavar='ORDNER', help='geholte Seiten dort ablegen')
    p.add_argument('--heute', metavar='JJJJ-MM-TT', help='so tun, als waere heute dieser Tag')
    arg = p.parse_args()
    heute = datetime.strptime(arg.heute, '%Y-%m-%d').date() if arg.heute else date.today()

    try:
        daten = hole(Quelle(arg.aus, arg.sichern), heute)
        angebot, crlf_a = lies_datei('angebot/index.html')
        start, crlf_s = lies_datei('index.html')
        welpen, crlf_w = lies_datei('welpenkurs/index.html')
        neu_a = angebot
        for name in KARTEN:
            neu_a = ersetze(neu_a, name, karte(daten, name), '        ')
        neu_a = ersetze(neu_a, 'liste', liste(daten, heute), '      ')
        neu_s = ersetze(start, 'naechste', naechste(daten), '      ')
        neu_w = ersetze(welpen, 'welpenkurs', gruppentermine(daten, 'welpen'), '      ')
    except Unerwartet as fehler:
        print('ABBRUCH, nichts geschrieben: %s' % fehler)
        return 1
    except OSError as fehler:
        print('ABBRUCH, nichts geschrieben: Das Portal war nicht erreichbar (%s).' % fehler)
        return 1

    for art in ('kurse', 'gruppen', 'veranstaltungen'):
        for a in daten[art]:
            print('%-16s %-52s %s' % (art, a.titel[:52] + (' [Reise]' if a.reise else ''), ', '.join(
                '%s%s' % (t.beginn.strftime('%d.%m.'), {'frei': '', 'voll': ' (voll)', 'warteliste': ' (Warteliste)'}[t.zustand])
                for t in a.termine) or 'kein Termin'))
    if arg.zeigen:
        return 0
    for pfad, alt, neu, crlf in (('angebot/index.html', angebot, neu_a, crlf_a), ('index.html', start, neu_s, crlf_s),
                                 ('welpenkurs/index.html', welpen, neu_w, crlf_w)):
        if neu != alt:
            schreib_datei(pfad, neu, crlf)
        print('%s: %s' % (pfad, 'aktualisiert' if neu != alt else 'unveraendert'))
    return 0


if __name__ == '__main__':
    sys.exit(main())
