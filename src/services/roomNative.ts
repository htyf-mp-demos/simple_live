// 浏览器发行包保留 RN WebSocket/XHR 传输，不把 Node fetch/ws 兼容层打进小程序。
import {
  HubConnectionBuilder,
  HttpTransportType,
  LogLevel,
} from '@microsoft/signalr/dist/browser/signalr';
import { Platform } from 'react-native';
import { SyncRoom } from './SyncRoom';
import { syncData } from './syncNative';
import config from '../../app.json';
import { SignalRHttpClient } from './SignalRHttpClient';
import { createSignalRWebSocket } from './signalRWebSocket';

export const SYNC_ROOM_URL = 'https://sync1.nsapps.cn/sync';
export function createSyncRoom(roomId: string, exit: () => void) {
  const options = {
    transport: HttpTransportType.WebSockets,
    httpClient: new SignalRHttpClient(),
    timeout: 15000,
    WebSocket: createSignalRWebSocket(WebSocket),
  };
  return new SyncRoom(
    roomId,
    () =>
      new HubConnectionBuilder()
        .withUrl(SYNC_ROOM_URL, options)
        .withAutomaticReconnect([0, 2000, 10000, 30000])
        .configureLogging(LogLevel.None)
        .build(),
    syncData,
    Platform.OS,
    config.htyf.version,
    exit,
  );
}
