"""Read-only exact-device sampling while CUA supplies a real held pointer.

No input injection. Accept a frame only when the actual native blank-card
surface reaches the source fully-expanded pressed color and scene witness.
"""
import argparse
import json
import subprocess
import time
import urllib.request
from pathlib import Path

parser=argparse.ArgumentParser()
parser.add_argument('actor',choices=['source','target'])
parser.add_argument('--label',required=True)
parser.add_argument('--seconds',type=int,default=45)
args=parser.parse_args()
assert args.label.replace('-','').replace('_','').isalnum()
endpoint='http://127.0.0.1:18769'
def read(route):return json.load(urllib.request.urlopen(endpoint+route,timeout=5))
scene=read('/scene/'+args.actor)
assert scene['fixture']=='blank'
before=read('/report/'+args.actor)
assert before['id']==scene['id'] and before['diagnosticRevision']=='ink-well10-scrollable'
output=Path('.htyf-migration/evidence')/args.actor/f'ios18-ink-{args.label}-held.png'
temporary=Path('/private/tmp')/f'htyf-ink-hold-{args.actor}-{args.label}.png'
assert not output.exists(), 'Preserve prior held-frame evidence'
start=time.monotonic();frames=0;last={}
print(json.dumps({'recording':True,'actor':args.actor,'scene':scene['id'],'baselineActivations':before['cardActivations'],'seconds':args.seconds}),flush=True)
while time.monotonic()-start<args.seconds:
    p=subprocess.run(['xcrun','simctl','io','AB4E10C5-F32B-4620-8EC1-91BE45468080','screenshot',str(temporary)],capture_output=True,text=True,timeout=15)
    if p.returncode:raise RuntimeError(p.stderr)
    frames+=1
    check=subprocess.run(['node','scripts/check-native-ink-held-frame.cjs',str(temporary),args.actor,str(scene['id']),str(scene['dark']).lower()],capture_output=True,text=True,timeout=10)
    last=json.loads(check.stdout)
    if check.returncode==0:
        output.write_bytes(temporary.read_bytes())
        data={'actor':args.actor,'scene':scene,'report':read('/report/'+args.actor),'beforeReport':before,'nativeScreenshot':str(output),'capturedAtUTC':__import__('datetime').datetime.now(__import__('datetime').timezone.utc).isoformat(),'elapsedSeconds':time.monotonic()-start,'sampledFrames':frames,'pixelCheck':last,'scope':'Actual native expanded pressed paint; CUA supplies input; no claim about intermediate native curve frames'}
        output.with_suffix('.json').write_text(json.dumps(data,indent=2)+'\n')
        print(json.dumps({'heldFrameCaptured':True,'actor':args.actor,'frames':frames,'output':str(output),'pixelCheck':last}),flush=True)
        break
    if check.returncode!=2:raise RuntimeError(check.stderr)
    time.sleep(.1)
else:
    failure={'heldFrameCaptured':False,'actor':args.actor,'scene':scene,'frames':frames,'last':last,'scope':'Observation timeout; all app/service processes remain unchanged'}
    Path(f'.htyf-migration/native-ink-hold-{args.label}-unobserved.json').write_text(json.dumps(failure,indent=2)+'\n')
    raise RuntimeError(json.dumps(failure))
