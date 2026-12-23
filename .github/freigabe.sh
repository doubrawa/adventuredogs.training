#!/bin/bash
# Schaltet die vorbereitete Fassung der Website frei. Wann und warum, steht in
# .github/workflows/freigabe.yml; von dort kommen EREIGNIS, ZEITPLAN und MODUS.
#
#   live    zusammenfuehren, pruefen, auf main pushen, warten bis alles online ist
#   probe   dasselbe ohne Push auf main. Das Schreibrecht zeigt ein leerer Commit
#           auf einem Wegwerfzweig, den Seitenbau ein Neubau des jetzigen Standes.
#
# Geht unterwegs etwas schief, bricht das Skript vor dem Push ab: Die Website
# bleibt dann, wie sie ist, und der Lauf wird rot.
set -euo pipefail

FASSUNG=freigabe-2026-12-24
START=$(date -d '2026-12-24 21:00 +0100' +%s)
ADRESSE=https://adventuredogs.training
NEU='welpenkurs/ alltagstipps/leinenfuehrigkeit/ alltagstipps/rueckruf/ alltagstipps/hundebegegnungen/ alltagstipps/jagen/'
ABLAGE=${RUNNER_TEMP:-$(mktemp -d)}

ist_auf_main() { git cat-file -e origin/main:welpenkurs/index.html 2>/dev/null; }

# Die angehaengte Zahl umgeht den Zwischenspeicher, sonst kaeme bis zu zehn Minuten
# lang noch die alte Antwort.
ist_online() {
  local seite stand alle=0
  for seite in $NEU; do
    stand=$(curl -s -o /dev/null -m 20 -w '%{http_code}' "$ADRESSE/$seite?frei=$RANDOM$RANDOM" || true)
    [ "$stand" = 200 ] || { echo "  noch nicht online: /$seite ($stand)"; alle=1; }
  done
  return $alle
}

hole_fassung() {
  gh release download "$FASSUNG" --repo "$GITHUB_REPOSITORY" --pattern freigabe.bundle --dir "$ABLAGE" --clobber
  git fetch --quiet "$ABLAGE/freigabe.bundle" "+refs/heads/$FASSUNG:refs/heads/$FASSUNG"
}

# Legt die Fassung als einen Commit auf den neuesten Stand von main.
setze_zusammen() {
  local konflikte fremd datei
  git checkout --quiet --force --detach origin/main
  git merge --squash "$FASSUNG" >/dev/null 2>&1 || true
  konflikte=$(git diff --name-only --diff-filter=U)
  fremd=$(grep -v -E '^(sitemap(-images)?\.xml)?$' <<<"$konflikte" || true)
  if [ -n "$fremd" ]; then echo "ABBRUCH, beide Seiten geaendert:"; echo "$fremd"; exit 1; fi
  # Die Sitemaps werden aus den Seiten erzeugt, ein Konflikt darin ist keiner.
  for datei in $konflikte; do git checkout --quiet --theirs -- "$datei"; done
  if grep -q sitemap-images <<<"$konflikte"; then pwsh -NoProfile -File tools/generate-image-sitemap.ps1; fi
  bash tools/generate-sitemap.sh
  git add sitemap.xml sitemap-images.xml
  git cat-file -e :welpenkurs/index.html || { echo "ABBRUCH: Die Fassung ist nicht angekommen."; exit 1; }
  python3 tools/check-site.py
  git commit --quiet -C "$FASSUNG" --date="$(date -R)"
}

veroeffentliche() {
  local versuch
  for versuch in 1 2 3 4 5; do
    git fetch --quiet origin main
    if ist_auf_main; then echo "Steht schon auf main."; return; fi
    [ "$versuch" -gt 1 ] || hole_fassung
    setze_zusammen
    if git push --quiet origin HEAD:refs/heads/main; then echo "Auf main: $(git log -1 --format='%h %s')"; return; fi
    echo "main hat sich inzwischen bewegt, naechster Versuch."
    sleep 5
  done
  echo "ABBRUCH: fuenfmal nicht auf main gekommen."
  exit 1
}

# Ein Push mit dem GITHUB_TOKEN loest keinen Seitenbau aus, deshalb von Hand.
baue_seite() { gh api --method POST "repos/$GITHUB_REPOSITORY/pages/builds" --silent; }

warte_auf_website() {
  local versuch runde
  for versuch in 1 2 3; do
    if ist_online; then echo "Alles online, $(date '+%H:%M:%S') Uhr."; return; fi
    baue_seite || echo "Seitenbau nicht angenommen."
    for runde in $(seq 1 20); do
      sleep 12
      if ist_online >/dev/null; then echo "Alles online, $(date '+%H:%M:%S') Uhr."; return; fi
    done
  done
  ist_online || true
  echo "ABBRUCH: auf main, aber nach drei Seitenbauten nicht online."
  exit 1
}

# Wann die Website zuletzt ausgeliefert wurde. Der Stand aus "pages/builds/latest"
# taugt dafuer nicht: Ueberschneiden sich zwei Bauten, bleibt er auf "errored"
# stehen, obwohl der zweite durchgelaufen ist (23.12.2026).
ausgeliefert() { curl -sI -m 20 "$ADRESSE/?frei=$RANDOM$RANDOM" | tr -d '\r' | sed -n 's/^[Ll]ast-[Mm]odified: //p' || true; }

probe() {
  local leer zweig="probe-${GITHUB_RUN_ID:-lokal}" vorher nachher runde
  git fetch --quiet origin main
  if ist_auf_main; then echo "Steht schon auf main, nichts zu proben."; return; fi
  hole_fassung
  setze_zusammen
  echo "Zusammengefuehrt. Unterschied zur vorbereiteten Fassung:"
  git diff --stat "$FASSUNG" HEAD
  leer=$(git commit-tree 'origin/main^{tree}' -p origin/main -m 'Probe der Freigabe, ohne Aenderung')
  git push --quiet origin "$leer:refs/heads/$zweig"
  git push --quiet origin --delete "$zweig"
  echo "Schreibrecht: ja."
  vorher=$(ausgeliefert)
  baue_seite
  for runde in $(seq 1 20); do
    sleep 12
    nachher=$(ausgeliefert)
    if [ -n "$nachher" ] && [ "$nachher" != "$vorher" ]; then
      echo "Seitenbau: ja, Website neu ausgeliefert ($nachher)."
      return
    fi
  done
  echo "ABBRUCH: Die Website wurde nicht neu ausgeliefert (zuletzt $vorher)."
  exit 1
}

git config user.name  'github-actions[bot]'
git config user.email '41898282+github-actions[bot]@users.noreply.github.com'

jetzt=$(date +%s)
echo "Start $(date '+%d.%m.%Y %H:%M:%S'), Ausloeser $EREIGNIS ${ZEITPLAN:-}"
if [ "$EREIGNIS" = schedule ]; then
  if   [ "$jetzt" -lt $((START - 7200)) ];  then MODUS=probe
  elif [ "$jetzt" -lt $((START + 43200)) ]; then MODUS=live
  else echo "Der Termin ist vorbei, nichts zu tun."; exit 0; fi
  # Drei Laeufe warten gemeinsam auf 21 Uhr. Der erste schaltet frei, die beiden
  # anderen sehen ein paar Minuten spaeter nach und springen notfalls ein.
  case "$ZEITPLAN" in
    '33 19 '*) START=$((START + 240)) ;;
    '48 19 '*) START=$((START + 480)) ;;
  esac
  if [ "$MODUS" = live ] && [ "$jetzt" -lt "$START" ]; then
    echo "Warte bis $(date -d "@$START" '+%H:%M:%S') Uhr."
    sleep $((START - jetzt))
  fi
fi

echo "Modus $MODUS, $(date '+%H:%M:%S') Uhr"
case "$MODUS" in
  live)  veroeffentliche; warte_auf_website ;;
  probe) probe ;;
  *)     echo "Unbekannter Modus: $MODUS"; exit 1 ;;
esac
