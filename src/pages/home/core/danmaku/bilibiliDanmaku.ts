import { LiveDanmaku } from '../interface/liveDanmaku';
import { LiveMessage } from '../model/liveMessage';
import { LiveSuperChatMessage } from '../interface/liveSuperChatMessage';
import { inflate } from 'pako';
import { decompress } from 'brotli/decompress';
import { WebScoketUtils } from '../common/webSocketUtils';

// React Native 兼容的 UTF-8 编码/解码工具
const utf8Encode = (str: string): Uint8Array => {
  const bytes: number[] = [];
  for (let i = 0; i < str.length; i++) {
    let charCode = str.charCodeAt(i);
    if (charCode < 0x80) {
      bytes.push(charCode);
    } else if (charCode < 0x800) {
      bytes.push(0xc0 | (charCode >> 6));
      bytes.push(0x80 | (charCode & 0x3f));
    } else if (charCode < 0xd800 || charCode >= 0xe000) {
      bytes.push(0xe0 | (charCode >> 12));
      bytes.push(0x80 | ((charCode >> 6) & 0x3f));
      bytes.push(0x80 | (charCode & 0x3f));
    } else {
      // 代理对
      i++;
      charCode =
        0x10000 + (((charCode & 0x3ff) << 10) | (str.charCodeAt(i) & 0x3ff));
      bytes.push(0xf0 | (charCode >> 18));
      bytes.push(0x80 | ((charCode >> 12) & 0x3f));
      bytes.push(0x80 | ((charCode >> 6) & 0x3f));
      bytes.push(0x80 | (charCode & 0x3f));
    }
  }
  return new Uint8Array(bytes);
};

const utf8Decode = (bytes: Uint8Array): string => {
  let result = '';
  let i = 0;
  while (i < bytes.length) {
    let byte1 = bytes[i++];
    if (byte1 < 0x80) {
      result += String.fromCharCode(byte1);
    } else if (byte1 < 0xe0) {
      let byte2 = bytes[i++];
      result += String.fromCharCode(((byte1 & 0x1f) << 6) | (byte2 & 0x3f));
    } else if (byte1 < 0xf0) {
      let byte2 = bytes[i++];
      let byte3 = bytes[i++];
      result += String.fromCharCode(
        ((byte1 & 0x0f) << 12) | ((byte2 & 0x3f) << 6) | (byte3 & 0x3f),
      );
    } else {
      let byte2 = bytes[i++];
      let byte3 = bytes[i++];
      let byte4 = bytes[i++];
      const codePoint =
        ((byte1 & 0x07) << 18) |
        ((byte2 & 0x3f) << 12) |
        ((byte3 & 0x3f) << 6) |
        (byte4 & 0x3f);
      if (codePoint > 0xffff) {
        const surrogate1 = 0xd800 + ((codePoint - 0x10000) >> 10);
        const surrogate2 = 0xdc00 + ((codePoint - 0x10000) & 0x3ff);
        result += String.fromCharCode(surrogate1, surrogate2);
      } else {
        result += String.fromCharCode(codePoint);
      }
    }
  }
  return result;
};

interface BilibiliDanmakuArgs {
  roomId: number;
  token: string;
  serverHost: string;
  buvid: string;
  uid: number;
  cookie: string;
}

export class BilibiliDanmaku implements LiveDanmaku {
  private ws?: WebScoketUtils;
  private messageCallback?: (msg: any) => void;
  private args?: BilibiliDanmakuArgs;

  async connect(args: any): Promise<void> {
    this.ws?.close();
    this.args = args as BilibiliDanmakuArgs;
    this.ws = new WebScoketUtils({
      url: `wss://${args.serverHost}/sub`,
      headers: args.cookie ? { cookie: args.cookie } : undefined,
      heartBeatTime: 60000,
      onHeartBeat: () => this.ws?.send(this.encodeData('', 2)),
      onOpen: () => {
        this.messageCallback?.({ type: 'ready' });
        this.joinRoom();
      },
      onMessage: bytes => this.decodeMessage(new Uint8Array(bytes)),
      onReconnect: () =>
        this.messageCallback?.({
          type: 'close',
          message: '与服务器断开连接，正在尝试重连',
        }),
      onClose: message =>
        this.messageCallback?.({
          type: 'close',
          message: message || '服务器连接失败',
        }),
    });
    await this.ws.connect();
  }

  async disconnect(): Promise<void> {
    this.ws?.close();
    this.ws = undefined;
    this.messageCallback = undefined;
  }

  onMessage(callback: (msg: any) => void): void {
    this.messageCallback = callback;
  }

  private joinRoom() {
    if (!this.args || !this.ws) return;

    const joinData = {
      uid: this.args.uid,
      roomid: this.args.roomId,
      protover: 3,
      buvid: this.args.buvid,
      platform: 'web',
      type: 2,
      key: this.args.token,
    };

    const packet = this.encodeData(JSON.stringify(joinData), 7);
    this.ws.send(packet);
  }

  private encodeData(msg: string, action: number): ArrayBuffer {
    const data = utf8Encode(msg);
    const length = data.length + 16;
    const buffer = new ArrayBuffer(length);
    const view = new DataView(buffer);

    // 数据包长度 (4 bytes)
    view.setUint32(0, length, false);
    // 数据包头部长度,固定16 (2 bytes)
    view.setUint16(4, 16, false);
    // 协议版本，0=JSON,1=Int32,2=Buffer (2 bytes)
    view.setUint16(6, 0, false);
    // 操作类型 (4 bytes)
    view.setUint32(8, action, false);
    // 数据包头部长度,固定1 (4 bytes)
    view.setUint32(12, 1, false);

    // 写入数据
    const dataView = new Uint8Array(buffer, 16);
    dataView.set(data);

    return buffer;
  }

  private decodeMessage(data: Uint8Array) {
    try {
      let offset = 0;
      while (offset + 16 <= data.length) {
        const view = new DataView(data.buffer, data.byteOffset + offset);
        const packetLength = view.getUint32(0, false);
        const headerLength = view.getUint16(4, false);
        if (
          packetLength < headerLength ||
          headerLength < 16 ||
          offset + packetLength > data.length
        ) {
          break;
        }
        const protocolVersion = view.getUint16(6, false);
        const operation = view.getUint32(8, false);
        const body = data.subarray(
          offset + headerLength,
          offset + packetLength,
        );
        this.decodePacket(operation, protocolVersion, body);
        offset += packetLength;
      }
    } catch (error) {
      console.error('解析消息失败:', error);
    }
  }

  private decodePacket(
    operation: number,
    protocolVersion: number,
    body: Uint8Array,
  ) {
    try {
      if (operation === 3) {
        // 心跳回应，内容为房间人气值
        if (body.length >= 4) {
          const online = new DataView(
            body.buffer,
            body.byteOffset,
            body.byteLength,
          ).getUint32(0, false);
          if (this.messageCallback) {
            this.messageCallback({
              type: 'online',
              data: online,
            } as LiveMessage);
          }
        }
      } else if (operation === 5) {
        // 通知，弹幕、广播等全部信息
        this.parseNotification(body, protocolVersion);
      }
    } catch (error) {
      console.error('解析消息失败:', error);
    }
  }

  private parseNotification(body: Uint8Array, protocolVersion: number) {
    try {
      if (protocolVersion === 2 || protocolVersion === 3) {
        const decoded =
          protocolVersion === 2 ? inflate(body) : decompress(body);
        const header =
          decoded.length >= 16
            ? new DataView(
                decoded.buffer,
                decoded.byteOffset,
                decoded.byteLength,
              )
            : undefined;
        if (
          header &&
          header.getUint16(4) >= 16 &&
          header.getUint32(0) >= header.getUint16(4) &&
          header.getUint32(0) <= decoded.length
        ) {
          this.decodeMessage(decoded);
        } else {
          // 原版也接受解压后直接出现通知 JSON 的负载。
          this.parseNotification(decoded, 0);
        }
        return;
      }

      // 协议版本 0 或 1，直接解析 JSON
      const text = utf8Decode(body);

      // 分割多个 JSON 对象（以控制字符分隔）
      const groups = text
        .split(/[\x00-\x1f]+/)
        .filter(item => item.length > 2 && item.startsWith('{'));

      for (const jsonStr of groups) {
        try {
          this.parseMessage(jsonStr);
        } catch (parseError) {
          // 单个消息解析失败不影响其他消息
          console.debug('解析单个消息失败:', parseError);
        }
      }
    } catch (error) {
      console.error('解析通知失败:', error);
    }
  }

  private parseMessage(jsonMessage: string) {
    try {
      const obj = JSON.parse(jsonMessage);
      const cmd = obj.cmd?.toString() || '';

      if (cmd.includes('DANMU_MSG')) {
        // 弹幕消息
        if (obj.info && Array.isArray(obj.info) && obj.info.length > 0) {
          const message = obj.info[1]?.toString() || '';
          const color = obj.info[0]?.[3] || 0;
          const username = obj.info[2]?.[1]?.toString() || '';

          if (this.messageCallback) {
            this.messageCallback({
              type: 'chat',
              userName: username,
              content: message,
              message: message,
              color: color === 0 ? '#ffffff' : this.numberToColor(color),
            } as LiveMessage);
          }
        }
      } else if (cmd === 'SUPER_CHAT_MESSAGE') {
        // 超级留言
        if (obj.data) {
          const sc: LiveSuperChatMessage = {
            backgroundBottomColor:
              obj.data.background_bottom_color?.toString() || '',
            backgroundColor: obj.data.background_color?.toString() || '',
            endTime: new Date(obj.data.end_time * 1000),
            face: `${obj.data.user_info?.face || ''}@200w.jpg`,
            message: obj.data.message?.toString() || '',
            price: obj.data.price || 0,
            startTime: new Date(obj.data.start_time * 1000),
            userName: obj.data.user_info?.uname?.toString() || '',
          };

          if (this.messageCallback) {
            this.messageCallback({
              type: 'superChat',
              data: sc,
            } as LiveMessage);
          }
        }
      }
    } catch (error) {
      console.error('解析消息 JSON 失败:', error);
    }
  }

  private numberToColor(color: number): string {
    // 将数字颜色转换为十六进制
    const hex = color.toString(16).padStart(6, '0');
    return `#${hex}`;
  }
}
