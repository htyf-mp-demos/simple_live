"""One real native HTTP call per scene, to an owned loopback reset fixture."""
import datetime
import json
import time
import urllib.request
from pathlib import Path

endpoint = 'http://127.0.0.1:18769'
nonce = datetime.datetime.now(datetime.timezone.utc).strftime('%H%M%S%f')
rows = []
def read(path):
    return json.load(urllib.request.urlopen(endpoint + path, timeout=5))
for mode in ['default', 'close', 'nocache', 'identity', 'fetch', 'rnfs']:
    run = f'probe_{mode}_{nonce}'
    scene = json.load(urllib.request.urlopen(urllib.request.Request(endpoint + '/scene/target', data=json.dumps({'fixture': 'blank', 'run': run, 'dark': False, 'seed': 0xff3498db}).encode(), headers={'Content-Type': 'application/json'}), timeout=5))
    deadline = time.monotonic() + 15
    while time.monotonic() < deadline:
        report = read('/report/target')
        if report.get('id') == scene['id'] and report.get('probe', {}).get('completed'):
            break
        time.sleep(0.2)
    else:
        raise RuntimeError('Probe did not complete; processes unchanged: ' + json.dumps(report))
    requests = [item for item in read('/metrics')['requests'] if '/image/' + run + '/target/' in item['path']]
    row = {'mode': mode, 'jsCalls': 1, 'wireRequests': len(requests), 'requests': requests, 'report': report}
    rows.append(row)
    Path('.htyf-migration/native-image-transport-probes-8.json').write_text(json.dumps({'diagnosticVersion': '0.0.8', 'rows': rows, 'complete': len(rows) == 6}, indent=2) + '\n')
    print(json.dumps({'mode': mode, 'jsCalls': 1, 'wireRequests': len(requests)}), flush=True)
