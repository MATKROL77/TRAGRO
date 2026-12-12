#!/bin/bash
cd "$(dirname "$0")"; O=../out/r2
r(){ local n=$1; local t=$2; shift 2; echo "$(date +%T) INICIO $n" >> $O/runner.log; timeout $t node "$@" > $O/$n-stdout.txt 2> $O/$n-progreso.log; echo "$(date +%T) FIN $n rc=$?" >> $O/runner.log; }
r diag 900 diag-r2.cjs; r f004 300 f004-diag.cjs; r resumen-empezar 400 f-resumen-empezar.cjs; r form 200 f-form.cjs
AZAR_N=31 AZAR_SEED=777 AZAR_OUT=azar-parte2.json r azar2 3000 azar.cjs --solo-clics
echo "$(date +%T) LOTE r2b TERMINADO" >> $O/runner.log
