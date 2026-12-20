"""Owned native card width/text matrix; raw failures are retained, never retried away."""
import argparse
import datetime
import hashlib
import json
import os
import subprocess
from pathlib import Path

os.chdir(Path(__file__).resolve().parents[1])
parser = argparse.ArgumentParser()
parser.add_argument('--label', required=True)
parser.add_argument('--diagnostic-version', required=True)
parser.add_argument('--continue-on-failure', action='store_true', help='Collect other independent scenes while retaining every failed verdict; still exits1')
parser.add_argument('--font-probe', choices=['x1_y1', 'x1_y2'], help='Experimental copied card only; never product acceptance')
parser.add_argument('--user-probe-x', type=int, choices=[0, 1, 2], default=0)
parser.add_argument('--user-probe-y', type=int, choices=[0, 1, 2], default=0)
args = parser.parse_args()
assert args.font_probe or (args.user_probe_x == 0 and args.user_probe_y == 0), 'User probe requires experimental mode'
assert args.label.replace('-', '').replace('_', '').isalnum()
root = Path('.htyf-migration')
summary = root / f'native-card-text-matrix-{args.label}.json'
assert not summary.exists(), 'Use a new label; preserve prior evidence'
manifest = json.loads((root / 'native-card-source-copy.json').read_text())
production_version = json.loads(Path('app.json').read_text())['htyf']['version']
shared_card_sha = hashlib.sha256(Path('src/components/live-room-card.tsx').read_bytes()).hexdigest()
for name, expected in manifest['copiedOriginalFiles'].items():
    assert hashlib.sha256((Path('/private/tmp/simple-live-native-card-source/app') / name).read_bytes()).hexdigest() == expected
rows = []
nonce = datetime.datetime.now(datetime.timezone.utc).strftime('%H%M%S')
for width in [183, 142, 184]:
    for dark in [False, True]:
        for long in [False, True]:
            case = f'{width}-{"dark" if dark else "light"}-{"long" if long else "short"}'
            run = f'card_{args.label}_{nonce}_{case.replace("-", "_")}'
            if args.font_probe:
                run = f'fontprobe_{args.font_probe}_user_x{args.user_probe_x}_y{args.user_probe_y}_{run}'
            evidence = {}
            for actor in ['source', 'target']:
                png = root / 'evidence' / actor / f'ios18-card-text-{args.label}-{case}.png'
                command = ['python3', 'scripts/capture-native-image-state.py', actor, 'blank', run, str(png), '--require-witness', '--card-width', str(width)]
                if dark:
                    command += ['--dark']
                if long:
                    command += ['--long-text']
                result = subprocess.run(command, text=True, capture_output=True, timeout=70)
                if result.returncode:
                    raise RuntimeError(case + '/' + actor + ': ' + result.stdout + result.stderr)
                evidence[actor] = json.loads(result.stdout)
            report = root / f'native-card-text-{args.label}-{case}.json'
            command = ['node', 'scripts/check-native-card-text.cjs', evidence['source']['screenshot'], evidence['target']['screenshot'], str(Path(evidence['source']['screenshot']).with_suffix('.json')), str(Path(evidence['target']['screenshot']).with_suffix('.json')), str(report)]
            result = subprocess.run(command, text=True, capture_output=True, timeout=30)
            verdict = json.loads(report.read_text())
            assert bool(verdict.get('hypothesisOnly')) == bool(args.font_probe), 'Experimental/real component scope mismatch'
            row = {'case': case, 'passed': verdict['passed'], 'checks': len(verdict['checks']), 'report': str(report), 'evidence': evidence}
            rows.append(row)
            summary.write_text(json.dumps({'productionArchiveVersionAtStart': production_version, 'testedSharedCardSHA256': shared_card_sha, 'hypothesisOnly': bool(args.font_probe), 'diagnosticVersion': args.diagnostic_version, 'sourceFilesHashChecked': len(manifest['copiedOriginalFiles']), 'rows': rows, 'complete': len(rows) == 12, 'passed': all(x['passed'] for x in rows)}, indent=2) + '\n')
            print(json.dumps({'case': case, 'passed': verdict['passed'], 'checks': len(verdict['checks']), 'failures': [x for x in verdict['checks'] if not x['pass']]}), flush=True)
            if result.returncode and not args.continue_on_failure:
                raise RuntimeError('Real native gate failed; retain screenshots/reports: ' + result.stdout)
if any(not row['passed'] for row in rows):
    raise SystemExit(1)
