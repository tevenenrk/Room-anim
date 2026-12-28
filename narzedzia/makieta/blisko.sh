#!/bin/bash
# Makieta Prenzlau: wszystko, co widać z chodnika (po krokach z README; dane w <katalog>/a0…a3 i *.parquet całego obszaru). bash blisko.sh <katalog z danymi> <assets/makieta>
# Kroki krawężników, szwów i bruku dopisują się do gotowych plików, więc puszcza się je raz na świeżo policzonej makiecie. Pliki binarne muszą być już spakowane (gzip -9n).
set -e; cd "$(dirname "$0")"; export MIASTO=prenzlau KOL=$1; A=$(realpath "$2"); K=../kolobrzeg
for i in 0 1 2 3; do (cd $K; python3 krawezniki.py "$KOL" "$A" $i) & done; wait
python3 ludziki.py "$KOL"; for i in 0 1 2 3; do (cd $K; python3 chod.py "$KOL" "$A" $i) & done; wait
(cd $K; python3 piesi.py "$KOL" "$A"; python3 bliskie.py "$KOL" "$A"); python3 $K/szwy.py "$A"; python3 bruk.py "$KOL" "$A"
node trasa.mjs "$A"; python3 szyldy.py "$KOL" "$A"
