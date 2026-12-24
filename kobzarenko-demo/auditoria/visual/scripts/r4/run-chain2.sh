#!/bin/bash
# Ronda 4: tras la cadena 1, corre el lote 06 (un solo navegador a la vez).
cd /home/user/tragro/kobzarenko-demo/auditoria/visual/scripts/r4
L=../../notas/r4
while ! grep -q FINCHAIN $L/chain.log 2>/dev/null; do sleep 5; done
node r4-vis-06-auger-live.mjs > $L/06-auger-live.log 2>&1; echo "exit $? 06" >> $L/chain.log; echo FINCHAIN2 >> $L/chain.log
