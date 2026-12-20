import axios from './httpClient';
import NitroCookies from 'react-native-nitro-cookies';
import { Platform } from 'react-native';
import { Sites } from '../app/sites';
import { LocalStorageService } from './LocalStorageService';
import { BilibiliAccount } from './BilibiliAccount';
import {
  BILIBILI_ACCOUNT_URL,
  BILIBILI_QR_GENERATE_URL,
  BILIBILI_QR_POLL_URL,
  cookieHeaderFromResponse,
  QRLoginAPI,
} from './bilibiliLogin';

const storage = LocalStorageService.getInstance();
const cookieURL = 'https://bilibili.com';

/** 只操作哔哩哔哩域的 Cookie，不能清除整个 HTYF 宿主及其他小程序的 Cookie。 */
async function clearBilibiliWebCookies() {
  for (const webKit of Platform.OS === 'ios' ? [true, false] : [false]) {
    for (const url of [
      cookieURL,
      'https://passport.bilibili.com',
      'https://m.bilibili.com',
      'https://www.bilibili.com',
    ]) {
      const cookies = await NitroCookies.get(url, webKit);
      await Promise.all(
        Object.keys(cookies).map(name =>
          NitroCookies.clearByName(url, name, webKit),
        ),
      );
    }
  }
}

export const bilibiliAccount = new BilibiliAccount({
  readCookie: () => storage.getValue(LocalStorageService.kBilibiliCookie, ''),
  writeCookie: cookie =>
    storage.setValue(LocalStorageService.kBilibiliCookie, cookie),
  applyCookie: (cookie, uid) => {
    const site = Sites.allSites.bilibili.liveSite;
    site.setUserCookie(cookie);
    if (uid !== undefined) site.userId = uid;
  },
  getUser: async cookie =>
    (
      await axios.get(BILIBILI_ACCOUNT_URL, {
        headers: { Cookie: cookie },
        timeout: 15000,
      })
    ).data,
  clearWebCookies: clearBilibiliWebCookies,
});

export const bilibiliQRAPI: QRLoginAPI = {
  generate: async () => {
    const { data } = await axios.get(BILIBILI_QR_GENERATE_URL, {
      timeout: 15000,
    });
    if (
      data.code !== 0 ||
      typeof data.data?.qrcode_key !== 'string' ||
      typeof data.data?.url !== 'string'
    )
      throw new Error('二维码加载失败');
    return { key: data.data.qrcode_key, url: data.data.url };
  },
  poll: async key => {
    const { data, headers } = await axios.get(BILIBILI_QR_POLL_URL, {
      params: { qrcode_key: key },
      timeout: 15000,
    });
    if (data.code !== 0 || typeof data.data?.code !== 'number')
      throw new Error('二维码状态获取失败');
    // iOS 原生网络层可能已把 Set-Cookie 放入 Cookie Store，而未向 XHR 暴露头部。
    let cookie = cookieHeaderFromResponse(headers['set-cookie']);
    if (data.data.code === 0 && !cookie)
      cookie = await NitroCookies.getCookieHeader(cookieURL, false);
    return { code: data.data.code, cookie };
  },
};

export async function captureBilibiliWebLogin(): Promise<boolean> {
  const cookie = await NitroCookies.getCookieHeader(
    cookieURL,
    Platform.OS === 'ios',
  );
  if (!cookie) return false;
  return (await bilibiliAccount.setCookie(cookie)).verified;
}
