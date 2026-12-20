import {
  AutoExitTimer,
  validExitMinutes,
} from '../../src/services/AutoExitTimer';

beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(0);
});
afterEach(() => jest.useRealTimers());

test('global settings start on room entry and close exactly once after expiry and ten-second grace', async () => {
  const close = jest.fn().mockResolvedValue(undefined);
  const timer = new AutoExitTimer(close);
  timer.configure(true, 1, 60);
  expect(timer.getSnapshot()).toMatchObject({
    enabled: true,
    phase: 'running',
    seconds: 60,
    global: true,
  });
  jest.advanceTimersByTime(60000);
  expect(timer.getSnapshot()).toMatchObject({
    phase: 'expiring',
    graceSeconds: 10,
  });
  expect(close).not.toHaveBeenCalled();
  jest.advanceTimersByTime(9000);
  expect(close).not.toHaveBeenCalled();
  await jest.advanceTimersByTimeAsync(1000);
  expect(close).toHaveBeenCalledTimes(1);
  expect(timer.getSnapshot().phase).toBe('closed');
  await timer.close();
  expect(close).toHaveBeenCalledTimes(1);
  timer.dispose();
});

test('delay cancels grace close and allows a new room duration even when global settings started it', async () => {
  const close = jest.fn().mockResolvedValue(undefined),
    timer = new AutoExitTimer(close);
  timer.configure(true, 1, 60);
  expect(() => timer.setEnabled(false)).toThrow('全局');
  jest.advanceTimersByTime(60000);
  timer.delay();
  timer.setMinutes(2);
  expect(timer.getSnapshot()).toMatchObject({
    phase: 'running',
    delayed: true,
    seconds: 120,
  });
  await jest.advanceTimersByTimeAsync(10000);
  expect(close).not.toHaveBeenCalled();
  timer.setEnabled(false);
  await jest.advanceTimersByTimeAsync(300000);
  expect(close).not.toHaveBeenCalled();
  timer.dispose();
});

test('room timer is initially disabled, persists no clock itself, and duration updates restart only an enabled timer', () => {
  const timer = new AutoExitTimer(jest.fn());
  timer.configure(false, 5, 2);
  expect(timer.getSnapshot()).toMatchObject({
    enabled: false,
    minutes: 2,
    seconds: 0,
  });
  timer.setMinutes(1);
  expect(timer.getSnapshot().phase).toBe('idle');
  timer.setEnabled(true);
  jest.advanceTimersByTime(30000);
  expect(timer.getSnapshot().seconds).toBe(30);
  timer.setMinutes(2);
  expect(timer.getSnapshot().seconds).toBe(120);
  expect(() => timer.setMinutes(0)).toThrow();
  expect(timer.getSnapshot().seconds).toBe(120);
  timer.dispose();
});

test('foreground wake catches up a suspended clock and retains a visible ten-second grace', async () => {
  const close = jest.fn().mockResolvedValue(undefined),
    timer = new AutoExitTimer(close);
  timer.configure(true, 1, 60);
  jest.setSystemTime(180000);
  timer.tick();
  expect(timer.getSnapshot()).toMatchObject({
    phase: 'expiring',
    graceSeconds: 10,
  });
  await jest.advanceTimersByTimeAsync(10000);
  expect(close).toHaveBeenCalledTimes(1);
  timer.dispose();
});

test('leaving a room cancels running and grace timers and suppresses state updates from a pending close', async () => {
  const close = jest.fn().mockResolvedValue(undefined),
    timer = new AutoExitTimer(close);
  timer.configure(true, 1, 60);
  jest.advanceTimersByTime(60000);
  timer.dispose();
  await jest.advanceTimersByTimeAsync(20000);
  expect(close).not.toHaveBeenCalled();
  let done!: () => void;
  const pending = new AutoExitTimer(
    () =>
      new Promise<void>(resolve => {
        done = resolve;
      }),
  );
  pending.configure(false, 60, 1);
  const changed = jest.fn();
  pending.subscribe(changed);
  const closing = pending.close();
  pending.dispose();
  changed.mockClear();
  done();
  await closing;
  expect(changed).not.toHaveBeenCalled();
});

test('a failed host close is explicit and retry does not create duplicate concurrent close requests', async () => {
  const close = jest
    .fn()
    .mockRejectedValueOnce(Error('unavailable'))
    .mockResolvedValueOnce(undefined);
  const timer = new AutoExitTimer(close);
  timer.configure(false, 60, 1);
  await timer.close();
  expect(timer.getSnapshot().phase).toBe('closeFailed');
  await Promise.all([timer.close(), timer.close()]);
  expect(close).toHaveBeenCalledTimes(2);
  expect(timer.getSnapshot().phase).toBe('closed');
  timer.dispose();
  expect(validExitMinutes('1')).toBe(60);
  expect(validExitMinutes(1440)).toBe(60);
});

test('effect setup/cleanup replay can reactivate a room without resetting its deadline', () => {
  const timer = new AutoExitTimer(jest.fn());
  timer.dispose();
  timer.activate();
  timer.configure(true, 1, 60);
  jest.advanceTimersByTime(20000);
  timer.dispose();
  timer.activate();
  expect(timer.getSnapshot().seconds).toBe(40);
  jest.advanceTimersByTime(40000);
  expect(timer.getSnapshot().phase).toBe('expiring');
  timer.dispose();
});

test('a false SDK close result is a visible failure and may be retried', async () => {
  const close = jest
    .fn()
    .mockResolvedValueOnce(false)
    .mockResolvedValueOnce(true);
  const timer = new AutoExitTimer(close);
  timer.configure(false, 60, 1);
  await timer.close();
  expect(timer.getSnapshot().phase).toBe('closeFailed');
  await timer.close();
  expect(timer.getSnapshot().phase).toBe('closed');
  timer.dispose();
});

test('display snapshots stay stable within one minute but update for time edits, phase and grace seconds', () => {
  const timer = new AutoExitTimer(jest.fn());
  timer.configure(false, 60, 2);
  timer.setEnabled(true);
  const initial = timer.getDisplaySnapshot();
  jest.advanceTimersByTime(30000);
  expect(timer.getSnapshot().seconds).toBe(90);
  expect(timer.getDisplaySnapshot()).toBe(initial);
  jest.advanceTimersByTime(30000);
  expect(timer.getDisplaySnapshot()).not.toBe(initial);
  expect(timer.getDisplaySnapshot().remainingMinutes).toBe(1);
  timer.setMinutes(3);
  expect(timer.getDisplaySnapshot().minutes).toBe(3);
  jest.advanceTimersByTime(180000);
  const expiring = timer.getDisplaySnapshot();
  expect(expiring.phase).toBe('expiring');
  jest.advanceTimersByTime(1000);
  expect(timer.getDisplaySnapshot()).not.toBe(expiring);
  timer.dispose();
});
