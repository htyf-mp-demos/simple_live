import { PagedList } from './PagedList';
import { LiveRoomItem } from '../pages/home/core/model/liveRoomItem';
import {
  LiveAnchorItem,
  LiveSearchAnchorResult,
  LiveSearchRoomResult,
} from '../pages/home/core/model/liveSearchResult';

export type SearchMode = 0 | 1;
export type SearchItem =
  | { kind: 'room'; value: LiveRoomItem }
  | { kind: 'anchor'; value: LiveAnchorItem };
export interface SearchClient {
  searchRooms: (keyword: string, page: number) => Promise<LiveSearchRoomResult>;
  searchAnchors: (
    keyword: string,
    page: number,
  ) => Promise<LiveSearchAnchorResult>;
}
interface SearchPageEntry {
  paging: PagedList<SearchItem>;
  started: boolean;
}
interface SearchState {
  siteId: string;
  keyword: string;
  mode: SearchMode;
  revision: number;
  pages: Readonly<Record<string, SearchPageEntry>>;
}

/** 对应原版每平台 SearchListController：新查询清理旧结果，切平台只在需要时请求。 */
export class SearchSession {
  private state: SearchState;
  private readonly listeners = new Set<() => void>();
  constructor(
    private readonly clients: Readonly<Record<string, SearchClient>>,
  ) {
    this.state = {
      siteId: Object.keys(clients)[0] || '',
      keyword: '',
      mode: 0,
      revision: 0,
      pages: this.makePages('', 0),
    };
  }
  getSnapshot = () => this.state;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  private makePages(
    keyword: string,
    mode: SearchMode,
  ): Record<string, SearchPageEntry> {
    return Object.fromEntries(
      Object.entries(this.clients).map(([id, client]) => [
        id,
        {
          started: false,
          paging: new PagedList<SearchItem>(async page => {
            if (mode === 1) {
              const result = await client.searchAnchors(keyword, page);
              if (!result || !Array.isArray(result.items))
                throw new Error('主播搜索结果格式不正确');
              return {
                hasMore: result.hasMore,
                items: result.items.map(value => ({
                  kind: 'anchor' as const,
                  value,
                })),
              };
            }
            const result = await client.searchRooms(keyword, page);
            if (!result || !Array.isArray(result.items))
              throw new Error('房间搜索结果格式不正确');
            return {
              hasMore: result.hasMore,
              items: result.items.map(value => ({
                kind: 'room' as const,
                value,
              })),
            };
          }),
        },
      ]),
    );
  }
  submit(keyword: string, mode: SearchMode): Promise<void> {
    // Flutter doSearch 仅在 text.isEmpty 时返回，不自行修改用户的查询文本。
    if (keyword.length === 0) return Promise.resolve();
    for (const page of Object.values(this.state.pages)) page.paging.cancel();
    this.state = {
      ...this.state,
      keyword,
      mode,
      revision: this.state.revision + 1,
      pages: this.makePages(keyword, mode),
    };
    this.emit();
    return this.ensureSite(this.state.siteId);
  }
  selectSite(siteId: string): Promise<void> {
    if (!this.clients[siteId] || siteId === this.state.siteId)
      return Promise.resolve();
    this.state = { ...this.state, siteId };
    this.emit();
    return this.ensureSite(siteId);
  }
  private ensureSite(siteId: string): Promise<void> {
    const entry = this.state.pages[siteId];
    if (!entry || this.state.keyword.length === 0) return Promise.resolve();
    const page = entry.paging.getSnapshot();
    if (entry.started && !(page.items.length === 0 && page.error))
      return Promise.resolve();
    entry.started = true;
    return entry.paging.refresh();
  }
  private emit() {
    for (const listener of this.listeners) listener();
  }
  dispose = () => {
    for (const page of Object.values(this.state.pages)) page.paging.cancel();
  };
}
