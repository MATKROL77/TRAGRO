#!/bin/bash
# Cola de tandas de la ronda 2: una por vez (una sola instancia de navegador). Uso: r2-cola.sh nombre1[:timeout] nombre2 ...
cd "$(dirname "$0")"
for item in "$@"; do
  name="${item%%:*}"; to="${item##*:}"; [ "$to" = "$item" ] && to=900
  args=""; case "$name" in *@*) args="${name##*@}"; name="${name%%@*}";; esac
  echo "[$(date -u +%H:%M:%S)] >>> $name $args (timeout ${to}s)" >> ../resultados-r3/cola.log
  timeout "$to" node "r3-$name.mjs" $args > "../resultados-r3/$name${args:+-$args}.log" 2>&1
  echo "[$(date -u +%H:%M:%S)] <<< $name $args salida=$? $(tail -1 ../resultados-r3/$name${args:+-$args}.log | cut -c1-160)" >> ../resultados-r3/cola.log
done
echo "[$(date -u +%H:%M:%S)] COLA TERMINADA: $*" >> ../resultados-r3/cola.log
