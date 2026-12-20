/** An iOS share completion can be Copy or an arbitrary extension. Only the
 * system Save to Files activity supports saved feedback. No user payload. */
export interface FileActivityOutcome {
  status: 'cancelled' | 'completed' | 'saved';
}
export function fileActivityOutcome(
  result: { action: string; activityType?: string | null },
  sharedAction: string,
): FileActivityOutcome {
  if (result.action !== sharedAction) return { status: 'cancelled' };
  return {
    status:
      result.activityType === 'com.apple.DocumentManagerUICore.SaveToFiles'
        ? 'saved'
        : 'completed',
  };
}
