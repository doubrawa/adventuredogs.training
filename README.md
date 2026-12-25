# Adventure Dogs — Hundeschule Julia Doubrawa

Statische Website der Hundeschule **Adventure Dogs** ([adventuredogs.training](https://adventuredogs.training/)).
Reiner HTML/CSS/JS-Stack, kein Framework, kein Build-Schritt — auf GitHub Pages gehostet.

```
adventuredogs.training/   ← Domain (eigentliche Webseite)
└─ doubrawa.github.io/    ← GitHub-Pages-Backend (CNAME-Mapping)
   └─ doubrawa/adventuredogs.training (dieses Repo)
```

---

## Wer pflegt was?

**Alles in diesem Repo.** Texte, Layout, Bilder, SEO-Infrastruktur — die Dateien hier
sind die Quelle, es gibt keine zweite Fassung woanders.

claude.ai/design wird nur noch **gelegentlich für einzelne Stücke** benutzt. Was daraus
ins Repo übernommen wird, wird im Einzelfall ausdrücklich benannt und von Hand
übertragen. Es gibt **keinen automatisierten Import mehr**, keinen Snapshot zum
Vergleichen und keine Skripte, die einen Export ins Repo überführen.

> Die frühere Pipeline (`.design/`-Snapshots, `_rederive.sh`, `post-import-fixes.sh`,
> `sync-design-icons.sh`, `swap-card-svgs.ps1`) wurde am 08.09.2026 entfernt. Alles,
> was sie nach jedem Import neu aufgesetzt hat, steht längst fest in den Seiten.
> Wer nachsehen will, was sie getan hat: `git log -- tools/post-import-fixes.sh`.

| Bereich | Wo gepflegt? |
|---|---|
| Texte, Layout, Bilder | dieses Repo, direkt in den HTML-Dateien |
| Schriften (`assets/fonts.css` + `assets/fonts/`) | dieses Repo, selbst gehostet |
| SEO (Meta, OpenGraph, JSON-LD, sitemap, robots.txt) | dieses Repo, direkt im `<head>` |
| Hosting / Domain / SSL | GitHub Pages + IONOS (DNS) |

---

## Verzeichnisstruktur

```
.                            Repo-Root = Site-Root (was unter / serviert wird)
├── index.html               Landing Page
├── angebot/index.html       Angebot (Filter über #erziehung, #problem …) und alle Termine
├── ueber-mich/index.html    Julias Geschichte + Fortbildungen
├── alltagstipps/index.html  Hub, dazu 13 Artikel in Unterordnern
├── kontakt/index.html       Kontakt + FAQ + Formspree-Formular
├── impressum/index.html     Impressum + Datenschutzerklärung
├── gebucht/index.html       Danke-Seite nach dem Formular (noindex, nicht in der Sitemap)
├── anamnesebogen/index.html Fragebogen für neue Kunden, Link schickt Julia (noindex, nicht in der Sitemap)
├── 404.html                 Fehlerseite
│
├── assets/
│   ├── *.webp               alles, was im Browser gerendert wird — volle Auflösung
│   ├── hero-*.jpg           dieselben Heroes als JPEG, 1200 px — nur für og:image
│   ├── *-handy.webp         Ausschnitte der Heroes für Handy und Tablet hochkant, dazu einzelne Fotos
│   ├── *-640.webp           kleine Fassungen der Angebotskarten für den Rechner
│   ├── gemeinsam.css        was auf jeder Seite gleich ist: Menü-Umschaltung, Kopfbild am Handy, Terminzeilen, Fußzeile
│   ├── gemeinsam.js         dazu das Verhalten: Menü, vergangene Termine ausblenden
│   ├── logo-144.webp        Nav-Logo (46 px bei bis zu 3× Pixeldichte)
│   ├── favicon-32/64.png    Tab-Icon, apple-touch-icon.png fürs Homescreen
│   ├── logo.png             360 px — publisher.logo im JSON-LD, Druckvorlage
│   ├── logo.svg             Vektorvorlage, wird nicht ausgeliefert
│   ├── fonts.css            @font-face-Deklarationen (selbst gehostet)
│   └── fonts/*.woff2        DM Sans + Playfair Display, drei variable Fonts
│
├── tools/                   Hilfsskripte (siehe unten)
│   ├── pages.tsv            die Seitenliste — einzige Quelle für beide Sitemaps
│   └── hooks/pre-commit     erzeugt die Sitemaps neu und prüft die Seite
│
├── .github/workflows/       termine.yml holt alle drei Tage die Termine
│
├── CNAME                    "adventuredogs.training" — von GitHub auto-verwaltet
├── .nojekyll                Schaltet den Jekyll-Build aus (wir liefern fertiges HTML)
├── robots.txt               Erlaubt Crawling, verweist auf beide Sitemaps
├── sitemap.xml              alle Seiten für Google/Bing
└── sitemap-images.xml       ihre Bilder für die Google-Bildersuche
```

**Achtung:** Wegen `.nojekyll` liefert GitHub Pages das Repo ungefiltert aus. Alles,
was auf `main` landet, ist unter `adventuredogs.training/<pfad>` öffentlich erreichbar —
auch Ordner, die mit einem Punkt beginnen. Es gibt keinen Weg, etwas zu committen,
ohne es zu veröffentlichen. Was nicht online gehört, gehört in `.gitignore`.

---

## Werkzeuge (in `tools/`)

Alle sind idempotent. Die ersten drei ruft der `pre-commit`-Hook selbst auf, der Rest
wird bei Bedarf von Hand gestartet.

### `pages.tsv` — die Seitenliste
Keine Skriptdatei, sondern **die einzige Quelle**, welche Seiten es gibt: URL, Datei,
`changefreq`, Priorität, woher `lastmod` kommt, und ob die Seite in die Bild-Sitemap
gehört. `generate-sitemap.sh`, `generate-image-sitemap.ps1` und `check-site.py` lesen
alle daraus. **Eine neue Seite wird hier eingetragen** — sonst fehlt sie in den
Sitemaps, und `check-site.py` sagt genau das.

### `check-site.py`
Prüft, was sonst niemand prüft, und endet bei Fehlern mit Exit 1:

| Prüfung | worauf |
|---|---|
| Seitenliste | deckt sich `pages.tsv` mit den HTML-Dateien auf der Platte? Seiten mit `noindex` fehlen dort mit Absicht – und dürfen auch nicht drinstehen |
| SEO | hat jede Seite `title`, `description`, `canonical`, `og:title`, `og:image`, `viewport` — und zeigt das canonical auf die eigene URL? |
| Verweise | lösen alle internen `href`/`src`/`srcset` auf existierende Dateien auf? |
| Sitemaps | wohlgeformtes XML, deckungsgleich mit `pages.tsv`, keine toten Bild-URLs |
| Bilder | nichts breiter als 2400 px; nichts, das ein Besucher lädt, schwerer als 700 KB; keine Datei in `assets/`, auf die niemand zeigt; kein ausgetauschtes Kartenbild ohne neue `-640.webp` |
| Seitengewicht | Summe aus HTML, Schriften und allen referenzierten Bildern je Seite |

```bash
py tools/check-site.py
```

### `generate-sitemap.sh`
Schreibt `sitemap.xml` aus `pages.tsv`. `lastmod` kommt aus dem letzten Commit der
jeweiligen Datei; hat sich eine Datei seit `HEAD` geändert, zählt das heutige Datum —
das Skript kann also **vor** dem Commit laufen. Artikel-Detailseiten (Spalte
`lastmod = schema`) nehmen stattdessen das `dateModified` aus ihrem Article-Schema,
damit Umbauten an CSS, Navigation oder Bildformaten das Datum nicht verschieben. Fehlt
es, bricht das Skript ab.

**Artikel inhaltlich überarbeitet?** Dann `dateModified` im JSON-LD auf den Tag setzen
und im Hero „Veröffentlicht · Mai 2026“ durch „Aktualisiert · ‹Monat Jahr›“ ersetzen;
die Sitemap zieht beim Commit von selbst nach. Nur bei echten Textänderungen: Google
vergleicht `lastmod` mit der Seite und ignoriert es für die ganze Website, wenn es sich
als unzuverlässig erweist.

```bash
bash tools/generate-sitemap.sh
```

### `generate-image-sitemap.ps1` (PowerShell)
Schreibt `sitemap-images.xml` neu — alle eindeutigen `/assets/`-Bilder je Seite,
für die Google-Bildersuche. Nimmt die Seiten mit `bilder = ja` aus `pages.tsv`.

### Bildformate: WebP für Besucher, JPEG für Crawler

Seit dem 08.09.2026 ist **alles, was der Browser rendert, WebP** — `<img src>`,
CSS-Hintergründe und Preloads. Das spart rund ein Drittel: 2,7 MB über alle Bilder,
auf der Startseite 285 → 131 KB allein für den Hero.

Die Heroes liegen zusätzlich als **JPEG** daneben, weil `og:image`, `twitter:image`
und das `image`-Feld im JSON-LD darauf zeigen: Social-Crawler gehen mit WebP
unzuverlässig um, und eine fehlende Vorschau beim Teilen wiegt schwerer als ein
paar Kilobyte, die ohnehin kein Besucher lädt.

Bewusst **kein `<picture>`-Fallback**: das würde jedes `<img>` in ein zusätzliches
Element hüllen und CSS-Regeln brechen, die auf direkte Kindelemente zielen. WebP
kann jeder Browser seit Safari 14 (2020).

Ein neues Bild kommt also als JPEG nach `assets/`, wird mit `resize-assets.ps1`
auf Maß gebracht, nach WebP gewandelt und zuletzt mit `resize-og-images.py` auf
og:image-Maß gestutzt; im HTML steht die `.webp`, im `og:image` die `.jpg`.
`check-site.py` merkt es, wenn eins von beidem fehlt.

**Das JPEG ist seit dem 20.09.2026 nicht mehr die große Fassung.** Es lag bis
dahin in voller Hero-Größe herum — bis 2400 × 1602 und 721 KB, über alle
vierzehn zusammen 5,3 MB — obwohl es nur noch die Vorschaukarte beim Teilen
füllt, und die zeigt 1200 px. Jetzt liegen sie bei 1200 px Breite, zusammen
1,9 MB. Der Ausschnitt bleibt unverändert: die Karten schneiden selbst zu, und
jeder Hero-Ausschnitt ist am Motiv gewählt.

Die größte Fassung jedes Bildes ist damit die `.webp`. Darauf zeigt seither
auch `generate-thumbs.py`, und das volle JPEG bleibt über die git-Historie
erreichbar (`git show <commit>:assets/<datei>`).

Jede Seite nennt die Maße zusätzlich als `og:image:width` / `og:image:height`,
damit Facebook und LinkedIn die große Karte aufbauen können, bevor das Bild
geladen ist. `check-site.py` rechnet die beiden Zahlen gegen die Datei nach —
sie können also nicht abdriften.

**Das Logo hat dieselbe Trennung.** Bis zum 08.09.2026 diente `logo.svg` als
Nav-Logo *und* Favicon — 137 KB Vektorgrafik mit 327 Pfaden für eine Darstellung
bei 46 px, mehr Gewicht als das Hero-Bild. Größer als 180 px wird das Logo
nirgends gezeigt, also übernehmen das jetzt `logo-144.webp` (13 KB) und die
PNG-Favicons; zusammen sind es **13 KB statt 137**. Die Vektorvorlage bleibt
liegen, damit man daraus jede Größe neu rastern kann — `check-site.py` weiß
über sie Bescheid und mahnt sie nicht als verwaist an.

### `resize-assets.ps1` (PowerShell)
Schrumpft JPEGs auf web-vernünftige Maße: Heroes max **2400 px** Breite, sonst
**1600 px**, Qualität 82, EXIF gestrippt. Bereits passende Bilder bleiben unangetastet.

Das ist der **Eingangsschritt** — aus diesem Maß entsteht die WebP-Datei, die der
Browser lädt. Das JPEG selbst wird danach von `resize-og-images.py` weiter gestutzt.

```bash
powershell -ExecutionPolicy Bypass -File tools/resize-assets.ps1 -AssetsDir "C:/DATA/Claude/adventuredogs.training/assets"
```

### `resize-og-images.py`
Stutzt die JPEGs, auf die nur noch `og:image`, `twitter:image` oder das
`image`-Feld im JSON-LD zeigt, auf **1200 px** Breite bei Qualität 82 —
Seitenverhältnis unverändert, kein Beschnitt. Wer die Rolle hat, liest das Skript
selbst aus den Seiten: ein JPEG, das irgendwo gerendert wird, kann es gar nicht
erwischen. Idempotent, und `--dry-run` zeigt erst, was passieren würde.

```bash
py tools/resize-og-images.py --dry-run
py tools/resize-og-images.py
```

Läuft **als letzter** der drei Bildschritte, nach `resize-assets.ps1` und nach der
WebP-Wandlung — vorher gäbe es noch keine WebP-Datei, die die volle Auflösung hält.

### `generate-thumbs.py`
Erzeugt `thumb-<slug>.webp` in 800 px Breite aus den Alltagstipps-Heroes (aus den
`.webp`, seit die JPEGs nur noch og:image-Maß haben). Die Karten
auf der Hub-Seite und die „Weiterlesen"-Karten rendern bei rund 400 px — der volle
Hero wäre Verschwendung. Baut nur neu, was älter ist als seine Quelle; `--force`
erzwingt alles.

Dazu die kleinen Fassungen der Angebotskarten, `<name>-640.webp`: Am Rechner sind die
Karten nur 290 bis 500 px breit, die 1080 px braucht ein Handy mit dreifacher
Pixeldichte. Im HTML stehen beide im `srcset`, der Browser wählt. **Kartenbild
ausgetauscht? Dann dieses Skript laufen lassen**, sonst bleibt am Rechner das alte Foto
stehen; `check-site.py` hält den Commit so lange auf.

Löste am 08.09.2026 `generate-thumbs.ps1` ab: System.Drawing, das die
PowerShell-Fassung benutzte, kann kein WebP schreiben.

### `generate-handy-heroes.py`
Schneidet aus den Kopfbildern die Fassungen fürs Handy (`hero-<name>-handy.webp`,
1080 px). Dort und auf hochkant gehaltenen Tablets steht das Foto über dem Text
statt dahinter, und dafür braucht es einen eigenen Ausschnitt: Im breiten Bild wären Julia oder Einstein angeschnitten.
Der Ausschnitt je Bild steht oben im Skript. Neues Kopfbild? Dort eintragen, laufen
lassen, und in der Seite die Zeilen von einer Nachbarseite übernehmen (`preload` für
beide Fassungen, `.hero-bg` in der Media Query). Auch einzelne andere Fotos bekommen
hier ihre Handyfassung, sie stehen im Skript unter `OHNE_HERO`.

### `generate-hundeblick.py`
Rechnet Fotos in die Sicht eines Hundes um (`<name>-hund.webp`), für den Alltagstipp
„Schau mal mit Hundeaugen“: Farben wie bei Rot-Grün-Blindheit, ein Drittel der
menschlichen Schärfe. Dazu das geteilte Vorschaubild und das geteilte `og:image`.
Neues Kopfbild? Als `hero-hundeaugen.webp` ablegen, Bildwinkel im Skript eintragen,
laufen lassen, danach `generate-handy-heroes.py`.

### `termine-holen.py`
Liest die Termine aus dem Buchungsportal (123hundeschule) und schreibt sie als
gewöhnliches HTML in `angebot/index.html` (nächster Termin je Karte, ganze Liste),
`index.html` („Als Nächstes“) und `welpenkurs/index.html` (Termine der Welpengruppe).
Geändert wird **nur**, was zwischen `<!-- TERMINE:name -->` und `<!-- /TERMINE:name -->`
steht. Von Hand Geändertes überlebt dort den nächsten Lauf nicht.

Alle drei Tage läuft es von selbst (`.github/workflows/termine.yml`) und zieht dabei
auch `sitemap.xml` nach. Von Hand geht es auf GitHub unter „Actions“ → „Termine
aktualisieren“ → „Run workflow“ oder lokal:

```bash
py tools/termine-holen.py --zeigen   # nur ansehen
py tools/termine-holen.py            # in die Seiten schreiben
```

- Sieht das Portal anders aus als erwartet, bricht das Skript ab, **bevor** es etwas
  schreibt. Der Lauf auf GitHub wird rot, und es kommt eine Mail. Das gilt auch für ein
  neues Etikett neben „Ausgebucht“ und „Warteliste“: erst in `ZUSTAENDE` eintragen.
- Welche Karte welche Kurse zeigt, steht oben im Skript unter `KARTEN`. Ohne Termin
  zeigt die Karte „Sag mir Bescheid“.
- Reisen („Trail & Train“, „Adventure Days“) erscheinen absichtlich nur in der Liste.
- Preise kommen nicht auf die Website, die stehen nur im Portal.
- Ausgebuchte Termine werden nicht ausgegraut, denn im Portal geht es weiter: Ist beim
  Termin unter „Buchungsoptionen“ der Schalter „Warteliste aktivieren“ an, steht bei uns
  „Zur Warteliste“, sonst „Anfragen“.
- Was zwischen zwei Läufen vorbeigeht, blendet `gemeinsam.js` aus: Termine mit Uhrzeit,
  sobald sie zu Ende sind, Kurse und Reisen nach ihrem ersten Tag.

### `crop-hero.ps1` / `resize-png.ps1` (PowerShell)
Einzelbild-Helfer. `crop-hero.ps1` beschneidet ein JPEG auf ein Seitenverhältnis und
skaliert es; `resize-png.ps1` verkleinert PNGs unter Erhalt des Alphakanals
(Logos, Icons).

### `download-fonts.sh`
Holt die WOFF2-Dateien von Google Fonts nach `assets/fonts/`. Nötig für
DSGVO-konformes Self-Hosting (LG München 2022) — die Seiten binden nie direkt bei
Google ein.

Beide Familien kommen als **variable Fonts**: eine Datei deckt die ganze
Gewichtsachse ab. Deshalb liegen dort nur drei Dateien statt zehn. Bis zum
08.09.2026 lagen dieselben drei Dateien unter zehn Namen im Ordner, und der Browser
lud jede einzeln — 370 KB, von denen 259 KB reine Wiederholung waren. Das Skript
prüft die Annahme bei jedem Lauf: fällt eine Familie nicht mehr auf genau eine
Prüfsumme zusammen, bricht es ab, statt still ein Gewicht für alle auszuliefern.

---

## Änderungen veröffentlichen

Einmalig je Arbeitskopie den Hook aktivieren — `.git/hooks` ist nicht versioniert,
`tools/hooks` schon:

```bash
git config core.hooksPath tools/hooks
```

Danach:

1. Dateien im Repo bearbeiten. Neue Seite? Dann in `tools/pages.tsv` eintragen.
2. Neue oder ausgetauschte Bilder: `powershell -ExecutionPolicy Bypass -File tools/resize-assets.ps1`,
   nach WebP wandeln, dann `py tools/resize-og-images.py`; bei Kopfbildern und
   Angebotskarten danach `py tools/generate-handy-heroes.py` und `py tools/generate-thumbs.py`
3. `git status` — schauen, was wirklich mitgeht.
4. `git add <pfade>` (gezielt; `git add -A` nimmt auch mit, was nur zufällig im Baum liegt)
5. `git commit` — der Hook erzeugt beide Sitemaps neu (waren sie nicht aktuell,
   nimmt er sie mit in den Commit) und lässt `check-site.py` laufen.
   Bricht er ab, sagt er warum. Im Notfall: `git commit --no-verify`.
6. `git pull --rebase`, dann `git push` — GitHub Pages veröffentlicht in ein bis drei
   Minuten. Das `pull` ist nötig, weil der Terminlauf alle drei Tage selbst nach `main`
   schreibt.

Ohne Hook (oder zur Kontrolle zwischendurch) sind es dieselben drei Aufrufe von Hand:

```bash
bash tools/generate-sitemap.sh && powershell -ExecutionPolicy Bypass -File tools/generate-image-sitemap.ps1 && py tools/check-site.py
```

Kommt etwas aus claude.ai/design dazu, wird der betreffende Ausschnitt von Hand
übernommen — Farben aus den `:root`-Variablen, Schriften aus `assets/fonts.css`,
Klassen aus dem Bestand. Details dazu in [CLAUDE.md](CLAUDE.md).

---

## Hosting

- **DNS**: bei IONOS (Domain-Registrar). 4× A + 4× AAAA für Apex zeigen auf GitHub-Pages-IPs (185.199.108-111.153 + 2606:50c0:8000-8003::153). 1× CNAME für `www` zeigt auf `doubrawa.github.io`.
- **Mail-Records (MX, SPF TXT, DKIM CNAMEs, DMARC)** liegen unangerührt bei IONOS — `julia@adventuredogs.training` läuft weiter über IONOS.
- **GitHub Pages** liefert die statischen Files aus, kostenlos. SSL-Zertifikat
  automatisch über Let's Encrypt — verlängert sich von selbst.
- **Custom Domain** in Repo-Settings → Pages → adventuredogs.training (verifiziert via DNS).

---

## Formulare

Beide Formulare laufen über **[Formspree](https://formspree.io)** mit derselben
Form-ID `xaqvnvzq`: das Kontaktformular auf `/kontakt/` und der Anamnesebogen auf
`/anamnesebogen/`. Submissions gehen per HTTP POST an `https://formspree.io/f/xaqvnvzq`
und werden von dort an die im Formspree-Dashboard hinterlegte E-Mail weitergeleitet.

Free-Tier: 50 Einreichungen/Monat, für beide Formulare zusammen – bei rund fünf
Anamnesebögen im Monat reicht das. Bot-Schutz via Honeypot-Field (`_gotcha`).

**Der Anamnesebogen** löste im September 2026 ein Google-Formular ab, das per Add-on
eine Mail schickte. Was bei Formspree ankommt, baut das Skript am Seitenende selbst
zusammen: je Frage ein Feld, benannt nach dem Fragetext, in der Reihenfolge des
Bogens – Formspree listet die Felder in der Mail genau so auf. Geprüft am
27.09.2026 mit einem Testbogen („Manfred Mustermann (TEST)“): Die Mail kommt an,
mit Betreff, Umlauten und Reihenfolge. Fehlt einmal eine Mail, zuerst im
Spamordner des Formspree-Kontos nachsehen. Wer eine Frage umformuliert, ändert damit auch ihre
Zeile in der Mail; eine zweite Liste gibt es nicht. Eine neue Frage ist ein
weiterer `.frage`-Block mit einem `.frage-kopf`, das Skript nimmt ihn von selbst mit.

**Eine Gesamttabelle wie beim Google-Formular gibt es nicht mehr.** Formspree Free
zeigt Einsendungen nur 30 Tage lang und exportiert nicht; Export und API gibt es erst
ab dem Tarif Personal (10 $/Monat). Das Archiv sind die Mails in Julias Postfach. Die
alten Antworten bis September 2026 bleiben im Google-Formular.

Zwei Feldnamen sind fest, weil Formspree sie auswertet: `subject` wird zum Betreff
(„Anamnesebogen: Name mit Hund“), `email` zur Antwortadresse – „Antworten“ in der
Mail geht damit direkt an den Kunden.

Bei Form-ID-Wechsel: im `action`-Attribut beider Seiten ändern.

---

## Was Search Engines erfahren

- `robots.txt` erlaubt alles, verweist auf beide Sitemaps.
- `sitemap.xml` listet alle Seiten aus `tools/pages.tsv` mit Prioritäten,
  `sitemap-images.xml` die Bilder dazu.
- LocalBusiness-JSON-LD auf der Landing → Telefon + E-Mail + Service-Area
  (Krumbach, Landkreis Günzburg, Schwaben/Bayern).
- Bei Inhalts-Updates: in Google Search Console URL-Inspection → „Indexierung
  beantragen" pusht das Update zu Google.

---

## Bei Problemen — was zuerst checken?

| Problem | Erste Diagnose |
|---|---|
| Seite zeigt alte WordPress-Inhalte | Lokaler DNS-Cache. `ipconfig /flushdns` oder Mobilfunk-Test. |
| HTTPS-Fehler nach Domain-Änderung | Let's-Encrypt-Provisioning kann 5-30 Min dauern; in GitHub Pages Settings „Remove + Re-Add" der Custom Domain triggert frisch. |
| Bild fehlt oder ist riesig | Liegt es in `assets/`? Ist der Pfad relativ korrekt (Unterseiten brauchen `../assets/…`)? Danach `resize-assets.ps1`. |
| Konflikt in `sitemap.xml` beim `git pull --rebase` | Der Terminlauf war schneller. `bash tools/generate-sitemap.sh`, `git add sitemap.xml`, `git rebase --continue`. |
| Sitemap-Datum stimmt nicht | `bash tools/generate-sitemap.sh` — es leitet `lastmod` aus git ab, bei Artikeln aus `dateModified` der Seite. |
| Form-Mails kommen nicht an | Erste Formspree-Verifizierungs-Mail evtl. übersehen → Formspree-Dashboard prüfen. |
| Termine auf der Seite sind veraltet | Unter den Terminen steht der Stand. Auf GitHub unter „Actions“ → „Termine aktualisieren“ nachsehen: Ist der letzte Lauf rot, steht die Ursache im Protokoll. |
| Google indexiert eine Seite nicht | URL-Inspection in Search Console → „Live test" + „Indexierung beantragen". Kann 1-3 Tage dauern. |

---

## Lizenz

Alle Rechte vorbehalten, siehe [LICENSE](LICENSE). Das Repo ist nur öffentlich,
weil GitHub Pages ohne GitHub Pro nicht aus privaten Repos ausliefert —
einsehbar heißt nicht frei verwendbar. Das gilt für den Code ebenso wie für
Texte, Fotos, Logos und PDFs.

Ausgenommen sind die Schriften in `assets/fonts/`: DM Sans und Playfair Display
stehen unter der SIL Open Font License 1.1, und die verlangt, dass Copyright
und Lizenztext mitgeliefert werden – dafür liegt dort `OFL.txt`. Kommt eine
weitere Schrift dazu, gehört ihre Copyright-Zeile oben in `OFL.txt` (sie steht
im `name`-Eintrag 0 der Schriftdatei).
