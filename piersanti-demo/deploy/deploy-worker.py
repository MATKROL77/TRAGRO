#!/usr/bin/env python3
"""Deploy de la demo Piersanti: build (dist/) en KV + Worker (src/worker/index.ts, empaquetado con esbuild)
+ D1 para los pedidos + límite de frecuencia.
Uso (desde piersanti-demo/): npm run build && python3 deploy/deploy-worker.py
El token de Cloudflare lo inyecta el proxy del entorno: CLOUDFLARE_API_TOKEN lleva un valor de relleno.
Solo crea o actualiza recursos con el prefijo "piersanti-configurador". No toca ningún otro Worker.
"""
import base64, json, mimetypes, os, subprocess, sys, tempfile

ACC = os.environ.get('CLOUDFLARE_ACCOUNT_ID', 'ea060ae701e304a6d55624287327abdd')
TOKEN = os.environ.get('CLOUDFLARE_API_TOKEN', 'proxy-injected')
NAME = 'piersanti-configurador'
API = f'https://api.cloudflare.com/client/v4/accounts/{ACC}'

def curl(method, url, data=None, ctype='application/json', form=None):
    cmd = ['curl', '-sS', '-X', method, url, '-H', f'Authorization: Bearer {TOKEN}']
    tmp = None
    if form:
        for f in form:
            cmd += ['-F', f]
    elif data is not None:
        tmp = tempfile.NamedTemporaryFile(delete=False)
        tmp.write(data if isinstance(data, bytes) else data.encode())
        tmp.close()
        cmd += ['-H', f'Content-Type: {ctype}', '--data-binary', f'@{tmp.name}']
    out = subprocess.run(cmd, capture_output=True, text=True).stdout
    if tmp:
        os.unlink(tmp.name)
    try:
        r = json.loads(out)
    except Exception:
        sys.exit(f'Respuesta inesperada: {out[:400]}')
    if not r.get('success'):
        sys.exit(f'Error {method} {url}: {r.get("errors")}')
    return r.get('result')

# 1) namespace KV
title = f'{NAME}-assets'
ns = next((n['id'] for n in curl('GET', f'{API}/storage/kv/namespaces?per_page=100') if n['title'] == title), None)
if not ns:
    ns = curl('POST', f'{API}/storage/kv/namespaces', json.dumps({'title': title}))['id']
print('KV namespace:', ns)
# 1b) D1 para los pedidos + migraciones
db_name = f'{NAME}-pedidos'
db = next((d['uuid'] for d in curl('GET', f'{API}/d1/database?per_page=100') if d['name'] == db_name), None)
if not db:
    db = curl('POST', f'{API}/d1/database', json.dumps({'name': db_name}))['uuid']
for mig in sorted(os.listdir('migrations')):
    curl('POST', f'{API}/d1/database/{db}/query', json.dumps({'sql': open(os.path.join('migrations', mig)).read()}))
print('D1 pedidos:', db)

# 2) subir archivos de dist/
items = []
for root, _, files in os.walk('dist'):
    for f in files:
        p = os.path.join(root, f)
        key = os.path.relpath(p, 'dist').replace(os.sep, '/')
        with open(p, 'rb') as fh:
            items.append({'key': key, 'value': base64.b64encode(fh.read()).decode(), 'base64': True})
for i in range(0, len(items), 25):
    curl('PUT', f'{API}/storage/kv/namespaces/{ns}/bulk', json.dumps(items[i:i + 25]))
print('Archivos subidos:', len(items))

# 3) Worker empaquetado (mismo código de reglas y precio que el configurador)
os.makedirs('deploy/.build', exist_ok=True)
subprocess.run(['npx', 'esbuild', 'src/worker/index.ts', '--bundle', '--format=esm', '--platform=neutral', '--minify', '--outfile=deploy/.build/worker.js'], check=True)
bindings = [
    {'type': 'kv_namespace', 'name': 'ASSETS', 'namespace_id': ns},
    {'type': 'd1', 'name': 'PEDIDOS', 'id': db},
    {'type': 'ratelimit', 'name': 'LIMITER', 'namespace_id': '7310', 'simple': {'limit': 5, 'period': 60}},
]
meta = json.dumps({'main_module': 'worker.js', 'compatibility_date': '2024-11-01', 'bindings': bindings, 'keep_bindings': ['secret_text', 'plain_text']})
curl('PUT', f'{API}/workers/scripts/{NAME}', form=[f'metadata={meta};type=application/json', 'worker.js=@deploy/.build/worker.js;type=application/javascript+module'])
curl('POST', f'{API}/workers/scripts/{NAME}/subdomain', json.dumps({'enabled': True, 'previews_enabled': False}))
sub = curl('GET', f'{API}/workers/subdomain')['subdomain']
print(f'Listo: https://{NAME}.{sub}.workers.dev')
