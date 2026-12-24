#!/bin/bash
# Espera a que termine la cadena 1 (un solo navegador a la vez) y corre las repeticiones.
cd /home/user/tragro/kobzarenko-demo/auditoria/visual/scripts/r3
L=../../notas/r3
while ! grep -q FINCHAIN $L/chain.log; do sleep 5; done
for s in r3-05-spread r3-06-followups; do node $s.mjs > $L/${s#r3-}.log 2>&1; echo "exit $? $s" >> $L/chain2.log; done
echo FINCHAIN2 >> $L/chain2.log
