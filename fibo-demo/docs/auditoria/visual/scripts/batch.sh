#!/bin/bash
# Uso: batch.sh <archivo.jobs> [paralelo]  — cada línea: caso|sel-json|view-json|grupos|filtro
export QUERY="${QUERY:-?v=10e723b557}"
N=${2:-4}
while IFS='|' read -r id sel view groups filt; do
  [ -z "$id" ] && continue
  node run.cjs "$id" "$sel" "$view" "$groups" "$filt" &
  while [ "$(jobs -rp | wc -l)" -ge "$N" ]; do sleep 1; done
done < "$1"
wait
