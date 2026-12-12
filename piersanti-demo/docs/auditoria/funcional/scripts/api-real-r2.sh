#!/bin/bash
# RONDA 2 · ÚNICO envío real: confirma F-001 en el servidor (config con colores y texto). Oráculo esperado: 134480.
E=https://piersanti-configurador.matiascolimodio.workers.dev/api/pedido
O=https://piersanti-configurador.matiascolimodio.workers.dev
curl -s -w ' HTTP %{http_code}\n' -X POST $E -H 'content-type: application/json' -H "origin: $O" --data '{"contact":{"name":"AUDIT TEST","company":"AUDIT TEST","email":"audit@example.com","message":"Auditoria funcional ronda 2 (unico envio real): confirmar F-001, ignorar."},"consent":true,"clientTotal":135610,"config":{"family":"draper","model":"df2137","rows":1,"spacingCm":0,"selections":{"combineBrand":"mf","combine_mf":"mf9895","knifeDrive":"schumacher","heightSensor":"on","gaugeWheels":"on"},"colors":{"main":"#FF0000","accent":"#00FF00","mainRal":"RAL3020","accentRal":"RAL6018"},"text":"AUDIT"}}'
