import { LiveDanmaku } from '../interface/liveDanmaku';
import { LiveMessage } from '../model/liveMessage';
import { TarsReader, TarsWriter } from '../common/tars';
import { WebScoketUtils } from '../common/webSocketUtils';

interface HuyaDanmakuArgs {
  ayyuid: number;
  topSid: number;
  subSid: number;
}

export class HuyaDanmaku implements LiveDanmaku {
  private ws?: WebScoketUtils;
  private messageCallback?: (msg: any) => void;
  private args?: HuyaDanmakuArgs;
  private serverUrl = 'wss://cdnws.api.huya.com';

  // 心跳数据（base64 解码后的二进制数据）
  private readonly heartbeatData = new Uint8Array([
    0x00, 0x14, 0x1d, 0x00, 0x0c, 0x2c, 0x36, 0x00, 0x4c,
  ]);

  async connect(args: any): Promise<void> {
    this.ws?.close();
    this.args = args as HuyaDanmakuArgs;
    this.ws = new WebScoketUtils({
      url: this.serverUrl,
      heartBeatTime: 60000,
      onHeartBeat: () => this.ws?.send(this.heartbeatData),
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

    const joinData = this.getJoinData(
      this.args.ayyuid,
      this.args.topSid,
      this.args.topSid,
    );
    this.ws.send(joinData);
  }

  getJoinData(ayyuid: number, tid: number, sid: number): Uint8Array {
    const body = new TarsWriter();
    body.writeInt(ayyuid, 0);
    body.writeBoolean(true, 1);
    body.writeString('', 2);
    body.writeString('', 3);
    body.writeInt(tid, 4);
    body.writeInt(sid, 5);
    body.writeInt(0, 6);
    body.writeInt(0, 7);

    const command = new TarsWriter();
    command.writeInt(1, 0);
    command.writeBytes(body.toUint8Array(), 1);
    return command.toUint8Array();
  }

  decodeMessage(data: Uint8Array) {
    try {
      const stream = new TarsReader(data);
      const type = stream.readInt(0);
      if (type === 7) {
        this.parsePushMessage(stream.readBytes(1));
      }
    } catch (error) {
      console.error('解析虎牙消息失败:', error);
    }
  }

  private parsePushMessage(data: Uint8Array) {
    try {
      const stream = new TarsReader(data);
      stream.readInt(0); // pushType
      const uri = stream.readInt(1);
      const payload = stream.readBytes(2);

      if (uri === 1400) {
        this.parseDanmakuMessage(payload);
      } else if (uri === 8006) {
        const online = new TarsReader(payload).readInt(0);

        if (this.messageCallback) {
          this.messageCallback({
            type: 'online',
            data: online,
          });
        }
      }
    } catch (error) {
      console.error('解析推送消息失败:', error);
    }
  }

  private parseDanmakuMessage(data: Uint8Array) {
    try {
      const message = new TarsReader(data);
      const sender = message.readStruct(0);
      let userName = '';
      if (sender) {
        sender.readInt(0);
        sender.readInt(1);
        userName = sender.readString(2);
        sender.readInt(3);
      }
      const content = message.readString(3);
      const bullet = message.readStruct(6);
      const fontColor = bullet?.readInt(0) || 0;
      this.messageCallback?.({
        type: 'chat',
        userName,
        content,
        message: content,
        color:
          fontColor > 0
            ? `#${fontColor.toString(16).padStart(6, '0').slice(-6)}`
            : '#ffffff',
      } as LiveMessage);
    } catch (error) {
      console.error('解析弹幕消息失败:', error);
    }
  }
}
