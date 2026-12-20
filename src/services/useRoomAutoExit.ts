import { useEffect, useMemo } from 'react';
import { AppState } from 'react-native';
import jssdk from '@htyf-mp/js-sdk';
import { AutoExitTimer } from './AutoExitTimer';
import { appDataStore } from './storageNative';
import { storageKeys } from './storageKeys';

/** 生命周期属于房间，不向宿主进程发送退出信号。 */
export function useRoomAutoExit(
  roomKey: string,
  beforeClose: () => void,
): AutoExitTimer {
  const timer = useMemo(
    () =>
      new AutoExitTimer(async () => {
        beforeClose();
        return jssdk.closeApp();
      }),
    [roomKey, beforeClose],
  );
  useEffect(() => {
    timer.activate();
    let mounted = true;
    void appDataStore
      .readValues()
      .then(values => {
        if (mounted)
          timer.configure(
            values[storageKeys.kAutoExitEnable] === true,
            values[storageKeys.kAutoExitDuration],
            values[storageKeys.kRoomAutoExitDuration],
          );
      })
      .catch(() => {});
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') timer.tick();
    });
    return () => {
      mounted = false;
      subscription.remove();
      timer.dispose();
    };
  }, [timer]);
  return timer;
}
