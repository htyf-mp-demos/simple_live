/* Read-only public API probe, actual worktree client and a fresh anonymous
 * instance. Never reads local accounts; responses/cookies/tokens/stream URLs
 * stay in memory. Only endpoint paths, result codes and counts are saved. */
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), ts = require('typescript');
const root = path.resolve(__dirname, '..');
const output = process.argv[2];
if (!output || fs.existsSync(output)) throw Error('Choose an unused report path');
require.extensions['.ts'] = (module, filename) => {
  if (!filename.startsWith(root + '/src/')) throw Error('Unexpected TypeScript source');
  const text = ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true } }).outputText;
  module._compile(text, filename);
};
const axios = require('axios'), originalGet = axios.get.bind(axios);
let phase = 'initial', firstDeviceCookie;
const report = { scope: 'Actual client, anonymous Node HTTP; not physical-iOS reproduction/video acceptance', sourceSHA256: crypto.createHash('sha256').update(fs.readFileSync(path.join(root, 'src/pages/home/core/api/bilibiliSite.ts'))).digest('hex'), events: [], stages: [], readsUserAccount: false };
axios.get = async (url, config = {}) => {
  const cookie = String(config.headers?.cookie || '');
  const endpoint = new URL(url).pathname;
  if (endpoint !== '/x/frontend/finger/spi' && cookie && firstDeviceCookie === undefined) firstDeviceCookie = cookie;
  const event = { phase, endpoint, withCredentials: config.withCredentials, cookieFieldNames: cookie.split(';').map(x => x.split('=')[0].trim()).filter(Boolean), matchesInitialDeviceHeader: firstDeviceCookie === undefined || cookie === firstDeviceCookie };
  report.events.push(event);
  try {
    const result = await originalGet(url, { ...config, timeout: 10000 });
    event.http = result.status; event.apiCode = typeof result.data?.code === 'number' ? result.data.code : null;
    return result;
  } catch (e) { event.http = e.response?.status || null; event.networkCode = e.code || e.name; throw e; }
};
const { BilibiliSite } = require('../src/pages/home/core/api/bilibiliSite.ts');
const step = async (name, work) => {
  phase = name;
  try { const value = await work(); report.stages.push({ name, ok: true }); return value; }
  catch (e) { report.stages.push({ name, ok: false, errorKind: e.name, apiCodeInMessage: /\((-?\d+)\)/.exec(String(e.message))?.[1] || null }); }
};
(async () => {
  const home = await step('public-home-room-selection', () => new BilibiliSite().getRecommendRooms(1));
  const roomId = home?.items?.find(item => item.roomId)?.roomId || '6';
  report.roomId = roomId;
  BilibiliSite.kImgKey = ''; BilibiliSite.kSubKey = '';
  firstDeviceCookie = undefined;
  const site = new BilibiliSite();
  let detail = await step('cold-first-room', () => site.getRoomDetail(roomId));
  report.firstRoomSucceeded = !!detail;
  if (!detail) detail = await step('one-manual-refresh', () => site.getRoomDetail(roomId));
  if (detail) {
    report.live = !!detail.status;
    if (detail.status) {
      const qs = await step('play-qualities', () => site.getPlayQualities(detail));
      report.qualityCount = qs?.length || 0;
      if (qs?.length) {
        const urls = await step('play-addresses', () => site.getPlayUrls(detail, qs[0]));
        report.urlCount = urls?.urls?.length || 0;
        report.formats = [...new Set((urls?.urls || []).map(value => /\.m3u8(?:\?|$)/.test(value) ? 'hls' : /\.flv(?:\?|$)/.test(value) ? 'flv' : 'other'))];
      }
    }
  }
  report.checkedAt = new Date().toISOString();
  fs.writeFileSync(output, JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify(report));
})().catch(e => { console.error(e.name); process.exitCode = 2; });
