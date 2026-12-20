"""Observe two human gestures, switching only the owned diagnostic apps.

CUA cannot send coordinate input (noWindowsAvailable). This never synthesizes
touches. Human input is captured separately by the copied HITL shell workflow.
"""
import argparse
import datetime
import json
import subprocess
import time
import urllib.request
from pathlib import Path

parser=argparse.ArgumentParser();parser.add_argument('--label',required=True);args=parser.parse_args()
assert args.label.replace('-','').replace('_','').isalnum()
endpoint='http://127.0.0.1:18769'
def read(route):return json.load(urllib.request.urlopen(endpoint+route,timeout=5))
rows={};summary=Path(f'.htyf-migration/native-ink-human-{args.label}.json')
assert not summary.exists(), 'Preserve previous native touch evidence'
for actor,bundle in [('source','cn.htyf.reference.simpleLiveApp'),('target','com.dagouzhi.app.hongtangyun.ios.pro')]:
    subprocess.run(['xcrun','simctl','launch','AB4E10C5-F32B-4620-8EC1-91BE45468080',bundle],check=True,capture_output=True,text=True,timeout=30)
    scene=read('/scene/'+actor);before=read('/report/'+actor)
    assert scene['fixture']=='blank' and scene['dark'] is False
    assert before['id']==scene['id'] and before['diagnosticRevision']=='ink-well10-scrollable'
    baseline=before['cardActivations']
    label=f'{args.label}-{actor}'
    sampler=subprocess.Popen(['python3','scripts/record-native-ink-hold.py',actor,'--label',label,'--seconds','600'],stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
    print(json.dumps({'stage':actor,'humanAction':'Hold card3 seconds and release','baselineActivations':baseline}),flush=True)
    deadline=time.monotonic()+610;after=before
    while time.monotonic()<deadline:
        after=read('/report/'+actor)
        if after.get('cardActivations',baseline)>baseline:break
        if sampler.poll() not in [None,0]:
            out,err=sampler.communicate();raise RuntimeError(out+err)
        time.sleep(.2)
    else:
        if sampler.poll() is None:sampler.terminate()
        raise RuntimeError('No real activation observed; apps/services left unchanged')
    # The actual release ends the held phase. A missing held frame can no
    # longer be obtained from this gesture; retain it as a failure, not retry.
    if sampler.poll() is None:
        try:sampler.wait(timeout=3)
        except subprocess.TimeoutExpired:sampler.terminate()
    out,err=sampler.communicate(timeout=15)
    held=Path(f'.htyf-migration/evidence/{actor}/ios18-ink-{label}-held.png')
    rows[actor]={'scene':scene,'before':before,'after':after,'activationDelta':after['cardActivations']-baseline,'heldScreenshot':str(held) if held.exists() else None,'samplerExit':sampler.returncode,'samplerOutput':out,'samplerError':err}
    summary.write_text(json.dumps({'rows':rows,'complete':len(rows)==2,'scope':'Actual human gestures on owned component apps; no production routing acceptance'},indent=2)+'\n')
    print(json.dumps({'stage':actor,'released':True,'activationDelta':rows[actor]['activationDelta'],'heldCaptured':held.exists()}),flush=True)
    if rows[actor]['activationDelta']!=1:raise RuntimeError('Expected exactly one native room-action callback')
if all(row['heldScreenshot'] for row in rows.values()):
    source=rows['source']['heldScreenshot'];target=rows['target']['heldScreenshot']
    output=Path(f'.htyf-migration/native-ink-human-{args.label}-visual.json')
    subprocess.run(['node','scripts/check-ios-native-image-state.cjs',source,target,str(Path(source).with_suffix('.json')),str(Path(target).with_suffix('.json')),str(output)],check=True,timeout=20)
    result=json.loads(summary.read_text());result['visualReport']=str(output);result['passed']=True;result['checkedAt']=datetime.datetime.now(datetime.timezone.utc).isoformat();summary.write_text(json.dumps(result,indent=2)+'\n')
else:raise RuntimeError('Native callbacks observed, but held paint evidence is incomplete')
