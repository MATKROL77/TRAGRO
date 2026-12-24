#!/bin/bash
cd /home/user/tragro/kobzarenko-demo/auditoria/visual/scripts/r4
L=../../notas/r4
while ! grep -q FINCHAIN3 $L/chain.log 2>/dev/null; do sleep 5; done
node r4-vis-08-latencia-cotas.mjs > $L/08-latencia-cotas.log 2>&1; echo "exit $? 08" >> $L/chain.log; echo FINCHAIN4 >> $L/chain.log
