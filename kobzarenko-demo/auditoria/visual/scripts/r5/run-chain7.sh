#!/bin/bash
cd /home/user/tragro/kobzarenko-demo/auditoria/visual/scripts/r5
L=../../notas/r5
while ! grep -q FINCHAIN6 $L/chain.log 2>/dev/null; do sleep 3; done
node r5-vis-08-ayuda-captura.mjs > $L/08-ayuda-captura.log 2>&1; echo "exit $? 08" >> $L/chain.log; echo FINCHAIN7 >> $L/chain.log
