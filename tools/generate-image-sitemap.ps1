# ACHTUNG: keine Sonderzeichen in Zeichenketten. Die .ps1-Dateien haben
# kein BOM, PowerShell 5.1 liest sie als ANSI, und ein UTF-8-Geviertstrich
# zerfaellt dabei in ein typografisches Anfuehrungszeichen, das das String-
# Literal vorzeitig beendet. In Kommentaren ist es harmlos.
#
# Generate a separate image sitemap (sitemap-images.xml) that lists
# all unique /assets/ image references per page. Google uses this for
# Image Search indexing — separate from the regular URL sitemap so
# the two concerns stay clean.
#
# Strategy: walk the URL list (same as sitemap.xml), for each HTML
# file scan all <img src=...> and url(...) references that point to
# /assets/, dedupe per-page, emit <image:image> children.
#
# Idempotent: always regenerates from current HTML.

[CmdletBinding()]
param(
    [string]$RepoRoot,
    [string]$SiteBase = 'https://adventuredogs.training',
    [string]$OutFile  = $null
)


# ACHTUNG, in PowerShell 5.1 nachgemessen: sobald [CmdletBinding()] gesetzt
# ist, ist $PSScriptRoot in den Vorgabewerten des param()-Blocks LEER. Der
# Vorgabewert fiel dadurch auf einen Pfad ohne Laufwerk zurueck und loeste
# zum Laufwerksstamm auf (C:\assets statt <repo>\assets); das Skript brach mit
# "Pfad kann nicht gefunden werden" ab, sobald man es ohne expliziten Pfad
# aufrief. Deshalb steht der Vorgabewert jetzt hier im Rumpf, wo
# $PSScriptRoot gefuellt ist.
if (-not $RepoRoot) { $RepoRoot = Join-Path $PSScriptRoot '..' }
$RepoRoot = (Resolve-Path $RepoRoot -ErrorAction Stop).Path
if (-not $OutFile) { $OutFile = Join-Path $RepoRoot 'sitemap-images.xml' }

# Die Seitenliste kommt aus tools/pages.tsv — derselben Quelle, aus der auch
# generate-sitemap.sh und check-site.sh lesen. Frueher stand sie hier ein
# zweites Mal, von Hand gepflegt und in einer anderen Sprache; wer eine neue
# Seite nur in einem der beiden Skripte eintrug, verlor sie stillschweigend
# in der jeweils anderen Sitemap.
$pagesFile = Join-Path $RepoRoot 'tools/pages.tsv'
if (-not (Test-Path $pagesFile)) { throw "tools/pages.tsv fehlt - ohne die Seitenliste laeuft hier nichts." }

$urls = @()
foreach ($line in [System.IO.File]::ReadAllLines($pagesFile)) {
    if ($line -match '^\s*#' -or $line -match '^\s*$') { continue }
    $c = $line -split "`t"
    if ($c.Count -lt 6) { throw "pages.tsv: Zeile hat $($c.Count) statt 6 Tab-Spalten: $line" }
    # Spalte 6 sagt, ob die Seite in die Bild-Sitemap gehoert.
    if ($c[5].Trim() -ne 'ja') { continue }
    $urls += @{ url = $c[0]; file = $c[1] }
}
if ($urls.Count -eq 0) { throw "pages.tsv enthaelt keine Seite mit bilder=ja." }

# Zeilen sammeln und erst beim Schreiben verbinden, damit das Zeilenende an
# genau einer Stelle steht. Bis zum 24.09.2026 baute hier ein StringBuilder die
# Datei, halb mit AppendLine (unter Windows CRLF), halb mit AppendFormat und
# "`n" (LF). Ein Checkout legt die Sitemap dagegen einheitlich ab, also wich die
# Dateigroesse nach jedem Lauf vom Index ab, und Git meldete sie als geaendert,
# obwohl `git diff` leer war. Warum das den naechsten Rebase blockiert, steht
# in tools/hooks/pre-commit.
$lines = [System.Collections.Generic.List[string]]::new()
$lines.Add('<?xml version="1.0" encoding="UTF-8"?>')
$lines.Add('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"')
$lines.Add('        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">')

$totalImages = 0
$pagesWithImages = 0

foreach ($u in $urls) {
    $path = Join-Path $RepoRoot $u.file
    if (-not (Test-Path $path)) {
        # Frueher: stilles `continue`. Eine umbenannte Seite fiel damit
        # lautlos aus der Bild-Sitemap, waehrend die Schlusszeile weiter
        # "N Seiten, M Bilder" meldete und gesund aussah.
        throw "$($u.file) aus pages.tsv existiert nicht - sitemap-images.xml nicht angefasst."
    }
    $html = [System.IO.File]::ReadAllText($path)

    # Sammle alle Asset-Refs auf dieser Seite
    $assets = @{}
    $srcMatches = [regex]::Matches($html, 'src="[^"]*assets/([^"]+)"')
    foreach ($m in $srcMatches) {
        $name = $m.Groups[1].Value
        # Logo, Favicons und Apple-Touch-Icon ausblenden — sind nicht primärer Bildkontent
        # Das Muster hiess bis zum 08.09.2026 '^logo\.' und deckte damit nur
        # logo.png und logo.svg ab. Seit das Nav-Logo logo-144.webp heisst,
        # rutschte es in die Bild-Sitemap - Bedienelemente gehoeren dort aber
        # nicht hin, die Bildersuche will Inhaltsbilder.
        if ($name -match '^(logo|favicon|apple-touch)') { continue }
        # src= steht auch an Skripten: nur Bilddateien aufnehmen.
        if ($name -notmatch '\.(webp|jpe?g|png|gif|svg)$') { continue }
        # Handy-Ausschnitte der Kopfbilder: fuer Google dasselbe Motiv noch einmal.
        if ($name -match '-handy\.webp$') { continue }
        $assets[$name] = $true
    }
    $urlMatches = [regex]::Matches($html, "url\([`"']?[^)]*assets/([^)`"']+)[`"']?\)")
    foreach ($m in $urlMatches) {
        $name = $m.Groups[1].Value
        if ($name -match '\.css$' -or $name -match '\.woff') { continue }
        if ($name -match '^(logo|favicon|apple-touch)') { continue }
        # src= steht auch an Skripten: nur Bilddateien aufnehmen.
        if ($name -notmatch '\.(webp|jpe?g|png|gif|svg)$') { continue }
        # Handy-Ausschnitte der Kopfbilder: fuer Google dasselbe Motiv noch einmal.
        if ($name -match '-handy\.webp$') { continue }
        $assets[$name] = $true
    }

    if ($assets.Count -eq 0) { continue }

    $lines.Add('  <url>')
    $lines.Add("    <loc>$SiteBase$($u.url)</loc>")
    foreach ($name in ($assets.Keys | Sort-Object)) {
        $lines.Add('    <image:image>')
        $lines.Add("      <image:loc>$SiteBase/assets/$name</image:loc>")
        $lines.Add('    </image:image>')
        $totalImages++
    }
    $lines.Add('  </url>')
    $pagesWithImages++
}

$lines.Add('</urlset>')

# LF, nicht [Environment]::NewLine - so legt auch der Checkout die Datei ab
# (.gitattributes: sitemap-images.xml eol=lf).
$xml = ($lines -join "`n") + "`n"
[System.IO.File]::WriteAllText($OutFile, $xml, [System.Text.UTF8Encoding]::new($false))

Write-Host ("Image sitemap: {0} images across {1} pages -> {2}" -f `
    $totalImages, $pagesWithImages, (Split-Path -Leaf $OutFile))
