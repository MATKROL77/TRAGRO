#!/bin/bash
cd /home/user/tragro/kobzarenko-demo/auditoria/visual/scripts/r6
L=../../notas/r6
while ! grep -q FINCHAIN $L/chain.log 2>/dev/null; do sleep 5; done
node r6-vis-03-llegada.mjs > $L/03-llegada.log 2>&1; echo "exit $? 03" >> $L/chain.log; echo FINCHAIN2 >> $L/chain.log
