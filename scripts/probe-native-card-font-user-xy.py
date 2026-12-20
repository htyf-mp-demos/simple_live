"""Nine native username origin hypotheses; no real-product acceptance."""
import datetime
import json
import os
import subprocess
from pathlib import Path

os.chdir(Path(__file__).resolve().parents[1])
root = Path('.htyf-migration')
output = root / 'native-font-user-probes-16.json'
assert not output.exists(), 'Preserve old probes'
rows = []
nonce = datetime.datetime.now(datetime.timezone.utc).strftime('%H%M%S')
for xy in range(9):
    x, y = divmod(xy, 3)
    run = f'fontprobe_x1_y1_user_x{x}_y{y}_font16_{nonce}'
    paths = {}
    for actor in ['source', 'target']:
        png = root / 'evidence' / actor / f'ios18-font16-user-x{x}-y{y}-dark-long.png'
        result = subprocess.run(['python3', 'scripts/capture-native-image-state.py', actor, 'blank', run, str(png), '--require-witness', '--dark', '--long-text'], capture_output=True, text=True, timeout=70)
        if result.returncode:
            raise RuntimeError(result.stdout + result.stderr)
        paths[actor] = png
    report = root / f'native-font16-user-x{x}-y{y}-dark-long.json'
    result = subprocess.run(['node', 'scripts/check-native-card-text.cjs', str(paths['source']), str(paths['target']), str(paths['source'].with_suffix('.json')), str(paths['target'].with_suffix('.json')), str(report)], capture_output=True, text=True, timeout=30)
    data = json.loads(report.read_text())
    assert data.get('hypothesisOnly')
    glyph = next(c for c in data['checks'] if c['name'] == 'user native glyph raster within1px')
    row = {'userDX': x / 6, 'userDY': -y / 6, 'glyph': glyph, 'all15ChecksPass': data['passed'], 'report': str(report)}
    rows.append(row)
    output.write_text(json.dumps({'hypothesisOnly': True, 'diagnosticVersion': '0.0.16', 'production': '133 still running; title correction in working tree', 'scope': '183/dark/long; title keeps measured(+1/6,-1/6) translation', 'rows': rows, 'complete': len(rows) == 9}, indent=2) + '\n')
    print(json.dumps(row), flush=True)
