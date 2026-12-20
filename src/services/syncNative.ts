import axios from './httpClient';
import { appDataStore } from './storageNative';
import { SyncDataService } from './syncData';
import { bilibiliAccount } from './accountNative';
import { FollowService } from './FollowService';
import { Sites } from '../app/sites';
import { storageKeys } from './storageKeys';
import { WebDAVClient } from './WebDAVClient';
import { WebDAVSync } from './WebDAVSync';
import { LANSyncClient } from './LANSyncClient';

export const syncData = new SyncDataService(appDataStore, async () => {
  await FollowService.getInstance().loadData(false);
  Sites.allSites.douyin.liveSite.setUserCookie(
    await appDataStore.getValue(storageKeys.kDouyinCookie, ''),
  );
  // 网络验证不阻塞恢复完成；账号服务自行保留离线状态与重试消息。
  void bilibiliAccount.reload();
});

export const webDAVSync = new WebDAVSync(
  appDataStore,
  syncData,
  credentials =>
    new WebDAVClient(credentials, async request => {
      const response = await axios.request({
        method: request.method,
        url: request.url,
        headers: request.headers,
        data: request.body
          ? request.body.buffer.slice(
              request.body.byteOffset,
              request.body.byteOffset + request.body.byteLength,
            )
          : undefined,
        timeout: 8000,
        responseType: request.method === 'GET' ? 'arraybuffer' : 'text',
        validateStatus: () => true,
      });
      return {
        status: response.status,
        data:
          request.method === 'GET' ? new Uint8Array(response.data) : undefined,
      };
    }),
);

export function createLANClient(address: string) {
  return new LANSyncClient(
    address,
    async request => {
      try {
        return (
          await axios.request({
            method: request.method,
            url: request.url,
            data: request.body,
            headers: { 'Content-Type': 'application/json' },
            timeout: 8000,
          })
        ).data;
      } catch {
        throw new Error(
          '局域网连接失败，请确认两台设备在同一网络且对方服务已启动',
        );
      }
    },
    syncData,
  );
}
