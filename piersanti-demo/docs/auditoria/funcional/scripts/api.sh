#!/bin/bash
# Pruebas directas de POST /api/pedido (sin escribir en D1 salvo donde se indica)
E=https://piersanti-configurador.matiascolimodio.workers.dev/api/pedido
O=https://piersanti-configurador.matiascolimodio.workers.dev
CFG='{"family":"draper","model":"df2140","rows":1,"spacingCm":0,"selections":{"combineBrand":"caseih","combine_caseih":"af7150","gaugeWheels":"on"}}'
c(){ local name="$1"; shift; printf '%-42s ' "$name"; curl -s -o /tmp/claude-0/s/105729772561/scratchpad/r.txt -w '%{http_code} ' "$@"; head -c 160 /tmp/claude-0/s/105729772561/scratchpad/r.txt; echo; }
mkdir -p /tmp/claude-0/s/105729772561/scratchpad
c "GET (405)" $E
c "origen ajeno (403)" -X POST $E -H 'content-type: application/json' -H 'origin: https://evil.example' --data '{}'
c "sin content-type (415)" -X POST $E -H "origin: $O" --data '{}'
c "JSON roto (400)" -X POST $E -H 'content-type: application/json' -H "origin: $O" --data '{"a":'
c "array (400)" -X POST $E -H 'content-type: application/json' -H "origin: $O" --data '[]'
head -c 17000 /dev/zero | tr '\0' 'a' > /tmp/claude-0/s/105729772561/scratchpad/big.txt
python3 -c "import json;print(json.dumps({'contact':{'name':'AUDIT TEST','email':'audit@example.com','message':'a'*17000},'consent':True,'config':json.loads('$CFG')}))" > /tmp/claude-0/s/105729772561/scratchpad/big.json
c "cuerpo > 16 KB (413)" -X POST $E -H 'content-type: application/json' -H "origin: $O" --data-binary @/tmp/claude-0/s/105729772561/scratchpad/big.json
c "chunked > 16 KB sin content-length (413)" -X POST $E -H 'content-type: application/json' -H "origin: $O" -H 'Transfer-Encoding: chunked' --data-binary @/tmp/claude-0/s/105729772561/scratchpad/big.json
c "sin nombre (400)" -X POST $E -H 'content-type: application/json' -H "origin: $O" --data "{\"contact\":{\"email\":\"audit@example.com\"},\"consent\":true,\"config\":$CFG}"
c "sin contacto (400)" -X POST $E -H 'content-type: application/json' -H "origin: $O" --data "{\"contact\":{\"name\":\"AUDIT TEST\"},\"consent\":true,\"config\":$CFG}"
c "email inválido (400)" -X POST $E -H 'content-type: application/json' -H "origin: $O" --data "{\"contact\":{\"name\":\"AUDIT TEST\",\"email\":\"a@b\"},\"consent\":true,\"config\":$CFG}"
c "tel inválido (400)" -X POST $E -H 'content-type: application/json' -H "origin: $O" --data "{\"contact\":{\"name\":\"AUDIT TEST\",\"phone\":\"abc\"},\"consent\":true,\"config\":$CFG}"
c "sin consentimiento (400)" -X POST $E -H 'content-type: application/json' -H "origin: $O" --data "{\"contact\":{\"name\":\"AUDIT TEST\",\"email\":\"audit@example.com\"},\"consent\":false,\"config\":$CFG}"
c "consent string 'true' (400)" -X POST $E -H 'content-type: application/json' -H "origin: $O" --data "{\"contact\":{\"name\":\"AUDIT TEST\",\"email\":\"audit@example.com\"},\"consent\":\"true\",\"config\":$CFG}"
c "familia ajena (400)" -X POST $E -H 'content-type: application/json' -H "origin: $O" --data "{\"contact\":{\"name\":\"AUDIT TEST\",\"email\":\"audit@example.com\"},\"consent\":true,\"config\":{\"family\":\"mixer\",\"model\":\"x\"}}"
c "sin config (400)" -X POST $E -H 'content-type: application/json' -H "origin: $O" --data "{\"contact\":{\"name\":\"AUDIT TEST\",\"email\":\"audit@example.com\"},\"consent\":true}"
c "modelo inexistente" -X POST $E -H 'content-type: application/json' -H "origin: $O" --data "{\"contact\":{\"name\":\"AUDIT TEST\",\"email\":\"audit@example.com\"},\"consent\":true,\"website\":\"x\",\"config\":{\"family\":\"draper\",\"model\":\"df9999\",\"selections\":{}}}"
c "honeypot (201 sin guardar)" -X POST $E -H 'content-type: application/json' -H "origin: $O" --data "{\"contact\":{\"name\":\"AUDIT TEST\",\"email\":\"audit@example.com\"},\"consent\":true,\"website\":\"http://spam\",\"config\":$CFG}"
c "honeypot solo espacios" -X POST $E -H 'content-type: application/json' -H "origin: $O" --data "{\"contact\":{\"name\":\"AUDIT TEST\",\"email\":\"audit@example.com\"},\"consent\":false,\"website\":\"   \",\"config\":$CFG}"
c "sin header origin (permitido?)" -X POST $E -H 'content-type: application/json' --data "{\"contact\":{\"name\":\"AUDIT TEST\"},\"consent\":true,\"config\":$CFG}"
c "origin null" -X POST $E -H 'content-type: application/json' -H 'origin: null' --data '{}'
c "content-type text/plain;application/json" -X POST $E -H 'content-type: text/plain; x=application/json' -H "origin: $O" --data '{"a":'
c "OPTIONS" -X OPTIONS $E -H 'origin: https://evil.example' -H 'Access-Control-Request-Method: POST'
curl -sI $O/ | grep -iE 'content-security|x-frame|x-content|referrer|strict-transport|permissions' 
