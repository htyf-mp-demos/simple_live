"""One-variable native font hypothesis sweep. Never production acceptance."""
import datetime
import json
import os
import subprocess
from pathlib import Path

os.chdir(Path(__file__).resolve().parents[1])
root = Path('.htyf-migration')
summary = root / 'native-font-probes-14.json'
assert not summary.exists(), 'Retain previous probes; choose a new version/label'
nonce = datetime.datetime.now(datetime.timezone.utc).strftime('%H%M%S')
rows = []
for x in range(3):
    for y in range(3):
        run = f'fontprobe_x{x}_y{y}_font14_{nonce}'
        paths = {}
        for actor in ['source', 'target']:
            png = root / 'evidence' / actor / f'ios18-font14-x{x}-y{y}-short.png'
            result = subprocess.run(['python3', 'scripts/capture-native-image-state.py', actor, 'blank', run, str(png), '--require-witness'], capture_output=True, text=True, timeout=70)
            if result.returncode:
                raise RuntimeError(result.stdout + result.stderr)
            paths[actor] = png
        output = root / f'native-font14-x{x}-y{y}-short.json'
        result = subprocess.run(['node', 'scripts/check-native-card-text.cjs', str(paths['source']), str(paths['target']), str(paths['source'].with_suffix('.json')), str(paths['target'].with_suffix('.json')), str(output)], capture_output=True, text=True, timeout=30)
        verdict = json.loads(output.read_text())
        assert verdict.get('hypothesisOnly'), 'Copied rendering must never be accepted as real product'
        title = next(c for c in verdict['checks'] if c['name'] == 'title native glyph raster within1px')
        row = {'xIndex': x, 'yIndex': y, 'titleDX': x / 6, 'titleDY': -y / 6, 'title': title, 'all15ChecksPass': verdict['passed'], 'report': str(output)}
        rows.append(row)
        summary.write_text(json.dumps({'hypothesisOnly': True, 'production': '133 unchanged', 'variable': 'Copied card title paint translation only; raw text,14pt/font/runs/lineHeight20/geometry/colors unchanged', 'diagnosticVersion': '0.0.14', 'rows': rows, 'complete': len(rows) == 9, 'scope': '183/light/short; not product or full matrix acceptance'}, indent=2) + '\n')
        print(json.dumps(row), flush=True)
