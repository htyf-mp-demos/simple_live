import React, {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useId,
  useLayoutEffect,
  useMemo,
  useState,
} from 'react';
import { StyleSheet, View } from 'react-native';

interface OverlayHost {
  mount: (id: string, node: ReactNode) => () => void;
}
const Context = createContext<OverlayHost | null>(null);

/** 只在当前小程序的根 View 内承载弹层，覆盖页面和底部导航，不创建原生窗口。 */
export function ScopedOverlayProvider({ children }: { children: ReactNode }) {
  const [entries, setEntries] = useState<Map<string, ReactNode>>(
    () => new Map(),
  );
  const mount = useCallback((id: string, node: ReactNode) => {
    setEntries(previous => new Map(previous).set(id, node));
    return () => {
      setEntries(previous => {
        if (!previous.has(id)) return previous;
        const next = new Map(previous);
        next.delete(id);
        return next;
      });
    };
  }, []);
  const host = useMemo(() => ({ mount }), [mount]);
  return (
    <Context.Provider value={host}>
      {children}
      <View
        testID="miniapp-overlay-host"
        pointerEvents="box-none"
        style={styles.host}
      >
        {[...entries].map(([id, node]) => (
          <React.Fragment key={id}>{node}</React.Fragment>
        ))}
      </View>
    </Context.Provider>
  );
}

export function ScopedOverlay({ children }: { children: ReactNode }) {
  const host = useContext(Context);
  const id = useId();
  useLayoutEffect(() => host?.mount(id, children), [host, id, children]);
  // 单独渲染组件时仍有本地承载；正式入口始终由当前小程序 Provider 接管。
  return host ? null : children;
}

const styles = StyleSheet.create({
  host: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 3000,
    elevation: 3000,
  },
});
