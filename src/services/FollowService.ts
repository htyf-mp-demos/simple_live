// 关注服务
import { EventEmitter } from 'events';
import { DBService, FollowData } from './DBService';
import { FollowUser, FollowUserTag } from '../models/FollowUser';
import { Sites } from '../app/sites';
import { LocalStorageService } from './LocalStorageService';
import { parseFollowTransfer } from './followTransfer';
import { readLogicalCpuCount } from './logicalCpuCount';

export class FollowService extends EventEmitter {
  private static instance: FollowService;
  private db: DBService;
  private storage: LocalStorageService;
  private updateTimer: ReturnType<typeof setInterval> | null = null;

  private generation = 0;
  private timerGeneration = 0;
  private timerConfiguration = '';
  private refreshTask?: Promise<void>;

  followList: FollowUser[] = [];
  liveList: FollowUser[] = [];
  notLiveList: FollowUser[] = [];
  followTagList: FollowUserTag[] = [];
  curTagFollowList: FollowUser[] = [];

  updating = false;
  updatedCount = 0;

  private constructor() {
    super();
    this.db = DBService.getInstance();
    this.storage = LocalStorageService.getInstance();
  }

  static getInstance(): FollowService {
    if (!FollowService.instance) {
      FollowService.instance = new FollowService();
    }
    return FollowService.instance;
  }

  // 添加关注
  async addFollow(follow: FollowUser): Promise<void> {
    await this.db.addFollow(follow);
  }

  private async changeFollowData(
    transform: (data: FollowData) => FollowData,
  ): Promise<void> {
    const next = await this.db.updateFollowData(transform);
    // Only a successful commit retires the old refresh and replaces the visible snapshot.
    this.generation++;
    this.refreshTask = undefined;
    this.updating = false;
    const cached = new Map(this.followList.map(item => [item.id, item]));
    this.followList = next.follows.map(item => {
      const current = cached.get(item.id);
      return current
        ? {
            ...item,
            liveStatus: current.liveStatus,
            liveStartTime: current.liveStartTime,
          }
        : item;
    });
    this.followTagList = next.tags;
    this.filterData();
  }

  private validTagName(
    name: string,
    tags: FollowUserTag[],
    id?: string,
  ): string {
    const value = name.trim();
    if (!value) throw new Error('标签名不能为空');
    if (['全部', '直播中', '未开播'].includes(value))
      throw new Error('标签名与默认标签重复');
    if (tags.some(tag => tag.id !== id && tag.tag === value))
      throw new Error('标签名重复');
    return value;
  }

  async addFollowUserTag(tagName: string): Promise<FollowUserTag> {
    let tag!: FollowUserTag;
    await this.changeFollowData(data => {
      tag = {
        id: `tag_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`,
        tag: this.validTagName(tagName, data.tags),
        userId: [],
        order: data.tags.length,
      };
      return { ...data, tags: [...data.tags, tag] };
    });
    return tag;
  }

  async delFollowUserTag(tag: FollowUserTag): Promise<void> {
    await this.changeFollowData(data => ({
      tags: data.tags.filter(item => item.id !== tag.id),
      follows: data.follows.map(item =>
        item.tag === tag.tag || tag.userId.includes(item.id)
          ? { ...item, tag: '全部' }
          : item,
      ),
    }));
  }

  async removeFollow(item: FollowUser): Promise<void> {
    await this.changeFollowData(data => ({
      follows: data.follows.filter(follow => follow.id !== item.id),
      tags: data.tags.map(tag => ({
        ...tag,
        userId: tag.userId.filter(id => id !== item.id),
      })),
    }));
  }

  async getAllTagList(): Promise<void> {
    this.followTagList = await this.db.getFollowTagList();
  }

  async updateFollowUserTag(tag: FollowUserTag): Promise<void> {
    await this.db.updateFollowTag(tag);
    this.followTagList = this.followTagList.map(item =>
      item.id === tag.id ? tag : item,
    );
    this.emit('updated');
  }

  async renameFollowTag(id: string, name: string): Promise<void> {
    await this.changeFollowData(data => {
      const old = data.tags.find(tag => tag.id === id);
      if (!old) throw new Error('标签不存在');
      const value = this.validTagName(name, data.tags, id);
      return {
        tags: data.tags.map(tag =>
          tag.id === id ? { ...tag, tag: value } : tag,
        ),
        follows: data.follows.map(item =>
          item.tag === old.tag || old.userId.includes(item.id)
            ? { ...item, tag: value }
            : item,
        ),
      };
    });
  }

  async setItemTag(item: FollowUser, targetId: string): Promise<void> {
    await this.changeFollowData(data => {
      const target =
        targetId === '0'
          ? undefined
          : data.tags.find(tag => tag.id === targetId);
      if (targetId !== '0' && !target) throw new Error('标签不存在');
      if (!data.follows.some(follow => follow.id === item.id))
        throw new Error('关注不存在');
      return {
        tags: data.tags.map(tag => ({
          ...tag,
          userId:
            tag.id === targetId
              ? [...new Set([...tag.userId, item.id])]
              : tag.userId.filter(id => id !== item.id),
        })),
        follows: data.follows.map(follow =>
          follow.id === item.id
            ? { ...follow, tag: target?.tag || '全部' }
            : follow,
        ),
      };
    });
  }

  async moveFollowTag(
    id: string,
    index: number,
    expectedIds?: readonly string[],
  ): Promise<void> {
    const order = expectedIds ? [...expectedIds] : undefined;
    await this.changeFollowData(data => {
      if (
        order &&
        (data.tags.length !== order.length ||
          data.tags.some((tag, position) => tag.id !== order[position]))
      )
        throw new Error('标签列表已变更，请重试');
      const from = data.tags.findIndex(tag => tag.id === id);
      if (
        from < 0 ||
        !Number.isInteger(index) ||
        index < 0 ||
        index >= data.tags.length
      )
        throw new Error('标签顺序无效');
      const tags = [...data.tags],
        [tag] = tags.splice(from, 1);
      tags.splice(index, 0, tag);
      return { ...data, tags: tags.map((item, order) => ({ ...item, order })) };
    });
  }

  // 根据标签筛选数据
  filterDataByTag(tag: FollowUserTag): void {
    this.curTagFollowList = [];
    const toRemove: string[] = [];

    for (const id of tag.userId) {
      const follow = this.followList.find(x => x.id === id);
      if (follow) {
        this.curTagFollowList.push(follow);
      } else {
        toRemove.push(id);
      }
    }

    // 移除不存在的 userId
    tag.userId = tag.userId.filter(id => !toRemove.includes(id));

    if (toRemove.length > 0) {
      this.db.updateFollowTag(tag);
    }

    // 按直播状态排序
    this.curTagFollowList.sort(
      (a, b) => (b.liveStatus || 0) - (a.liveStatus || 0),
    );
  }

  // Local reloads retire older network results; simultaneous refreshes share one queue.
  loadData(updateStatus = true): Promise<void> {
    if (updateStatus && this.refreshTask) return this.refreshTask;
    const generation = ++this.generation;
    if (!updateStatus) {
      this.refreshTask = undefined;
      this.updating = false;
    }
    const task = this.loadCurrentData(updateStatus, generation);
    if (updateStatus) {
      this.refreshTask = task;
      const release = () => {
        if (this.refreshTask === task) this.refreshTask = undefined;
      };
      void task.then(release, release);
    }
    return task;
  }

  private async loadCurrentData(
    updateStatus: boolean,
    generation: number,
  ): Promise<void> {
    const [follows, tags] = await Promise.all([
      this.db.getFollowList(),
      this.db.getFollowTagList(),
    ]);
    if (generation !== this.generation) return;
    this.followList = follows;
    this.followTagList = tags;
    if (!updateStatus || follows.length === 0) {
      this.updating = false;
      this.curTagFollowList = [];
      this.filterData();
      return;
    }
    await this.startUpdateStatus(generation);
  }

  async getOptimalConcurrency(): Promise<number> {
    const value = Number(
      await this.storage.getValue(
        LocalStorageService.kUpdateFollowThreadCount,
        4,
      ),
    );
    if (value === 0) {
      const cores = await readLogicalCpuCount();
      return Math.max(4, Math.min(20, Math.round(cores * 2.5)));
    }
    return Number.isInteger(value) && value >= 1 && value <= 20 ? value : 4;
  }

  private interleaveByPlatform(items: FollowUser[]): FollowUser[] {
    const grouped = new Map<string, FollowUser[]>();
    for (const item of items) {
      if (!grouped.has(item.siteId)) grouped.set(item.siteId, []);
      grouped.get(item.siteId)!.push(item);
    }
    const result: FollowUser[] = [];
    for (let index = 0; result.length < items.length; index++) {
      for (const group of grouped.values())
        if (group[index]) result.push(group[index]);
    }
    return result;
  }

  async startUpdateStatus(generation = this.generation): Promise<void> {
    this.updatedCount = 0;
    this.updating = true;
    this.emit('updated');
    try {
      const concurrency = await this.getOptimalConcurrency();
      if (generation !== this.generation) return;
      const queue = this.interleaveByPlatform(this.followList);
      let next = 0;
      const worker = async () => {
        while (generation === this.generation && next < queue.length) {
          const item = queue[next++];
          await this.updateLiveStatus(item, generation);
        }
      };
      await Promise.all(
        Array.from({ length: Math.min(concurrency, queue.length) }, worker),
      );
    } finally {
      if (generation === this.generation) {
        this.updating = false;
        this.filterData();
      }
    }
  }

  async updateLiveStatus(
    item: FollowUser,
    generation = this.generation,
  ): Promise<void> {
    try {
      const site = Sites.allSites[item.siteId];
      if (!site) throw new Error('直播平台不存在');
      const living = await site.liveSite.getLiveStatus(item.roomId);
      if (generation !== this.generation) return;
      const detail = living
        ? await site.liveSite.getRoomDetail(item.roomId)
        : undefined;
      if (generation !== this.generation) return;
      item.liveStatus = living ? 2 : 1;
      item.liveStartTime = detail?.showTime;
    } catch {
      if (generation !== this.generation) return;
      item.liveStatus = 0;
      item.liveStartTime = undefined;
    } finally {
      if (generation === this.generation) this.updatedCount++;
    }
  }

  filterData(): void {
    this.followList = [...this.followList].sort(
      (a, b) => (b.liveStatus || 0) - (a.liveStatus || 0),
    );
    this.liveList = this.followList.filter(x => x.liveStatus === 2);
    this.notLiveList = this.followList.filter(x => x.liveStatus === 1);
    this.emit('updated');
  }

  // 导出为 JSON
  generateJson(): string {
    const data = this.followList.map(item => ({
      siteId: item.siteId,
      id: item.id,
      roomId: item.roomId,
      userName: item.userName,
      face: item.face,
      addTime: item.addTime,
      tag: item.tag,
    }));
    return JSON.stringify(data);
  }

  /** Merge the source file format without replacing unrelated follows/settings. */
  async inputJson(content: string): Promise<void> {
    const incoming = parseFollowTransfer(content);
    if (!incoming.length) return;
    await this.changeFollowData(data => {
      const follows = new Map(data.follows.map(item => [item.id, item]));
      const tags = data.tags.map(tag => ({ ...tag, userId: [...tag.userId] }));
      for (const follow of incoming) {
        if (follow.tag !== '全部') {
          let tag = tags.find(item => item.tag === follow.tag);
          if (!tag) {
            tag = {
              id: `tag_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`,
              tag: follow.tag,
              userId: [],
              order: tags.length,
            };
            tags.push(tag);
          }
          if (!tag.userId.includes(follow.id)) tag.userId.push(follow.id);
        }
        follows.set(follow.id, follow);
      }
      return { follows: [...follows.values()], tags };
    });
  }

  /** Repeated unrelated storage notifications do not postpone the existing timer. */
  async initTimer(): Promise<void> {
    const generation = ++this.timerGeneration;
    const [enabled, rawMinutes] = await Promise.all([
      this.storage.getValue(LocalStorageService.kAutoUpdateFollowEnable, false),
      this.storage.getValue(LocalStorageService.kUpdateFollowDuration, 10),
    ]);
    if (generation !== this.timerGeneration) return;
    const minutes =
      Number.isInteger(rawMinutes) && rawMinutes > 0 && rawMinutes < 1440
        ? rawMinutes
        : 10;
    const configuration = `${enabled}:${minutes}`;
    if (configuration === this.timerConfiguration) return;
    if (this.updateTimer) clearInterval(this.updateTimer);
    this.updateTimer = null;
    this.timerConfiguration = configuration;
    if (enabled) {
      this.updateTimer = setInterval(() => {
        void this.loadData().catch(() => {
          /* A later scheduled/manual refresh can retry. */
        });
      }, minutes * 60000);
    }
  }

  destroy(): void {
    this.timerGeneration++;
    this.generation++;
    this.refreshTask = undefined;
    this.updating = false;
    this.timerConfiguration = '';
    if (this.updateTimer) clearInterval(this.updateTimer);
    this.updateTimer = null;
  }
}
