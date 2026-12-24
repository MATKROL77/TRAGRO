#!/bin/bash
# Ronda 4: espera a que termine el lote 01 y corre el resto, de a uno (un solo navegador a la vez).
cd /home/user/tragro/kobzarenko-demo/auditoria/visual/scripts/r4
L=../../notas/r4
while ! grep -q FIN01 $L/01-lona.log; do sleep 5; done
for s in 02-auger 03-hotspots 04-franja 05-extras; do node r4-vis-$s.mjs > $L/$s.log 2>&1; echo "exit $? $s" >> $L/chain.log; done
echo FINCHAIN >> $L/chain.log
