"""Actual owned-native image retry/cache/late-response characterization.

Uses one avatar image (solo_ scene) to avoid conflating request sharing with
retry counts. Native visual checks use source actual load state as reference.
"""
import argparse
import datetime
import json
import os
import subprocess
import time
import urllib.request
from pathlib import Path

os.chdir(Path(__file__).resolve().parents[1])
endpoint='http://127.0.0.1:18769'
root=Path('.htyf-migration')
parser=argparse.ArgumentParser()
parser.add_argument('--label',required=True)
parser.add_argument('--diagnostic-version',required=True)
args=parser.parse_args()
assert args.label.replace('-', '').replace('_', '').isalnum()
summary=root/f'native-image-protocol-{args.label}.json'
assert not summary.exists(), 'Preserve previous protocol evidence; choose a new label'
nonce=datetime.datetime.now(datetime.timezone.utc).strftime('%H%M%S')
rows=[]

def read(route):
    return json.load(urllib.request.urlopen(endpoint+route,timeout=5))

def capture(actor,fixture,run,label,state=None):
    png=root/'evidence'/actor/f'ios18-image-protocol-{args.label}-{label}.png'
    cmd=['python3','scripts/capture-native-image-state.py',actor,fixture,run,str(png),'--source-count','1','--require-witness']
    if actor=='source' and state:
        cmd+=['--source-state',state]
    p=subprocess.run(cmd,capture_output=True,text=True,timeout=65)
    if p.returncode:
        raise RuntimeError(label+' '+actor+' '+p.stdout+p.stderr)
    return json.loads(p.stdout)

def release(actor,run,fixture):
    path=f'/image/{run}/{actor}/{fixture}.png'
    return json.load(urllib.request.urlopen(urllib.request.Request(endpoint+'/release',data=json.dumps({'path':path}).encode(),headers={'Content-Type':'application/json'}),timeout=5))

def compare(label,evidence):
    out=root/f'native-image-protocol-{args.label}-{label}.json'
    p=subprocess.run(['node','scripts/check-ios-native-image-state.cjs',evidence['source']['screenshot'],evidence['target']['screenshot'],str(Path(evidence['source']['screenshot']).with_suffix('.json')),str(Path(evidence['target']['screenshot']).with_suffix('.json')),str(out)],capture_output=True,text=True,timeout=20)
    verdict=json.loads(out.read_text())
    counts_match=len(evidence['source']['requests'])==len(evidence['target']['requests'])
    row={'case':label,'visualPass':verdict['passed'],'requestCountsMatch':counts_match,'visualReport':str(out),'evidence':evidence}
    rows.append(row)
    save()
    print(json.dumps({'case':label,'visualPass':verdict['passed'],'sourceRequests':len(evidence['source']['requests']),'targetRequests':len(evidence['target']['requests'])}),flush=True)
    # Keep protocol differences visible even when the final state matches.
    if p.returncode:
        raise RuntimeError('Actual native visual/request mismatch: '+p.stdout)

def save():
    summary.write_text(json.dumps({'candidate':'unreleased image-cache change','diagnosticVersion':args.diagnostic_version,'rows':rows,'complete':False},indent=2)+'\n')

for fixture,state in [('fail','failed'),('corrupt','failed'),('reset','failed'),('reset-once','completed')]:
    run=f'solo_{nonce}_{fixture.replace("-","_")}'
    evidence={actor:capture(actor,fixture,run,fixture,state) for actor in ['source','target']}
    compare(fixture,evidence)

run=f'solo_{nonce}_cache'
evidence={actor:capture(actor,'success',run,'cache-first','completed') for actor in ['source','target']}
compare('cache-first',evidence)
for actor in ['source','target']:
    capture(actor,'blank',run,'cache-blank')
evidence={actor:capture(actor,'success',run,'cache-return','completed') for actor in ['source','target']}
compare('cache-return',evidence)

run=f'solo_{nonce}_late'
for actor in ['source','target']:
    capture(actor,'hold-a',run,'late-A-pending','loading')
    capture(actor,'hold-b',run,'late-B-pending','loading')
    release(actor,run,'hold-a')
evidence={actor:capture(actor,'hold-b',run,'late-A-released-B-pending','loading') for actor in ['source','target']}
compare('late-A-released-B-pending',evidence)
for actor in ['source','target']:
    release(actor,run,'hold-b')
evidence={actor:capture(actor,'hold-b',run,'late-B-released','completed') for actor in ['source','target']}
compare('late-B-released',evidence)
evidence={actor:capture(actor,'hold-a',run,'late-return-A','completed') for actor in ['source','target']}
compare('late-return-A',evidence)
report=json.loads(summary.read_text());report['complete']=True;report['exactRequestsPassed']=all(row['requestCountsMatch'] for row in rows);report['visualPassed']=all(row['visualPass'] for row in rows);report['metrics']=read('/metrics');summary.write_text(json.dumps(report,indent=2)+'\n')
raise SystemExit(0 if report['exactRequestsPassed'] and report['visualPassed'] else 1)
