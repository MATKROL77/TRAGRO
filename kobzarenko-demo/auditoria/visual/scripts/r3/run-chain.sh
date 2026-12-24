#!/bin/sh
# Corre los guiones de la ronda 3 de a uno (una sola instancia de navegador a la vez).
cd /home/user/tragro/kobzarenko-demo/auditoria/visual/scripts/r3
for s in 01-seq 02-product 03-hotspots 04-regress; do
  node r3-$s.mjs > ../../notas/r3/$s.log 2>&1
  echo "exit $? $s" >> ../../notas/r3/chain.log
done
echo FINCHAIN >> ../../notas/r3/chain.log
