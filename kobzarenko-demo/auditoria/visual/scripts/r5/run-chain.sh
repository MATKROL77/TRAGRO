#!/bin/bash
# Ronda 5: espera el lote 01 y corre el resto de a uno (un solo navegador mío a la vez).
cd /home/user/tragro/kobzarenko-demo/auditoria/visual/scripts/r5
L=../../notas/r5
while ! grep -q FIN01 $L/01-puntos-cotas.log; do sleep 5; done
for s in 02-camara 03-celular-regresion; do node r5-vis-$s.mjs > $L/$s.log 2>&1; echo "exit $? $s" >> $L/chain.log; done
echo FINCHAIN >> $L/chain.log
