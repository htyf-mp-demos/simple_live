"""Native component visual matrix with real scene-id/actor pixel witnesses."""
import argparse
import datetime
import hashlib
import json
import os
import subprocess
from pathlib import Path

os.chdir(Path(__file__).resolve().parents[1])
root = Path('.htyf-migration')
parser=argparse.ArgumentParser()
parser.add_argument('--label',required=True)
parser.add_argument('--diagnostic-version',required=True)
args=parser.parse_args()
assert args.label.replace('-', '').replace('_', '').isalnum()
manifest = json.loads((root/'native-card-source-copy.json').read_text())
source = Path('/private/tmp/simple-live-native-card-source/app')
for name, digest in manifest['copiedOriginalFiles'].items():
    assert hashlib.sha256((source/name).read_bytes()).hexdigest() == digest, name
nonce = datetime.datetime.now(datetime.timezone.utc).strftime('%H%M%S')
rows = []
summary = root/f'native-image-state-matrix-{args.label}.json'
assert not summary.exists(), 'Preserve previous matrix evidence; choose a new label'
for dark in [False, True]:
    for seed_name, seed in [('blue', '0xff3498db'), ('orange', '0xffff9800')]:
        for fixture, phase in [('blank','blank'), ('hold-a','loading'), ('fail','failed'), ('success','completed')]:
            name = f'{"dark" if dark else "light"}-{seed_name}-{phase}'
            run = f'matrix_{args.label}_{nonce}_{name.replace("-", "_")}'
            evidence = {}
            for actor in ['source','target']:
                png = root/'evidence'/actor/f'ios18-image-matrix-{args.label}-{name}.png'
                command = ['python3','scripts/capture-native-image-state.py',actor,fixture,run,str(png),'--seed',seed,'--require-witness']
                if dark:
                    command += ['--dark']
                if actor == 'source' and phase != 'blank':
                    command += ['--source-state',phase]
                response = subprocess.run(command,capture_output=True,text=True,timeout=65)
                if response.returncode:
                    raise RuntimeError(name+' '+actor+' '+response.stdout+response.stderr)
                evidence[actor] = json.loads(response.stdout)
            report = root/f'native-image-matrix-{args.label}-{name}.json'
            command = ['node','scripts/check-ios-native-image-state.cjs',evidence['source']['screenshot'],evidence['target']['screenshot'],str(Path(evidence['source']['screenshot']).with_suffix('.json')),str(Path(evidence['target']['screenshot']).with_suffix('.json')),str(report)]
            response = subprocess.run(command,capture_output=True,text=True,timeout=30)
            verdict = json.loads(report.read_text())
            row = {'case':name,'passed':verdict['passed'],'checks':len(verdict['checks']),'report':str(report),'evidence':evidence}
            rows.append(row)
            summary.write_text(json.dumps({'candidate':'unreleased image-cache change','diagnosticVersion':args.diagnostic_version,'sourceFilesHashChecked':len(manifest['copiedOriginalFiles']),'rows':rows,'complete':len(rows)==16,'passed':all(x['passed'] for x in rows)},indent=2)+'\n')
            print(json.dumps({'case':name,'passed':verdict['passed'],'checks':len(verdict['checks']),'sourceRequests':len(evidence['source']['requests']),'targetRequests':len(evidence['target']['requests'])}),flush=True)
            if response.returncode:
                raise RuntimeError('Native gate failed; retain actual evidence: '+response.stdout)
