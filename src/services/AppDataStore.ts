import {
  DATABASE_KEYS,
  isConfigurationKey,
  SHIELD_PREFIX,
} from './storageKeys';

/** 固定应用命名空间，不与宿主或其他小程序共享默认 MMKV 实例。 */
export const APP_STORAGE_ID = 'htyf.plugin_live.storage.v1';
const SNAPSHOT_KEY = 'state';

export interface StringStorage {
  getString: (key: string) => string | undefined;
  set: (key: string, value: string) => unknown;
}

interface StoredState {
  version: 1;
  values: Record<string, unknown>;
}

export interface ConfigurationSnapshot {
  config: Record<string, unknown>;
  shield: Record<string, string>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

/**
 * MMKV 上的应用数据事务。每次读写读取最新快照，避免热重载保留的 JS 实例覆盖新数据。
 * 初始化只读导入旧数据；失败时不写迁移标记且允许重试，不删除旧文件。
 * 配置导入一次提交，格式错误或磁盘写入失败时保留原快照。
 */
export class AppDataStore {
  private initializing?: Promise<void>;
  private readonly listeners = new Set<() => void>();

  /** 所有成功事务（包括同步、导入和重置）统一通知设置消费者。 */
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  constructor(
    private readonly storage: StringStorage,
    private readonly readLegacy: () => Promise<Record<string, unknown>>,
  ) {}

  initialize = (): Promise<void> => {
    if (!this.initializing) {
      this.initializing = this.prepare().catch(error => {
        this.initializing = undefined;
        throw error;
      });
    }
    return this.initializing;
  };

  private readState(): StoredState | undefined {
    const raw = this.storage.getString(SNAPSHOT_KEY);
    if (raw === undefined) return undefined;
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      throw new Error('本地数据无法读取，请保留旧数据后重试');
    }
    if (!isRecord(parsed) || parsed.version !== 1 || !isRecord(parsed.values)) {
      throw new Error('本地数据版本不支持，请勿重置数据');
    }
    return { version: 1, values: parsed.values };
  }

  private async prepare(): Promise<void> {
    if (this.readState()) return;
    const legacy = await this.readLegacy();
    // 另一个 JS 实例可能在文件读取期间完成初始化或写入；其结果优先。
    if (!this.readState()) this.write(legacy);
  }

  private write(values: Record<string, unknown>) {
    const json = JSON.stringify({ version: 1, values });
    this.storage.set(SNAPSHOT_KEY, json);
    for (const listener of this.listeners) {
      try {
        listener();
      } catch {
        /* 消费者异常不能把已提交事务变成失败。 */
      }
    }
  }

  async getValue<T>(key: string, defaultValue: T): Promise<T> {
    await this.initialize();
    const values = this.readState()!.values;
    return Object.hasOwn(values, key) ? (values[key] as T) : defaultValue;
  }

  /** 同步读取一致快照，返回解析后的独立对象，不向调用者暴露 MMKV 原始值。 */
  async readValues(): Promise<Record<string, unknown>> {
    await this.initialize();
    return this.readState()!.values;
  }

  /** 同步恢复在最新快照上计算，并以一次 MMKV 写入提交；转换失败不清空旧数据。 */
  async updateValues(
    transform: (
      values: Readonly<Record<string, unknown>>,
    ) => Record<string, unknown>,
  ): Promise<void> {
    await this.initialize();
    this.write(transform(this.readState()!.values));
  }

  async setValue<T>(key: string, value: T): Promise<void> {
    await this.initialize();
    if (value === undefined) throw new Error('不能保存未定义的配置值');
    const state = this.readState()!;
    // JSON 校验先于唯一一次原子写入；字符串（包括纯数字密码）不再被当作 JSON 数值。
    this.write({ ...state.values, [key]: value });
  }

  async removeValue(key: string): Promise<void> {
    await this.initialize();
    const state = this.readState()!;
    delete state.values[key];
    this.write(state.values);
  }

  async getShieldList(): Promise<Set<string>> {
    await this.initialize();
    return new Set(
      Object.entries(this.readState()!.values)
        .filter(
          ([key, value]) =>
            key.startsWith(SHIELD_PREFIX) && typeof value === 'string',
        )
        .map(([, value]) => value as string),
    );
  }

  async clearShield(): Promise<void> {
    await this.initialize();
    this.write(
      Object.fromEntries(
        Object.entries(this.readState()!.values).filter(
          ([key]) => !key.startsWith(SHIELD_PREFIX),
        ),
      ),
    );
  }

  async exportConfiguration(): Promise<ConfigurationSnapshot> {
    await this.initialize();
    const config: Record<string, unknown> = {};
    const shield: Record<string, string> = {};
    for (const [key, value] of Object.entries(this.readState()!.values)) {
      if (key.startsWith(SHIELD_PREFIX) && typeof value === 'string')
        shield[key.slice(SHIELD_PREFIX.length)] = value;
      else if (isConfigurationKey(key)) config[key] = value;
    }
    return { config, shield };
  }

  async importConfiguration(data: unknown): Promise<void> {
    if (!isRecord(data) || !isRecord(data.config) || !isRecord(data.shield))
      throw new Error('配置文件格式不正确');
    const config = data.config;
    if (
      Object.keys(config).some(
        key => DATABASE_KEYS.has(key) || key.startsWith(SHIELD_PREFIX),
      )
    ) {
      throw new Error('配置文件包含关注或历史数据，请使用数据同步导入');
    }
    if (Object.values(data.shield).some(value => typeof value !== 'string'))
      throw new Error('屏蔽词格式不正确');
    await this.initialize();
    const retained = Object.fromEntries(
      Object.entries(this.readState()!.values).filter(
        ([key]) => !isConfigurationKey(key),
      ),
    );
    const shields = Object.fromEntries(
      Object.entries(data.shield).map(([key, value]) => [
        SHIELD_PREFIX + key.replace(new RegExp(`^${SHIELD_PREFIX}`), ''),
        value,
      ]),
    );
    this.write({ ...retained, ...config, ...shields });
  }

  async resetConfiguration(): Promise<void> {
    await this.initialize();
    this.write(
      Object.fromEntries(
        Object.entries(this.readState()!.values).filter(
          ([key]) => !isConfigurationKey(key),
        ),
      ),
    );
  }
}
