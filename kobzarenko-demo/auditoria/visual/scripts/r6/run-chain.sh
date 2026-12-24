#!/bin/bash
cd /home/user/tragro/kobzarenko-demo/auditoria/visual/scripts/r6
L=../../notas/r6
while ! grep -q FIN01 $L/01-cotas.log; do sleep 5; done
node r6-vis-02-fichas.mjs > $L/02-fichas.log 2>&1; echo "exit $? 02" >> $L/chain.log; echo FINCHAIN >> $L/chain.log
