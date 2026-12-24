#!/bin/bash
cd /home/user/tragro/kobzarenko-demo/auditoria/visual/scripts/r4
L=../../notas/r4
while ! grep -q FINCHAIN2 $L/chain.log 2>/dev/null; do sleep 5; done
node r4-vis-07-hs-rear.mjs > $L/07-hs-rear.log 2>&1; echo "exit $? 07" >> $L/chain.log; echo FINCHAIN3 >> $L/chain.log
