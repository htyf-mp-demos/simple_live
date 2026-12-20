import { FollowUser, FollowUserTag } from '../models/FollowUser';
import { History } from '../models/History';
import { DATABASE_KEYS, SHIELD_PREFIX, storageKeys } from './storageKeys';

export type SyncKind = 'follows' | 'tags' | 'history' | 'shield' | 'account';
export interface SyncSelection {
  follows: boolean;
  history: boolean;
  shield: boolean;
  account: boolean;
}
export const allSyncData: SyncSelection = {
  follows: true,
  history: true,
  shield: true,
  account: true,
};
export interface SyncData {
  follows?: FollowUser[];
  tags?: FollowUserTag[];
  history?: History[];
  shield?: string[];
  account?: { cookie: string };
  settings?: Record<string, unknown>;
}
export interface SyncStorage {
  readValues(): Promise<Record<string, unknown>>;
  updateValues(
    transform: (
      values: Readonly<Record<string, unknown>>,
    ) => Record<string, unknown>,
  ): Promise<void>;
}

export function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}
function list(value: unknown): unknown[] {
  if (!Array.isArray(value)) throw new Error('同步数据格式不正确');
  return value;
}
function text(value: unknown): string {
  if (typeof value !== 'string') throw new Error('同步数据字段格式不正确');
  return value;
}
function nonempty(value: unknown): string {
  const result = text(value);
  if (!result) throw new Error('同步记录缺少标识');
  return result;
}

/** 解析时兼容 JS 毫秒，存储及导出保留 Dart DateTime 的六位微秒精度。 */
export function wireDate(value: unknown): string {
  const input = text(value).replace(' ', 'T');
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(input))
    throw new Error('同步记录时间格式不正确');
  const date = new Date(input.replace(/(\.\d{3})\d+/, '$1'));
  if (!Number.isFinite(date.getTime()))
    throw new Error('同步记录时间格式不正确');
  const fraction = /\.(\d+)/.exec(input)?.[1] || '';
  return fraction.length > 3
    ? date
        .toISOString()
        .replace(/\.\d{3}Z$/, `.${fraction.slice(0, 6).padEnd(6, '0')}Z`)
    : date.toISOString();
}

function compareWireTime(a: string, b: string): number {
  const milliseconds = (value: string) =>
    new Date(value.replace(/(\.\d{3})\d+/, '$1')).getTime();
  const micros = (value: string) =>
    Number((/\.\d{3}(\d{1,3})?Z$/.exec(value)?.[1] || '').padEnd(3, '0'));
  return milliseconds(a) - milliseconds(b) || micros(a) - micros(b);
}
function base(value: unknown) {
  if (!record(value)) throw new Error('同步记录格式不正确');
  return {
    id: nonempty(value.id),
    roomId: nonempty(value.roomId),
    siteId: nonempty(value.siteId),
    userName: text(value.userName),
    face: text(value.face),
  };
}
export function parseFollows(value: unknown): FollowUser[] {
  return list(value).map(item => {
    const common = base(item),
      row = item as Record<string, unknown>;
    return {
      ...common,
      addTime: wireDate(row.addTime),
      tag: row.tag == null ? '全部' : text(row.tag),
    };
  });
}
export function parseTags(value: unknown): FollowUserTag[] {
  return list(value).map((item, order) => {
    if (!record(item)) throw new Error('同步标签格式不正确');
    return {
      id: nonempty(item.id),
      tag: text(item.tag),
      userId: list(item.userId).map(text),
      order,
    };
  });
}
export function parseHistory(value: unknown): History[] {
  return list(value).map(item => ({
    ...base(item),
    updateTime: wireDate((item as Record<string, unknown>).updateTime),
  }));
}
export function parseShield(value: unknown): string[] {
  return [
    ...new Set(
      list(value)
        .map(text)
        .map(word => word.trim())
        .filter(Boolean),
    ),
  ];
}
export function parseAccount(value: unknown): { cookie: string } {
  if (!record(value)) throw new Error('同步账号格式不正确');
  return { cookie: text(value.cookie) };
}
export function parseSettings(value: unknown): Record<string, unknown> {
  if (
    !record(value) ||
    Object.keys(value).some(
      key =>
        DATABASE_KEYS.has(key) ||
        key.startsWith(SHIELD_PREFIX) ||
        ['__proto__', 'prototype', 'constructor'].includes(key),
    )
  )
    throw new Error('同步设置格式不正确');
  for (const key of [
    storageKeys.kBilibiliCookie,
    storageKeys.kDouyinCookie,
    storageKeys.kWebDAVUri,
    storageKeys.kWebDAVUser,
    storageKeys.kWebDAVPassword,
  ]) {
    if (Object.hasOwn(value, key) && typeof value[key] !== 'string')
      throw new Error('同步账号配置格式不正确');
  }
  return value;
}

function mergeById<T extends { id: string }>(
  local: T[],
  incoming: T[],
  overlay: boolean,
): T[] {
  const result = new Map((overlay ? [] : local).map(item => [item.id, item]));
  for (const item of incoming) result.set(item.id, item);
  return [...result.values()];
}
function mergeHistory(local: History[], incoming: History[], overlay: boolean) {
  const result = new Map((overlay ? [] : local).map(item => [item.id, item]));
  for (const item of incoming) {
    const old = result.get(item.id);
    if (!old || compareWireTime(old.updateTime, item.updateTime) <= 0)
      result.set(item.id, item);
  }
  return [...result.values()].sort((a, b) =>
    compareWireTime(b.updateTime, a.updateTime),
  );
}

/** Wire payload 与原版各端一致。接收数据完整校验后才执行唯一一次原子写入。 */
export class SyncDataService {
  constructor(
    private readonly storage: SyncStorage,
    private readonly changed: () => Promise<void> = async () => {},
  ) {}

  async snapshot(): Promise<Required<SyncData>> {
    const values = await this.storage.readValues();
    const settings = Object.fromEntries(
      Object.entries(values).filter(
        ([key]) => !DATABASE_KEYS.has(key) && !key.startsWith(SHIELD_PREFIX),
      ),
    );
    return {
      follows: parseFollows(values.followList || []),
      tags: parseTags(
        ((values.followTagList as FollowUserTag[]) || [])
          .slice()
          .sort((a, b) => (a.order || 0) - (b.order || 0)),
      ),
      history: parseHistory(values.historyList || []),
      shield: parseShield(
        Object.entries(values)
          .filter(([key]) => key.startsWith(SHIELD_PREFIX))
          .map(([, value]) => value),
      ),
      account: {
        cookie:
          typeof values[storageKeys.kBilibiliCookie] === 'string'
            ? (values[storageKeys.kBilibiliCookie] as string)
            : '',
      },
      settings,
    };
  }

  async content(kind: SyncKind): Promise<string> {
    const data = await this.snapshot();
    return JSON.stringify(data[kind]);
  }

  async receive(
    kind: SyncKind,
    content: string,
    overlay: boolean,
  ): Promise<void> {
    let raw: unknown;
    try {
      raw = JSON.parse(content);
    } catch {
      throw new Error('同步数据不是有效 JSON');
    }
    const parser = {
      follows: parseFollows,
      tags: parseTags,
      history: parseHistory,
      shield: parseShield,
      account: parseAccount,
    }[kind];
    const data = { [kind]: parser(raw) } as SyncData;
    await this.apply(data, { ...allSyncData }, overlay);
  }

  async restore(data: SyncData, selection: SyncSelection): Promise<void> {
    // WebDAV: 关注/标签云端优先；历史保留较新；屏蔽词合并；设置整体恢复。
    await this.apply(data, selection, false, true);
  }

  private async apply(
    data: SyncData,
    selection: SyncSelection,
    overlay: boolean,
    webDAV = false,
  ): Promise<void> {
    // 不依赖调用者已校验，避免半份坏备份清空本地关注。
    const follows =
      data.follows !== undefined && selection.follows
        ? parseFollows(data.follows)
        : undefined;
    const tags =
      data.tags !== undefined && selection.follows
        ? parseTags(data.tags)
        : undefined;
    const history =
      data.history !== undefined && selection.history
        ? parseHistory(data.history)
        : undefined;
    const shield =
      data.shield !== undefined && selection.shield
        ? parseShield(data.shield)
        : undefined;
    const account =
      data.account !== undefined && selection.account
        ? parseAccount(data.account)
        : undefined;
    const settings =
      data.settings !== undefined ? parseSettings(data.settings) : undefined;
    await this.storage.updateValues(current => {
      const values = { ...current };
      if (settings) {
        for (const key of Object.keys(values))
          if (!DATABASE_KEYS.has(key) && !key.startsWith(SHIELD_PREFIX))
            delete values[key];
        Object.assign(values, settings);
        // 原版选择项的意图：不勾选账号时，Settings.json 也不能间接恢复 Cookie。
        if (!selection.account) {
          if (Object.hasOwn(current, storageKeys.kBilibiliCookie))
            values[storageKeys.kBilibiliCookie] =
              current[storageKeys.kBilibiliCookie];
          else delete values[storageKeys.kBilibiliCookie];
        }
      }
      if (follows)
        values.followList = mergeById(
          parseFollows(current.followList || []),
          follows,
          overlay || webDAV,
        );
      if (tags)
        values.followTagList = mergeById(
          parseTags(current.followTagList || []),
          tags,
          overlay || webDAV,
        );
      if (history)
        values.historyList = mergeHistory(
          parseHistory(current.historyList || []),
          history,
          overlay,
        );
      if (shield) {
        if (overlay)
          for (const key of Object.keys(values))
            if (key.startsWith(SHIELD_PREFIX)) delete values[key];
        for (const word of shield) values[SHIELD_PREFIX + word] = word;
      }
      if (account) values[storageKeys.kBilibiliCookie] = account.cookie;
      return values;
    });
    await this.changed();
  }
}
