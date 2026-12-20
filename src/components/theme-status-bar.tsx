import React, { useEffect } from 'react';
import { StatusBar } from 'react-native';

/** 本小程序持有自己的栈条目；网页不得管理状态栏，卸载后恢复宿主条目。 */
export default function ThemeStatusBar({ dark }: { dark: boolean }) {
  useEffect(() => {
    let entry: ReturnType<typeof StatusBar.pushStackEntry> | undefined;
    const timer = setTimeout(() => {
      entry = StatusBar.pushStackEntry({
        barStyle: dark ? 'light-content' : 'dark-content',
      });
    }, 150);
    return () => {
      clearTimeout(timer);
      if (entry) StatusBar.popStackEntry(entry);
    };
  }, [dark]);
  return <StatusBar barStyle={dark ? 'light-content' : 'dark-content'} />;
}
