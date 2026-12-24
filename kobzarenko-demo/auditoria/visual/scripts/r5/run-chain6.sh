#!/bin/bash
cd /home/user/tragro/kobzarenko-demo/auditoria/visual/scripts/r5
L=../../notas/r5
while ! grep -q FINCHAIN5 $L/chain.log 2>/dev/null; do sleep 5; done
node r5-vis-06-ayuda-diag.mjs > $L/06-ayuda-diag.log 2>&1; echo "exit $? 06b" >> $L/chain.log; echo FINCHAIN6 >> $L/chain.log
