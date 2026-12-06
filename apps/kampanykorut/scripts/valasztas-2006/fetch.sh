#!/bin/sh
# Downloads the 2006 parliamentary election pages from static.valasztas.hu into $1.
set -e
OUT=${1:?usage: fetch.sh <folder>}
BASE=https://static.valasztas.hu/parval2006/outroot
mkdir -p "$OUT/round1" "$OUT/round2"
curl -s "$BASE/vdin1/hu/oevker.htm" | grep -oE 'ejk[0-9]{4}\.htm' | sort -u > "$OUT/districts.txt"
while read -r page; do
  curl -s --retry 3 -o "$OUT/round1/$page" "$BASE/vdin1/hu/$page"
  curl -s -f --retry 3 -o "$OUT/round2/$page" "$BASE/vdin2/hu/$page" || rm -f "$OUT/round2/$page"
done < "$OUT/districts.txt"
# Candidate names: the 2010 first round, in the same districts.
mkdir -p "$OUT/2010"
while read -r page; do
  curl -s --retry 3 -o "$OUT/2010/$page" "https://static.valasztas.hu/dyn/pv10/outroot/vdin1/hu/$page"
done < "$OUT/districts.txt"
for n in $(seq -w 1 20); do
  curl -s --retry 3 -o "$OUT/round1/ljk$n.htm" "$BASE/vdin1/hu/ljk$n.htm"
done
