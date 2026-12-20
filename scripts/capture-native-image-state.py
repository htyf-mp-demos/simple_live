"""Drive owned diagnostic inputs and capture an exact owned iOS display.

No UI events or original-app debug-service access. A nonzero exit preserves
all processes for inspection; polling timeout never restarts a service.
"""
import argparse
import json
import subprocess
import time
import urllib.request
from pathlib import Path

parser = argparse.ArgumentParser()
parser.add_argument('actor', choices=['source', 'target'])
parser.add_argument('fixture', choices=['blank', 'success', 'hold-a', 'hold-b', 'fail', 'reset', 'reset-once', 'corrupt', 'success-once', 'cached-success'])
parser.add_argument('run')
parser.add_argument('output')
parser.add_argument('--dark', action='store_true')
parser.add_argument('--seed', type=lambda value: int(value, 0), default=0xff3498db)
parser.add_argument('--source-state', choices=['loading', 'completed', 'failed'])
parser.add_argument('--source-count', type=int, default=2)
parser.add_argument('--require-witness', action='store_true')
parser.add_argument('--card-width', type=int, choices=[142, 183, 184], default=183)
parser.add_argument('--long-text', action='store_true')
args = parser.parse_args()
endpoint = 'http://127.0.0.1:18769'
udid = 'AB4E10C5-F32B-4620-8EC1-91BE45468080'
bundle = 'cn.htyf.reference.simpleLiveApp' if args.actor == 'source' else 'com.dagouzhi.app.hongtangyun.ios.pro'
request = urllib.request.Request(endpoint + '/scene/' + args.actor, data=json.dumps({'fixture': args.fixture, 'run': args.run, 'dark': args.dark, 'seed': args.seed, 'cardWidth': args.card_width, 'longText': args.long_text}).encode(), headers={'Content-Type': 'application/json'})
scene = json.load(urllib.request.urlopen(request, timeout=5))
r = subprocess.run(['xcrun', 'simctl', 'launch', udid, bundle], capture_output=True, text=True, timeout=30)
if r.returncode:
    raise RuntimeError(r.stderr)
end = time.monotonic() + 20
report = {}
while time.monotonic() < end:
    report = json.load(urllib.request.urlopen(endpoint + '/report/' + args.actor, timeout=5))
    phase = args.actor != 'source' or args.source_state is None or report.get('loadStates') == [args.source_state] * args.source_count
    target_ready = True
    if args.actor == 'target' and args.fixture != 'blank':
        metrics = json.load(urllib.request.urlopen(endpoint + '/metrics', timeout=5))
        current = [x for x in metrics['requests'] if x['path'] == '/image/' + args.run + '/target/' + args.fixture + '.png']
        last = current[-1] if current else None
        target_ready = last is not None and report.get('serverTime', 0) >= last.get('end', last['start']) + 0.3
        if not args.fixture.startswith('hold'):
            target_ready = target_ready and last.get('response') is not None
    if report.get('id') == scene['id'] and report.get('dark') == args.dark and report.get('seed') == args.seed and report.get('cardWidth') == args.card_width and report.get('longText') == args.long_text and report.get('serverTime', 0) > 0 and phase and target_ready and (not args.require_witness or report.get('witness')):
        break
    time.sleep(0.2)
else:
    raise RuntimeError('Diagnostic not ready; processes unchanged. Last report: ' + json.dumps(report))
output = Path(args.output)
output.parent.mkdir(parents=True, exist_ok=True)
rejected_frames = 0
capture_deadline = time.monotonic() + 15
previous_raster = None
while True:
    r = subprocess.run(['xcrun', 'simctl', 'io', udid, 'screenshot', str(output)], capture_output=True, text=True, timeout=30)
    if r.returncode:
        raise RuntimeError(r.stderr)
    check = subprocess.run(['node', 'scripts/is-native-image-scene-stable.cjs', str(output), str(args.dark).lower()] + ([args.actor, str(scene['id'])] if args.require_witness else []), capture_output=True, text=True, timeout=10)
    if check.returncode == 0:
        raster = json.loads(check.stdout)['rasterSHA256']
        if raster == previous_raster:
            break
        previous_raster = raster
    else:
        previous_raster = None
    rejected_frames += 1
    if check.returncode not in [0, 2] or time.monotonic() > capture_deadline:
        raise RuntimeError('Native screenshot not settled; processes preserved. ' + check.stdout + check.stderr)
    time.sleep(0.3)
output.with_suffix('.json').write_text(json.dumps({'scene': scene, 'report': report, 'udid': udid, 'nativeScreenshot': str(output), 'rejectedTransitionFrames': rejected_frames, 'scope': 'Experimental copied card/font hypothesis only' if report.get('fontPaintProbe') else 'Controlled native shared components, not full-app acceptance'}, indent=2) + '\n')
metrics = json.load(urllib.request.urlopen(endpoint + '/metrics', timeout=5))
requests = [x for x in metrics['requests'] if '/image/' + args.run + '/' + args.actor + '/' in x['path']]
print(json.dumps({'actor': args.actor, 'scene': scene, 'report': report, 'requests': requests, 'screenshot': str(output)}))
