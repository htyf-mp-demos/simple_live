import { runInNewContext } from 'node:vm';
import { browserScriptClient } from '../../src/services/BrowserScript';
import { readLogicalCpuCount } from '../../src/services/logicalCpuCount';
jest.mock('../../src/services/BrowserScript', () => ({
  browserScriptClient: { execute: jest.fn() },
}));
const execute = jest.mocked(browserScriptClient.execute);

test('CPU script is a local blank page and a missing hardware value remains retryable', async () => {
  execute
    .mockImplementationOnce(async request => {
      expect(request.url).toBe('about:blank');
      let data: unknown;
      runInNewContext(
        '(' + request.jscode + ')(function(error,value){capture(value);})',
        {
          navigator: {},
          capture: (value: unknown) => {
            data = value;
          },
        },
      );
      return { error: null, data };
    })
    .mockImplementationOnce(async request => {
      let data: unknown;
      runInNewContext(
        '(' + request.jscode + ')(function(error,value){capture(value);})',
        {
          navigator: { hardwareConcurrency: 8 },
          capture: (value: unknown) => {
            data = value;
          },
        },
      );
      return { error: null, data };
    });
  await expect(readLogicalCpuCount()).rejects.toThrow(/CPU/);
  const a = readLogicalCpuCount(),
    b = readLogicalCpuCount();
  await expect(a).resolves.toBe(8);
  await expect(b).resolves.toBe(8);
  expect(execute).toHaveBeenCalledTimes(2);
});
