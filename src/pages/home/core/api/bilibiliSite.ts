import axios from '../../../../services/httpClient';
import type { AxiosRequestConfig } from 'axios';
import md5 from 'md5';
import urlParser from 'url-parse';
import { asT } from '../common/convertHelper';
import { LiveCategory, LiveSubCategory } from '../model/liveCategory';
import { LiveCategoryResult } from '../model/liveCategoryResult';
import { LiveRoomDetail } from '../model/liveRoomDetail';
import { LivePlayQuality } from '../model/livePlayQuality';
import { LivePlayUrl } from '../model/livePlayUrl';
import { LiveSearchRoomResult, LiveSearchAnchorResult } from '../model/liveSearchResult';
import { LiveSuperChatMessage } from '../interface/liveSuperChatMessage';

/** Preserve the API stage/code without parsing display text to decide recovery. */
class BilibiliAPIError extends Error {
  constructor(readonly apiCode: number | undefined, action: string, message: string) {
    super(`哔哩哔哩${action}接口 (${apiCode ?? '未知状态'})：${message}`);
  }
}

// Bilibili 直播站点相关API封装
export class BilibiliSite {
  id = "bilibili"; // 站点ID
  name = "哔哩哔哩直播"; // 站点名称
  cookie = ''; // 账号凭据只从用户本机配置加载，禁止随源码或资源包分发。
  userId = 0; // 用户ID
  buvid3 = ""; // buvid3标识
  buvid4 = ""; // buvid4标识

  /** 使用用户本机保存的 Cookie；切换/退出账号时清理旧 uid 和设备标识，不记录凭据。 */
  setUserCookie(cookie: string): void {
    this.cookie = cookie;
    const field = (name: string) => new RegExp(`(?:^|;)\\s*${name}=([^;]*)`).exec(cookie)?.[1] || '';
    this.userId = Number.parseInt(field('DedeUserID'), 10) || 0;
    this.buvid3 = field('buvid3');
    this.buvid4 = field('buvid4');
  }

  // 默认UserAgent
  static kDefaultUserAgent =
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36";
  // 默认Referer
  static kDefaultReferer = "https://live.bilibili.com/";

  // WBI签名相关静态变量
  static kImgKey = '';
  static kSubKey = '';
  private static wbiKeysRequest?: Promise<{ img_key: string; sub_key: string }>;
  // mixinKey算法的映射表
  static mixinKeyEncTab = [
    46,47,18,2,53,8,23,32,15,50,10,31,58,3,45,35,27,43,5,49,33,9,42,19,29,28,14,39,12,38,41,13,37,48,7,16,24,55,40,61,26,17,0,1,60,51,30,4,22,25,54,21,56,59,6,63,57,62,11,36,20,34,44,52
  ];

  /** Each request already supplies this miniapp's chosen account/device Cookie.
   * RN iOS XHR defaults withCredentials=true and otherwise prepends shared-host
   * cookies before appending that header. Keep those stores out of this client;
   * do not clear them or change the host/global Axios defaults.
   */
  private request(url: string, options: AxiosRequestConfig) {
    return axios.get(url, { ...options, withCredentials: false });
  }

  // 获取请求头，自动补全buvid3/4
  async getHeader() {
    if (!this.buvid3) {
      const buvidInfo = await this.getBuvid();
      this.buvid3 = buvidInfo.b_3 || "";
      this.buvid4 = buvidInfo.b_4 || "";
    }
    return this.cookie === ""
      ? {
          "user-agent": BilibiliSite.kDefaultUserAgent,
          "referer": BilibiliSite.kDefaultReferer,
          "cookie": `buvid3=${this.buvid3};buvid4=${this.buvid4};`,
        }
      : {
          "cookie": this.cookie.includes("buvid3")
            ? this.cookie
            : `${this.cookie};buvid3=${this.buvid3};buvid4=${this.buvid4};`,
          "user-agent": BilibiliSite.kDefaultUserAgent,
          "referer": BilibiliSite.kDefaultReferer,
        };
  }

  // 获取直播分区及子分区
  async getCategories(): Promise<LiveCategory[]> {
    const resp = await this.request("https://api.live.bilibili.com/room/v1/Area/getList", {
      params: { need_entrance: 1, parent_id: 0 },
      headers: await this.getHeader(),
    });
    const result = resp.data;
    const categories: LiveCategory[] = [];
    for (const item of result.data) {
      const subs: LiveSubCategory[] = [];
      for (const subItem of item.list) {
        subs.push({
          id: subItem.id.toString(),
          name: asT(subItem.name, ""),
          parentId: asT(subItem.parent_id, ""),
          pic: `${asT(subItem.pic, "")}@100w.png`,
        });
      }
      categories.push({
        children: subs,
        id: item.id.toString(),
        name: asT(item.name, ""),
      });
    }
    return categories;
  }

  // 获取某分区下的直播间列表，带WBI签名
  async getCategoryRooms(category: LiveSubCategory, page = 1): Promise<LiveCategoryResult> {
    try {
      const wbiWebid = await this.getWbiWebid();
      const baseUrl = "https://api.live.bilibili.com/xlive/web-interface/v1/second/getList";
      const url = `${baseUrl}?platform=web&parent_area_id=${category.parentId}&area_id=${category.id}&sort_type=&page=${page}&w_webid=${wbiWebid}`;
      const queryParams = await this.getWbiSign(url);
      const resp = await this.request(baseUrl, {
        params: queryParams,
        headers: await this.getHeader(),
      });
      const result = resp.data;
      this.requireData(result, '分类');
      const hasMore = result?.data?.has_more === 1;
      const items = [];
      for (const item of result?.data?.list || []) {
        items.push({
          roomId: item.roomid.toString(),
          title: item.title.toString(),
          cover: `${item.cover}@400w.jpg`,
          userName: item.uname.toString(),
          online: parseInt(item.online) || 0,
        });
      }
      return { hasMore, items };
    } catch (error) {
      throw error;
    } 
  }

  // 获取直播间支持的清晰度列表
  async getPlayQualities(detail: LiveRoomDetail): Promise<LivePlayQuality[]> {
    const resp = await this.request("https://api.live.bilibili.com/xlive/web-room/v2/index/getRoomPlayInfo", {
      params: {
        room_id: detail.roomId,
        protocol: "0,1",
        format: "0,1,2",
        codec: "0,1",
        platform: "web",
      },
      headers: await this.getHeader(),
    });
    const result = resp.data;
    const qualitiesMap: { [key: number]: string } = {};
    // g_qn_desc为清晰度描述列表，构建映射表
    for (const item of result.data.playurl_info.playurl.g_qn_desc) {
      qualitiesMap[parseInt(item.qn)] = item.desc.toString();
    }
    const qualities: LivePlayQuality[] = [];
    // accept_qn为支持的清晰度编号
    for (const item of result.data.playurl_info.playurl.stream[0].format[0].codec[0].accept_qn) {
      qualities.push({
        quality: qualitiesMap[item] || "未知清晰度",
        data: item,
      });
    }
    return qualities;
  }

  // 获取直播间播放流地址列表
  async getPlayUrls(detail: LiveRoomDetail, quality: LivePlayQuality): Promise<LivePlayUrl> {
    const resp = await this.request("https://api.live.bilibili.com/xlive/web-room/v2/index/getRoomPlayInfo", {
      params: {
        room_id: detail.roomId,
        protocol: "0,1",
        format: "0,2",
        codec: "0",
        platform: "web",
        qn: quality.data,
      },
      headers: await this.getHeader(),
    });
    const result = resp.data;
    const streamList = result.data.playurl_info.playurl.stream;
    const urls: string[] = [];
    // 多层嵌套，遍历所有流、格式、编码，拼接完整播放地址
    for (const streamItem of streamList) {
      for (const formatItem of streamItem.format) {
        for (const codecItem of formatItem.codec) {
          const baseUrl = codecItem.base_url.toString();
          for (const urlItem of codecItem.url_info) {
            urls.push(`${urlItem.host}${baseUrl}${urlItem.extra}`);
          }
        }
      }
    }
    // 优先非mcdn线路
    urls.sort((a, b) => Number(a.includes("mcdn")) - Number(b.includes("mcdn")));
    return {
      urls,
      headers: {
        referer: "https://live.bilibili.com",
        "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/115.0.0.0 Safari/537.36 Edg/115.0.1901.188"
      }
    };
  }

  // 获取推荐直播间列表
  async getRecommendRooms(page = 1): Promise<LiveCategoryResult> {
    const baseUrl = "https://api.live.bilibili.com/xlive/web-interface/v1/second/getListByArea";
    const url = `${baseUrl}?platform=web&sort=online&page_size=30&page=${page}`;
    const data = await this.requestSignedData(url, '推荐');
    if (!Array.isArray(data.list)) throw new Error('哔哩哔哩推荐数据格式异常');
    const items = [];
    for (const item of data.list) {
      if (!item) continue;
      items.push({
        roomId: item.roomid?.toString() || '',
        title: item.title?.toString() || '',
        cover: item.cover ? `${item.cover}@400w.jpg` : '',
        userName: item.uname?.toString() || '',
        online: parseInt(item.online) || 0,
      });
    }
    return { hasMore: data.list.length > 0, items };
  }

  /** Recover one signed request after -352. Share refreshes across Home/room
   * callers; never invalidate keys installed after this request was signed. */
  private async requestSignedData(url: string, action: string) {
    const baseUrl = url.split('?')[0];
    for (let attempt = 0; attempt < 2; attempt++) {
      const { params: queryParams, keys: signedKeys } = await this.getSignedRequest(url);
      const resp = await this.request(baseUrl, {
        params: queryParams,
        headers: await this.getHeader(),
      });
      const result = resp.data;
      if (Number(result?.code) === -352 && attempt === 0) {
        // A long-running miniapp may retain old public signing parameters.
        // Refresh them once and sign this same request again. Keep the user's
        // account/device cookies; a second rejection remains a real error.
        // An older concurrent response must not discard newer keys.
        if (BilibiliSite.kImgKey === signedKeys.img_key && BilibiliSite.kSubKey === signedKeys.sub_key && !BilibiliSite.wbiKeysRequest) {
          BilibiliSite.kImgKey = '';
          BilibiliSite.kSubKey = '';
        }
        try { await this.getWbiKeys(); }
        catch { this.requireData(result, action); }
        continue;
      }
      return this.requireData(result, action);
    }
    throw new Error(`哔哩哔哩${action}请求失败，请重试`);
  }

  // 获取直播间详细信息，包括弹幕服务器、主播信息等
  async getRoomDetail(roomId: string): Promise<LiveRoomDetail> {
    const roomInfo = await this.getRoomInfo(roomId);
    const realRoomId = roomInfo.room_info.room_id.toString();

    const danmuInfoBaseUrl = "https://api.live.bilibili.com/xlive/web-room/v1/index/getDanmuInfo";
    const danmuInfoUrl = `${danmuInfoBaseUrl}?id=${realRoomId}`;
    const roomDanmakuData = await this.requestSignedData(danmuInfoUrl, '弹幕');
    // 获取弹幕服务器host列表
    const serverHosts = (roomDanmakuData.host_list || []).map((e: any) => e.host.toString());

    // 提取开播时间
    const liveStartTime = roomInfo.room_info?.live_start_time?.toString();

    return {
      roomId: realRoomId,
      title: roomInfo.room_info.title.toString(),
      cover: roomInfo.room_info.cover.toString(),
      userName: roomInfo.anchor_info.base_info.uname.toString(),
      userAvatar: `${roomInfo.anchor_info.base_info.face}@100w.jpg`,
      online: asT(roomInfo.room_info.online, 0),
      status: asT(roomInfo.room_info.live_status, 0) === 1, // 1为直播中
      url: `https://live.bilibili.com/${roomId}`,
      introduction: roomInfo.room_info.description.toString(),
      notice: "",
      danmakuData: {
        roomId: parseInt(realRoomId) || 0,
        uid: this.userId,
        token: roomDanmakuData.token.toString(),
        serverHost: serverHosts.length > 0 ? serverHosts[0] : "broadcastlv.chat.bilibili.com",
        buvid: this.buvid3,
        cookie: this.cookie,
      },
      showTime: liveStartTime && liveStartTime !== '0' ? liveStartTime : undefined,
    };
  }

  // 获取直播间基础信息（room_id、主播等）
  async getRoomInfo(roomId: string) {
    const url = `https://api.live.bilibili.com/xlive/web-room/v1/index/getInfoByRoom?room_id=${roomId}`;
    let data;
    try {
      data = await this.requestSignedData(url, '房间');
    } catch (error) {
      if (!(error instanceof BilibiliAPIError) || error.apiCode !== -352) throw error;
      // Some devices/requests are refused by the web-specific endpoint even
      // after its bounded re-sign. These official public endpoints provide the
      // same room/anchor fields. Use them once, validate identity, and retain the
      // original web error if they also fail. Never replace account/device state.
      try { data = await this.getPublicRoomInfo(roomId); }
      catch { throw error; }
    }
    if (!data.room_info || !data.anchor_info?.base_info) throw new Error('哔哩哔哩房间数据格式异常');
    return data;
  }

  private async getPublicRoomInfo(roomId: string) {
    const positiveId = (value: unknown) =>
      (typeof value === 'number' || typeof value === 'string') &&
      /^\d+$/.test(String(value)) && Number.isSafeInteger(Number(value)) && Number(value) > 0;
    const response = await this.request('https://api.live.bilibili.com/room/v1/Room/get_info', {
      params: { room_id: roomId }, headers: await this.getHeader(),
    });
    const room = this.requireData(response.data, '房间');
    if (!positiveId(room.room_id) || !positiveId(room.uid) ||
        (String(room.room_id) !== roomId && String(room.short_id) !== roomId) ||
        typeof room.title !== 'string' || typeof room.description !== 'string' ||
        ![0, 1, 2].includes(room.live_status) ||
        typeof room.online !== 'number' || !Number.isFinite(room.online)) {
      throw new Error('哔哩哔哩公开房间数据格式异常');
    }
    const realRoomId = String(room.room_id);
    const anchorResponse = await this.request('https://api.live.bilibili.com/live_user/v1/UserInfo/get_anchor_in_room', {
      params: { roomid: realRoomId }, headers: await this.getHeader(),
    });
    const anchor = this.requireData(anchorResponse.data, '主播').info;
    if (!anchor || !positiveId(anchor.uid) || String(anchor.uid) !== String(room.uid) ||
        typeof anchor.uname !== 'string' || typeof anchor.face !== 'string') {
      throw new Error('哔哩哔哩公开主播数据格式异常');
    }
    // Public get_info uses a Shanghai wall-clock string; room_init's epoch
    // independently confirms its zone. Reject invalid/offline dates instead of
    // letting the device locale fabricate an elapsed-live time.
    let liveStartTime = 0;
    if (typeof room.live_time === 'string' && /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(room.live_time) && !room.live_time.startsWith('0000-')) {
      const epoch = Date.parse(`${room.live_time.replace(' ', 'T')}+08:00`);
      if (Number.isFinite(epoch) && new Date(epoch + 8 * 3600000).toISOString().slice(0, 19).replace('T', ' ') === room.live_time) liveStartTime = epoch / 1000;
    }
    return {
      room_info: {
        room_id: Number(realRoomId), title: room.title,
        cover: typeof room.user_cover === 'string' && room.user_cover ? room.user_cover : typeof room.keyframe === 'string' ? room.keyframe : '',
        online: room.online, live_status: room.live_status,
        description: room.description, live_start_time: liveStartTime,
      },
      anchor_info: { base_info: { uname: anchor.uname, face: anchor.face } },
    };
  }

  private requireData(result: any, action: string) {
    if (result?.code !== 0) {
      const message = typeof result?.message === 'string' ? result.message.slice(0, 120) : '请求失败';
      throw new BilibiliAPIError(Number.isFinite(Number(result?.code)) ? Number(result.code) : undefined, action, message);
    }
    if (!result.data) throw new Error(`哔哩哔哩${action}数据格式异常`);
    return result.data;
  }

  // 直播间搜索
  async searchRooms(keyword: string, page = 1): Promise<LiveSearchRoomResult> {
    const resp = await this.request("https://api.bilibili.com/x/web-interface/search/type?context=&search_type=live&cover_type=user_cover", {
      params: {
        order: "",
        keyword,
        category_id: "",
        __refresh__: "",
        _extra: "",
        highlight: 0,
        single_column: 0,
        page
      },
      headers: await this.getHeader(),
    });
    const data = this.requireData(resp.data, '搜索房间');
    const rooms = data.result?.live_room;
    if (rooms != null && !Array.isArray(rooms)) throw new Error('哔哩哔哩房间搜索数据格式异常');
    const items = [];
    for (const item of rooms || []) {
      let title = item.title.toString();
      // 去除高亮标签
      title = title.replace(/<.*?em.*?>/g, "");
      items.push({
        roomId: item.roomid.toString(),
        title,
        cover: `https:${item.cover}@400w.jpg`,
        userName: item.uname.toString(),
        online: parseInt(item.online) || 0,
      });
    }
    return { hasMore: items.length >= 40, items };
  }

  // 主播搜索
  async searchAnchors(keyword: string, page = 1): Promise<LiveSearchAnchorResult> {
    const resp = await this.request("https://api.bilibili.com/x/web-interface/search/type?context=&search_type=live_user&cover_type=user_cover", {
      params: {
        order: "",
        keyword,
        category_id: "",
        __refresh__: "",
        _extra: "",
        highlight: 0,
        single_column: 0,
        page
      },
      headers: await this.getHeader(),
    });
    const data = this.requireData(resp.data, '搜索主播');
    if (data.result != null && !Array.isArray(data.result)) throw new Error('哔哩哔哩主播搜索数据格式异常');
    const items = [];
    for (const item of data.result || []) {
      let uname = item.uname.toString();
      uname = uname.replace(/<.*?em.*?>/g, "");
      items.push({
        roomId: item.roomid.toString(),
        avatar: `https:${item.uface}@400w.jpg`,
        userName: uname,
        liveStatus: item.is_live,
      });
    }
    return { hasMore: items.length >= 40, items };
  }

  // 查询直播间是否正在直播
  async getLiveStatus(roomId: string): Promise<boolean> {
    const resp = await this.request("https://api.live.bilibili.com/room/v1/Room/get_info", {
      params: { room_id: roomId },
      headers: await this.getHeader(),
    });
    const result = resp.data;
    return asT(result.data.live_status, 0) === 1; 
  }

  // 获取直播间SuperChat留言
  async getSuperChatMessage(roomId: string): Promise<LiveSuperChatMessage[]> {
    const resp = await this.request("https://api.live.bilibili.com/av/v1/SuperChat/getMessageList", {
      params: { room_id: roomId },
      headers: await this.getHeader(),
    });
    const result = resp.data;
    const ls: LiveSuperChatMessage[] = [];
    for (const item of result.data?.list || []) {
      ls.push({
        backgroundBottomColor: item.background_bottom_color.toString(),
        backgroundColor: item.background_color.toString(),
        endTime: new Date(item.end_time * 1000),
        face: `${item.user_info.face}@200w.jpg`,
        message: item.message.toString(),
        price: item.price,
        startTime: new Date(item.start_time * 1000),
        userName: item.user_info.uname.toString(),
      });
    }
    return ls;
  }

  // 获取buvid3/4，优先从cookie读取，否则请求接口
  async getBuvid() {
    try {
      if (this.cookie.includes("buvid3")) {
        return {
          b_3: /buvid3=(.*?);/.exec(this.cookie)?.[1] || "",
          b_4: /buvid4=(.*?);/.exec(this.cookie)?.[1] || "",
        };
      }
      const resp = await this.request("https://api.bilibili.com/x/frontend/finger/spi", {
        headers: {
          "user-agent": BilibiliSite.kDefaultUserAgent,
          "referer": BilibiliSite.kDefaultReferer,
          "cookie": this.cookie,
        },
      });
      return resp.data.data;
    } catch (e) {
      return { b_3: "", b_4: "" };
    }
  }

  // mixinKey算法，WBI签名专用
  getMixinKey(orig: string): string {
    return BilibiliSite.mixinKeyEncTab
      .map((n) => orig[n])
      .join("")
      .slice(0, 32);
  }

  // 获取WBI签名所需的img_key和sub_key，静态缓存
  async getWbiKeys() {
    if (BilibiliSite.kImgKey && BilibiliSite.kSubKey) {
      return { img_key: BilibiliSite.kImgKey, sub_key: BilibiliSite.kSubKey };
    }
    if (!BilibiliSite.wbiKeysRequest) {
      BilibiliSite.wbiKeysRequest = (async () => {
        const resp = await this.request('https://api.bilibili.com/x/web-interface/nav', {
          headers: await this.getHeader(),
        });
        // 未登录时 code=-101 仍提供公开 wbi_img；只使用真实的完整签名 key。
        const image = resp.data?.data?.wbi_img;
        const key = (url: unknown) => typeof url === 'string' ? url.slice(url.lastIndexOf('/') + 1, url.lastIndexOf('.')) : '';
        const img_key = key(image?.img_url), sub_key = key(image?.sub_url);
        if (img_key.length !== 32 || sub_key.length !== 32) throw new Error('获取哔哩哔哩签名参数失败，请重试');
        BilibiliSite.kImgKey = img_key;
        BilibiliSite.kSubKey = sub_key;
        return { img_key, sub_key };
      })().finally(() => { BilibiliSite.wbiKeysRequest = undefined; });
    }
    return BilibiliSite.wbiKeysRequest;
  }

  // WBI签名算法，对参数进行排序、过滤、拼接、md5加密
  encWbi(
    params: { [key: string]: string | number | object | undefined },
    img_key: string,
    sub_key: string
  ) {
    const mixin_key = this.getMixinKey(img_key + sub_key),
      curr_time = Math.floor(Date.now() / 1000),
      chr_filter = /[!'()*]/g;

    Object.assign(params, { wts: `${curr_time}` });
    const query = Object.keys(params)
      .sort()
      .map((key) => {
        const value = params[key]?.toString().replace(chr_filter, "") || "";
        return `${encodeURIComponent(key)}=${encodeURIComponent(value)}`;
      })
      .join("&");

    const wbi_sign = md5(query + mixin_key);
    return { ...params, w_rid: wbi_sign };
  }
  
  // 获取wbiWebid标识
  async getWbiWebid() {
    const resp = await this.request("https://live.bilibili.com/p/eden/area-tags", {
      headers: await this.getHeader(),
    });
    const htmlContent = resp.data;
    
    // 使用正则表达式提取access_id
    const accessIdMatch = htmlContent.match(/"access_id":"([^"]+)"/);
    if (accessIdMatch && accessIdMatch[1]) {
      return accessIdMatch[1];
    }
    
    // 如果没有找到access_id，返回空字符串或默认值
    return "";
  }

  // 生成带WBI签名的参数对象
  async getWbiSign(url: string) {
    return (await this.getSignedRequest(url)).params;
  }

  /** Capture the actual keys and signature together before another request can
   * invalidate the shared cache. Public getWbiSign keeps its existing API. */
  private async getSignedRequest(url: string) {
    const urlObj = urlParser(url, true);
    const keys = await this.getWbiKeys();
    return { params: this.encWbi(urlObj.query, keys.img_key, keys.sub_key), keys };
  }
}
