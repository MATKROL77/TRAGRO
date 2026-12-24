#!/bin/bash
cd /home/user/tragro/kobzarenko-demo/auditoria/visual/scripts/r4
L=../../notas/r4
while ! grep -q FINCHAIN5 $L/chain.log 2>/dev/null; do sleep 5; done
node r4-vis-10-auger-cruce.mjs > $L/10-auger-cruce.log 2>&1; echo "exit $? 10" >> $L/chain.log; echo FINCHAIN6 >> $L/chain.log
