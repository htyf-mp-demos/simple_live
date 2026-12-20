import { LiveSuperChatMessage } from '../interface/liveSuperChatMessage';

interface MessageMetadata {
  userName?: string;
  userAvatar?: string;
  /** Unix 时间戳，毫秒。 */
  time?: number;
  /** 平台附加字段，不包含连接生命周期状态的假内容。 */
  [key: string]: any;
}

/** 可显示的聊天文字；content 为真实文本，不能用空内容填充状态事件。 */
export interface TextMessage extends MessageMetadata {
  type: 'chat' | 'danmaku' | 'gift' | 'system';
  content: string;
}

/** 人气更新、SC 和连接事件按实际协议建模，保持既有事件名与 payload 不变。 */
export type LiveMessage = TextMessage
  | (MessageMetadata & { type: 'online'; data: number; content?: string })
  | (MessageMetadata & { type: 'superChat' | 'sc'; data: LiveSuperChatMessage; content?: string })
  | (MessageMetadata & { type: 'ready' | 'close'; message?: string; content?: string });

export interface DanmakuMessage extends TextMessage {
  type: 'danmaku';
  color?: string;
  isVip?: boolean;
  isAdmin?: boolean;
}

export interface GiftMessage extends TextMessage {
  type: 'gift';
  giftName: string;
  giftCount: number;
  price?: number;
}

export interface SystemMessage extends TextMessage {
  type: 'system';
}
