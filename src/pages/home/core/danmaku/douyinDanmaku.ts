// 抖音弹幕协议实现
import { LiveDanmaku } from '../interface/liveDanmaku';
import { LiveMessage } from '../model/liveMessage';
import { WebScoketUtils } from '../common/webSocketUtils';
import { encodeUtf8 } from '../common/protobuf';
import { ungzip } from 'pako';
import {
  decodeChatMessage,
  decodePushFrame,
  decodeResponse,
  decodeRoomUserSeqMessage,
  encodePushFrame,
} from './douyinProto';

const kDefaultUserAgent =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36 Edg/125.0.0.0";

export interface DouyinDanmakuArgs {
  webRid: string;
  roomId: string;
  userId: string;
  cookie: string;
}

export class DouyinDanmaku implements LiveDanmaku {
  private ws: WebScoketUtils | null = null;
  private messageCallback: ((msg: LiveMessage) => void) | null = null;
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private heartbeatTime = 10 * 1000; // 10秒心跳
  private serverUrl = "wss://webcast3-ws-web-lq.douyin.com/webcast/im/push/v2/";
  private danmakuArgs: DouyinDanmakuArgs | null = null;
  private getSignatureFunction: ((roomId: string, uniqueId: string) => Promise<string>) | null = null;

  /**
   * 设置签名函数（用于抖音弹幕连接）
   * @param func 签名函数，接收 roomId 和 uniqueId，返回签名字符串
   */
  setSignatureFunction(func: (roomId: string, uniqueId: string) => Promise<string>): void {
    this.getSignatureFunction = func;
  }

  async connect(args: any): Promise<void> {
    this.danmakuArgs = args as DouyinDanmakuArgs;

    if (!this.danmakuArgs) {
      throw new Error('抖音弹幕参数错误');
    }

    const ts = Date.now();
    const params = new URLSearchParams({
      "app_name": "douyin_web",
      "version_code": "180800",
      "webcast_sdk_version": "1.3.0",
      "update_version_code": "1.3.0",
      "compress": "gzip",
      "cursor": `h-1_t-${ts}_r-1_d-1_u-1`,
      "host": "https://live.douyin.com",
      "aid": "6383",
      "live_id": "1",
      "did_rule": "3",
      "debug": "false",
      "maxCacheMessageNumber": "20",
      "endpoint": "live_pc",
      "support_wrds": "1",
      "im_path": "/webcast/im/fetch/",
      "user_unique_id": this.danmakuArgs.userId,
      "device_platform": "web",
      "cookie_enabled": "true",
      "screen_width": "1920",
      "screen_height": "1080",
      "browser_language": "zh-CN",
      "browser_platform": "Win32",
      "browser_name": "Mozilla",
      "browser_version": "5.0",
      "browser_online": "true",
      "tz_name": "Asia/Shanghai",
      "identity": "audience",
      "room_id": this.danmakuArgs.roomId,
      "heartbeatDuration": "0",
    });

    // 获取签名（使用外部设置的签名函数，如果没有则返回空字符串）
    const signature = await this.getSignature(this.danmakuArgs.roomId, this.danmakuArgs.userId);
    const url = `${this.serverUrl}?${params.toString()}&signature=${signature}`;
    const backupUrl = url.replace("webcast3-ws-web-lq", "webcast5-ws-web-lf");

    this.ws = new WebScoketUtils({
      url,
      backupUrl,
      headers: {
        "User-Agent": kDefaultUserAgent,
        "Cookie": this.danmakuArgs.cookie,
        "Origin": "https://live.douyin.com"
      },
      onOpen: () => {
        this.joinRoom();
        this.startHeartbeat();
        this.messageCallback?.({ type: 'ready', content: '', userName: '' });
      },
      onMessage: (data: ArrayBuffer) => {
        this.decodeMessage(data);
      },
      onError: (error: any) => {
        console.error('抖音弹幕 WebSocket 错误:', error);
      },
      onClose: () => {
        this.stopHeartbeat();
        this.messageCallback?.({
          type: 'close',
          content: '抖音弹幕连接已断开，正在尝试重连',
          userName: '',
        });
      },
    });

    await this.ws.connect();
  }

  async disconnect(): Promise<void> {
    this.stopHeartbeat();
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.messageCallback = null;
  }

  onMessage(callback: (msg: LiveMessage) => void): void {
    this.messageCallback = callback;
  }

  private startHeartbeat(): void {
    this.stopHeartbeat();
    this.heartbeatTimer = setInterval(() => {
      this.heartbeat();
    }, this.heartbeatTime);
  }

  private stopHeartbeat(): void {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  private heartbeat(): void {
    if (!this.ws) return;

    try {
      this.ws.send(encodePushFrame('hb'));
    } catch (error) {
      console.error('抖音弹幕心跳失败:', error);
    }
  }

  private joinRoom(): void {
    if (!this.ws) return;

    this.heartbeat();
  }

  decodeMessage(data: ArrayBuffer): void {
    try {
      const frame = decodePushFrame(new Uint8Array(data));
      const response = decodeResponse(ungzip(frame.payload));
      if (response.needAck) this.sendAck(frame.logId, response.internalExt);
      for (const message of response.messages) {
        if (message.method === 'WebcastChatMessage') {
          this.unPackWebcastChatMessage(message.payload);
        } else if (message.method === 'WebcastRoomUserSeqMessage') {
          this.unPackWebcastRoomUserSeqMessage(message.payload);
        }
      }
    } catch (error) {
      console.error('抖音弹幕消息解析失败:', error);
    }
  }

  private unPackWebcastChatMessage(payload: Uint8Array): void {
    try {
      const message = decodeChatMessage(payload);
      this.messageCallback?.({
        type: 'chat',
        content: message.content,
        userName: message.userName,
        color: '#ffffff',
      });
    } catch (error) {
      console.error('解析抖音聊天消息失败:', error);
    }
  }

  private unPackWebcastRoomUserSeqMessage(payload: Uint8Array): void {
    try {
      this.messageCallback?.({
        type: 'online',
        content: '',
        userName: '',
        data: decodeRoomUserSeqMessage(payload),
      });
    } catch (error) {
      console.error('解析抖音在线人数消息失败:', error);
    }
  }

  private sendAck(logId: bigint, internalExt: string): void {
    if (!this.ws) return;
    this.ws.send(encodePushFrame('ack', logId, encodeUtf8(internalExt)));
  }

  private async getSignature(roomId: string, uniqueId: string): Promise<string> {
    // 如果设置了签名函数，使用外部函数获取签名
    if (this.getSignatureFunction) {
      return await this.getSignatureFunction(roomId, uniqueId);
    }
    // 如果没有设置签名函数，返回空字符串（与 Flutter 的默认行为一致）
    console.warn('DouyinDanmaku.getSignature: 未设置签名函数，返回空字符串');
    return "";
  }
}
