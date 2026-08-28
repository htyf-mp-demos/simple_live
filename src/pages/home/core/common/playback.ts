import { LivePlayUrl } from '../model/livePlayUrl';

export function selectPlayUrl(result: LivePlayUrl): string {
  return result.urls.find((url) => typeof url === 'string' && url.length > 0) || '';
}

export function vlcHeaderOptions(headers?: Record<string, string>): string[] {
  return Object.entries(headers || {}).flatMap(([rawKey, value]) => {
    if (!value) return [];
    const key = rawKey.toLowerCase();
    if (key === 'user-agent') return [`--http-user-agent=${value}`];
    if (key === 'referer' || key === 'referrer') return [`--http-referrer=${value}`];
    return [`--http-header=${rawKey}: ${value}`];
  });
}
