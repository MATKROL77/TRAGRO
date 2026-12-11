#!/bin/bash
# ENVÍO REAL 1 de 2: configuración incompatible (45 pies + Axial-Flow 4150 clase 5 + sin ruedas + punteras inexistentes), clientTotal falso.
E=https://piersanti-configurador.matiascolimodio.workers.dev/api/pedido
O=https://piersanti-configurador.matiascolimodio.workers.dev
curl -s -w ' HTTP %{http_code}\n' -X POST $E -H 'content-type: application/json' -H "origin: $O" --data '{"contact":{"name":"AUDIT TEST","company":"AUDIT TEST","email":"audit@example.com","message":"Auditoria funcional: config incompatible enviada a mano, ignorar."},"consent":true,"clientTotal":1,"config":{"family":"draper","model":"df2145","rows":1,"spacingCm":0,"selections":{"combineBrand":"caseih","combine_caseih":"af4150","gaugeWheels":"off","dividers":"both","reel":"camSteel"}}}'
