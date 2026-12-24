#!/bin/bash
cd /home/user/tragro/kobzarenko-demo/auditoria/visual/scripts/r4
L=../../notas/r4
while ! grep -q FINCHAIN4 $L/chain.log 2>/dev/null; do sleep 5; done
node r4-vis-09-auger-corte.mjs > $L/09-auger-corte.log 2>&1; echo "exit $? 09" >> $L/chain.log; echo FINCHAIN5 >> $L/chain.log
