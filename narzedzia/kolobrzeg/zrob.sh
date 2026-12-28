#!/bin/bash
# Makieta Kołobrzegu: wszystkie kroki. ./zrob.sh <katalog z danymi> <katalog wyjściowy> <python> <straight-skeleton/dist/index.js> [kroki, np. "podloze budynki swiatlo daleko"]
D=$1; W=$2; P=$3; SK=$4; K=${5:-"dane podloze budynki swiatlo daleko okolica ruch"}; T=$(cd "$(dirname "$0")" && pwd); export MIASTO=kolobrzeg KOL=$D
[[ $K == *dane* ]] && $P $T/dane.py $D
for i in 0 1 2 3; do (
  export ARK=$i; [ $i = 0 ] && w=$W || w=$W/$i; mkdir -p $w; { r=0
  [[ $K == *podloze* ]] && { $P $T/podloze.py $D || r=1; }
  [[ $K == *budynki* ]] && { node $T/budynki.mjs $D/a$i $w/bryly.bin $SK $i || r=2; }
  [[ $K == *swiatlo* ]] && { $P $T/../makieta/swiatlo.py $D/a$i $w || r=3; }
  [[ $K == *daleko* ]] && { $P $T/../makieta/daleko.py $D/a$i $w || r=4; }; echo "arkusz $i koniec, błąd: $r"; } > $D/log$i.txt 2>&1 ) & done; wait
tail -qn 1 $D/log?.txt
[[ $K == *okolica* ]] && $P $T/okolica.py $D $W; [[ $K == *ruch* ]] && $P $T/ruch.py $D $W
# do repozytorium: pliki binarne spakowane (rozpakowuje je przeglądarka)
if [ -n "$6" ]; then for k in . 1 2 3; do mkdir -p $6/$k; cp $W/$k/*.webp $6/$k/; for f in $W/$k/*.bin $W/$k/plan.json; do gzip -9nc $f > $6/$k/$(basename $f).gz; done; done; cp $W/obrys.json $6/; fi
# spacer: ścianki krawężników, mapa chodzenia, sieć chodników (działają na plikach w repozytorium)
if [ -n "$6" ]; then for i in 0 1 2 3; do $P $T/krawezniki.py $D $6 $i & done; wait; for i in 0 1 2 3; do $P $T/chod.py $D $6 $i & done; wait; $P $T/piesi.py $D $6; fi
# szczegóły z bliska: złączenia arkuszy (raz na świeżych mapach światła), zasłanianie, zieleń, miejsca
if [ -n "$6" ]; then [[ $K == *swiatlo* ]] && $P $T/szwy.py $6 && $P $T/brzeg.py $6; $P $T/bliskie.py $D $6; fi
