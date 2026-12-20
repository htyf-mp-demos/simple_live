export interface PageResult<T> {
  items: T[];
  hasMore: boolean;
}

export interface PageState<T> {
  items: T[];
  nextPage: number;
  loading: boolean;
  refreshing: boolean;
  hasMore: boolean;
  error: string | null;
}

/**
 * 分页请求状态：页码只在成功后递增，刷新使旧请求失效。
 * getPage 从 1 开始；订阅返回取消函数；离开页面时调用 cancel 忽略未完成响应。
 */
export class PagedList<T> {
  private state: PageState<T> = {
    items: [],
    nextPage: 1,
    loading: true,
    refreshing: false,
    hasMore: true,
    error: null,
  };
  private listeners = new Set<() => void>();
  private generation = 0;
  private pending = false;

  constructor(
    private readonly getPage: (page: number) => Promise<PageResult<T>>,
  ) {}

  getSnapshot = () => this.state;

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  private update(patch: Partial<PageState<T>>) {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach(listener => listener());
  }

  refresh = () => this.load(true);

  loadMore = () => {
    if (this.pending || !this.state.hasMore) return Promise.resolve();
    return this.load(false);
  };

  cancel = () => {
    this.generation++;
    this.pending = false;
  };

  private async load(refresh: boolean) {
    const generation = ++this.generation;
    const page = refresh ? 1 : this.state.nextPage;
    this.pending = true;
    this.update({
      loading: true,
      refreshing: refresh,
      error: null,
      ...(refresh ? { items: [], nextPage: 1, hasMore: true } : {}),
    });
    try {
      const result = await this.getPage(page);
      if (generation !== this.generation) return;
      if (!result || !Array.isArray(result.items))
        throw new Error('读取直播列表失败');
      this.update({
        items: refresh ? result.items : [...this.state.items, ...result.items],
        nextPage: page + 1,
        hasMore: result.hasMore !== false && result.items.length > 0,
      });
    } catch (error) {
      if (generation !== this.generation) return;
      this.update({
        error: error instanceof Error ? error.message : String(error),
      });
    } finally {
      if (generation === this.generation) {
        this.pending = false;
        this.update({ loading: false, refreshing: false });
      }
    }
  }
}
