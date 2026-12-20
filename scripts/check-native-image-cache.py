"""Reproduce a loaded avatar disappearing on return, within each owned app.

Run once against the original and once against the target. The success-once
fixture returns a PNG only for its first request; cached return must retain it.
This compares actual native pixels and exact per-URL server requests.
"""
import argparse
import datetime
import json
import os
import subprocess
from pathlib import Path

parser = argparse.ArgumentParser()
parser.add_argument('--fixture', choices=['success-once', 'cached-success'], default='success-once')
parser.add_argument('--label', required=True)
parser.add_argument('--run', help='Reuse an existing success-once URL after a deliberate cold launch')
args = parser.parse_args()
os.chdir(Path(__file__).resolve().parents[1])
root = Path('.htyf-migration')
nonce = datetime.datetime.now(datetime.timezone.utc).strftime('%H%M%S%f')
evidence = {}
run = args.run or f'solo_cache_{nonce}'
assert run.startswith('solo_') and run.replace('_', '').replace('-', '').isalnum()
assert args.label.replace('_', '').replace('-', '').isalnum()
assert not (root / f'native-image-cache-{args.label}.json').exists(), 'Preserve existing cache evidence'
for actor in ['source', 'target']:
    evidence[actor] = []
    for index, fixture in enumerate([args.fixture, 'blank', args.fixture]):
        png = root / 'evidence' / actor / f'ios18-cache-{args.label}-{index}.png'
        command = ['python3', 'scripts/capture-native-image-state.py', actor, fixture, run, str(png), '--source-count', '1', '--require-witness']
        if actor == 'source' and fixture != 'blank':
            command += ['--source-state', 'completed']
        p = subprocess.run(command, capture_output=True, text=True, timeout=65)
        if p.returncode:
            raise RuntimeError(p.stdout + p.stderr)
        evidence[actor].append(json.loads(p.stdout))
        print(json.dumps({'actor': actor, 'step': index, 'requests': len(evidence[actor][-1]['requests'])}), flush=True)
source, target = [evidence[actor][-1]['screenshot'] for actor in ['source', 'target']]
visual_report = root / f'native-image-cache-{args.label}-visual.json'
p = subprocess.run(['node', 'scripts/check-ios-native-image-state.cjs', source, target, str(Path(source).with_suffix('.json')), str(Path(target).with_suffix('.json')), str(visual_report)], capture_output=True, text=True, timeout=20)
if p.returncode not in [0, 1] or not visual_report.exists():
    raise RuntimeError(p.stdout + p.stderr)
visual = json.loads(visual_report.read_text())
counts = {actor: [len(item['requests']) for item in items] for actor, items in evidence.items()}
passed = visual['passed'] and all(sequence == [1, 1, 1] for sequence in counts.values())
report = {'fixture': args.fixture, 'passed': passed, 'counts': counts, 'visualReport': str(visual_report), 'evidence': evidence, 'scope': 'Same-app mounted, blank, remounted native avatar. No production accounts, UI events or full-page acceptance.'}
(root / f'native-image-cache-{args.label}.json').write_text(json.dumps(report, indent=2) + '\n')
print(json.dumps({'passed': passed, 'counts': counts, 'visualPassed': visual['passed'], 'failures': [row for row in visual['checks'] if not row['pass']]}), flush=True)
raise SystemExit(0 if passed else 1)
