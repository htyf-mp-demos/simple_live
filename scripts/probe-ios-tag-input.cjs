/* Read only: exact device/host and the labelled tag-name input. No JS
 * evaluation, service URL/session access, input text output or UI mutation. Restores only its own LLDB pause after a
 * confirmed detach; never resumes a process already stopped before this probe. */
const fs = require('node:fs');
const cp = require('node:child_process');
const label = process.argv[2];
if (!/^[a-z0-9-]{1,50}$/.test(label || '')) throw Error('Invalid label');
const udid = '4D0D795C-3C06-4265-B9C1-B7A836CAE851';
const list = cp.execFileSync(
  'xcrun',
  ['simctl', 'spawn', udid, 'launchctl', 'list'],
  { encoding: 'utf8' },
);
const processMatch = list.match(
  /^(\d+)\t[^\n]*UIKitApplication:com\.dagouzhi\.app\.hongtangyun\.ios\.pro\[/m,
);
if (!processMatch) throw Error('Dedicated host process missing');
const pid = Number(processMatch[1]);
const processState = () => {
  const row = cp
    .execFileSync('ps', ['-o', 'stat=,comm=', '-p', String(pid)], {
      encoding: 'utf8',
    })
    .trim();
  const match = row.match(/^(\S+)\s+(.+)$/);
  if (
    !match ||
    !match[2].includes('/CoreSimulator/Devices/' + udid + '/') ||
    !match[2].endsWith('/apps_v2.app/apps_v2')
  )
    throw Error('Dedicated host identity changed');
  return { status: match[1], executable: match[2] };
};
const before = processState();
if (before.status.startsWith('T'))
  throw Error('Host was stopped before this probe; leave it unchanged');
const expression = `({NSMutableArray *htyfViews=[NSMutableArray array];for(UIWindowScene *htyfScene in UIApplication.sharedApplication.connectedScenes)if([htyfScene isKindOfClass:UIWindowScene.class])[htyfViews addObjectsFromArray:htyfScene.windows];NSMutableArray *htyfFields=[NSMutableArray array];while(htyfViews.count){UIView *htyfView=htyfViews.lastObject;[htyfViews removeLastObject];[htyfViews addObjectsFromArray:htyfView.subviews];if(![htyfView isKindOfClass:UITextField.class])continue;BOOL htyfOwned=NO;for(UIView *htyfAncestor=htyfView;htyfAncestor;htyfAncestor=htyfAncestor.superview)if([htyfAncestor.accessibilityLabel isEqualToString:@"标签名称"]){htyfOwned=YES;break;}if(!htyfOwned)continue;UITextField *htyfInput=(UITextField*)htyfView;NSMutableArray *htyfFonts=[NSMutableArray array];NSAttributedString *htyfAttributed=htyfInput.attributedText;for(NSUInteger htyfIndex=0;htyfIndex<htyfAttributed.length;){NSRange htyfRange;NSDictionary *htyfAttrs=[htyfAttributed attributesAtIndex:htyfIndex effectiveRange:&htyfRange];UIFont *htyfFont=(UIFont*)[htyfAttrs objectForKey:NSFontAttributeName];[htyfFonts addObject:@{@"start":@(htyfRange.location),@"length":@(htyfRange.length),@"font":htyfFont.fontName?:@"nil",@"size":@(htyfFont.pointSize),@"kern":[htyfAttrs objectForKey:NSKernAttributeName]?:@0,@"baselineOffset":[htyfAttrs objectForKey:NSBaselineOffsetAttributeName]?:@0,@"lineHeight":@(((NSParagraphStyle*)[htyfAttrs objectForKey:NSParagraphStyleAttributeName]).maximumLineHeight)}];htyfIndex=NSMaxRange(htyfRange);}[htyfFields addObject:@{@"characters":@(htyfInput.text.length),@"syntheticFixture":@([htyfInput.text isEqualToString:@"HTYFSortB"]),@"frame":NSStringFromCGRect([htyfInput convertRect:htyfInput.bounds toView:nil]),@"bounds":NSStringFromCGRect(htyfInput.bounds),@"textRect":NSStringFromCGRect([htyfInput textRectForBounds:htyfInput.bounds]),@"editingRect":NSStringFromCGRect([htyfInput editingRectForBounds:htyfInput.bounds]),@"inset":NSStringFromUIEdgeInsets([(NSValue*)[htyfInput valueForKey:@"textContainerInset"] UIEdgeInsetsValue]),@"fontLineHeight":@(htyfInput.font.lineHeight),@"selectionStart":@([htyfInput offsetFromPosition:htyfInput.beginningOfDocument toPosition:htyfInput.selectedTextRange.start]),@"selectionLength":@([htyfInput offsetFromPosition:htyfInput.selectedTextRange.start toPosition:htyfInput.selectedTextRange.end]),@"marked":@(htyfInput.markedTextRange!=nil),@"focused":@(htyfInput.isFirstResponder),@"fontRuns":htyfFonts}];}[[NSString alloc]initWithData:[NSJSONSerialization dataWithJSONObject:htyfFields options:0 error:NULL] encoding:NSUTF8StringEncoding];})`;
let probeError;
let output;
try {
  output = cp.execFileSync(
    'xcrun',
    [
      'lldb',
      '-p',
      processMatch[1],
      '-o',
      'expr -l objc++ -- @import UIKit;',
      '-o',
      'expr -l objc++ -O -- ' + expression,
      '-o',
      'detach',
      '-o',
      'quit',
    ],
    { encoding: 'utf8', timeout: 20000, maxBuffer: 1024 * 1024 },
  );
} catch (error) {
  probeError = error;
  output = String(error.stdout || '');
}
let debuggerRestoredRunningState = false;
const after = processState();
if (after.status.startsWith('T')) {
  if (
    before.executable !== after.executable ||
    !output.includes('Process ' + pid + ' detached')
  )
    throw Error(
      'Host remained stopped without confirmed debugger detach; inspect before continuing',
    );
  process.kill(pid, 'SIGCONT');
  debuggerRestoredRunningState = true;
  if (processState().status.startsWith('T'))
    throw Error('Native probe could not restore its own paused process');
}
if (probeError)
  throw Error('Native expression failed after debugger cleanup: ' + output);
const line = output
  .split('\n')
  .find(value => value.startsWith('[{') || value === '[]');
if (!line) throw Error('Native input observation missing');
const fields = JSON.parse(line);
const result = {
  device: udid,
  fields,
  debuggerRestoredRunningState,
  checkedAt: new Date().toISOString(),
};
fs.writeFileSync(
  '.htyf-migration/tag-input-' + label + '.json',
  JSON.stringify(result, null, 2) + '\n',
);
console.log(JSON.stringify(result));
if (fields.length !== 1) process.exitCode = 1;
