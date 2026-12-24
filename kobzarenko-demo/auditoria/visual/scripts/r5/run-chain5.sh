#!/bin/bash
cd /home/user/tragro/kobzarenko-demo/auditoria/visual/scripts/r5
L=../../notas/r5
while ! grep -q FINCHAIN4 $L/chain.log 2>/dev/null; do sleep 5; done
node r5-vis-07-colisiones-rep.mjs > $L/07-colisiones-rep.log 2>&1; echo "exit $? 07" >> $L/chain.log; echo FINCHAIN5 >> $L/chain.log
