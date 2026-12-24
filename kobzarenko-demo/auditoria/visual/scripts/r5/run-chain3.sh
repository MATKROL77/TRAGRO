#!/bin/bash
cd /home/user/tragro/kobzarenko-demo/auditoria/visual/scripts/r5
L=../../notas/r5
while ! grep -q FINCHAIN2 $L/chain.log 2>/dev/null; do sleep 5; done
node r5-vis-05-ficha-360.mjs > $L/05-ficha-360.log 2>&1; echo "exit $? 05" >> $L/chain.log; echo FINCHAIN3 >> $L/chain.log
