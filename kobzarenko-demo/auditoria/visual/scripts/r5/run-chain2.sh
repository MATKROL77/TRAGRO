#!/bin/bash
cd /home/user/tragro/kobzarenko-demo/auditoria/visual/scripts/r5
L=../../notas/r5
while ! grep -q FINCHAIN $L/chain.log 2>/dev/null; do sleep 5; done
node r5-vis-04-ayuda-y-repeticion.mjs > $L/04-ayuda-y-repeticion.log 2>&1; echo "exit $? 04" >> $L/chain.log; echo FINCHAIN2 >> $L/chain.log
