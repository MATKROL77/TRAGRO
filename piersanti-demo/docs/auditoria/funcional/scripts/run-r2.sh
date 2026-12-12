#!/bin/bash
# Ronda 2: corre todas las baterías en serie (un navegador a la vez). Uso: ./run-r2.sh lote1|lote2
cd "$(dirname "$0")"; O=../out/$RONDA; mkdir -p $O
r(){ local n=$1; local t=$2; shift 2; echo "$(date +%T) INICIO $n" >> $O/runner.log; timeout $t node "$@" > $O/$n-stdout.txt 2> $O/$n-progreso.log; echo "$(date +%T) FIN $n rc=$?" >> $O/runner.log; }
if [ "$1" = lote1 ]; then
 r fixes 2400 fixes.cjs; r chunk 600 chunk-r2.cjs; r urls 900 urls.cjs; r storage 900 storage.cjs; r modales 600 modales.cjs
 r pedido 600 pedido.cjs; r menu-mas 300 menu-mas.cjs; r barra 900 barra.cjs; r movil 900 movil.cjs; r a11y 600 a11y.cjs; r robustez 900 robustez.cjs
fi
if [ "$1" = lote2 ]; then r matriz 4200 matriz.cjs; AZAR_N=50 AZAR_OUT=azar-parte1.json r azar 3600 azar.cjs; fi
echo "$(date +%T) LOTE $1 TERMINADO" >> $O/runner.log
