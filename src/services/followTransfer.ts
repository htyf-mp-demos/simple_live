import { FollowUser } from '../models/FollowUser';

/** Original seven-field follow-list JSON. Validate all rows before touching storage. */
export function parseFollowTransfer(content: string): FollowUser[] {
  const parsed: unknown = JSON.parse(content.replace(/^\uFEFF/, ''));
  if (!Array.isArray(parsed)) throw new Error('关注列表格式不正确');
  return parsed.map(value => {
    if (!value || typeof value !== 'object' || Array.isArray(value))
      throw new Error('关注记录格式不正确');
    const row = value as Record<string, unknown>;
    for (const field of [
      'siteId',
      'id',
      'roomId',
      'userName',
      'face',
      'addTime',
    ]) {
      if (typeof row[field] !== 'string')
        throw new Error('关注记录缺少必要字段');
    }
    if (!row.id || !row.roomId || !row.siteId)
      throw new Error('关注记录缺少标识');
    const addTime = row.addTime as string;
    // Hermes accepts ISO milliseconds; keep the source's six digits in the actual data.
    const date = addTime.replace(' ', 'T').replace(/(\.\d{3})\d+/, '$1');
    if (
      !/^-?\d{4,6}-\d{2}-\d{2}(?:[ T].*)?$/.test(addTime) ||
      !Number.isFinite(new Date(date).getTime())
    )
      throw new Error('关注记录时间格式不正确');
    if (row.tag != null && typeof row.tag !== 'string')
      throw new Error('关注标签格式不正确');
    return {
      siteId: row.siteId as string,
      id: row.id as string,
      roomId: row.roomId as string,
      userName: row.userName as string,
      face: row.face as string,
      addTime,
      tag: (row.tag as string | null | undefined) ?? '全部',
    };
  });
}
