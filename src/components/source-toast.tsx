import React, {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { StyleSheet, View } from 'react-native';
import { useAppTheme } from '../app/theme';
import { ScopedOverlay } from './scoped-overlay';
import SourceToastText from './source-toast-text';
import { SourceToastFrame, SourceToastTimeline } from './source-toast-timeline';

const Context = createContext<((message: string) => void) | null>(null);
const now = () => performance.now();

/** Default original ToastWidget, scoped to this miniapp. It never creates a
 * native modal, intercepts a touch, moves focus or requires confirmation.
 * Keyboard offsets and other SmartDialog display modes are outside this slice. */
export function SourceToastSurface({
  message,
  opacity,
  dark,
}: {
  message: string;
  opacity: number;
  dark: boolean;
}) {
  return (
    <View testID="source-toast" pointerEvents="none" style={styles.host}>
      <View
        testID="source-toast-bubble"
        style={[
          styles.bubble,
          { backgroundColor: dark ? '#606060' : '#000000', opacity },
        ]}
      >
        <SourceToastText message={message} />
      </View>
    </View>
  );
}

export function SourceToastProvider({ children }: { children: ReactNode }) {
  const { dark } = useAppTheme();
  const timeline = useRef(new SourceToastTimeline());
  const alive = useRef(true);
  const [frame, setFrame] = useState<SourceToastFrame>({ animating: false });
  const paint = useCallback(() => {
    if (alive.current) setFrame(timeline.current.snapshot(now()));
  }, []);
  const show = useCallback(
    (message: string) => {
      if (!alive.current) return;
      timeline.current.show(message, now());
      paint();
    },
    [paint],
  );
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      timeline.current.clear();
    };
  }, []);
  useEffect(() => {
    if (frame.animating) {
      const id = requestAnimationFrame(paint);
      return () => cancelAnimationFrame(id);
    }
    if (frame.wakeAt !== undefined) {
      const id = setTimeout(paint, Math.max(0, frame.wakeAt - now()));
      return () => clearTimeout(id);
    }
  }, [frame, paint]);
  return (
    <Context.Provider value={show}>
      {children}
      <ScopedOverlay>
        {frame.toast && (
          <SourceToastSurface
            key={frame.toast.id}
            message={frame.toast.message}
            opacity={frame.toast.opacity}
            dark={dark}
          />
        )}
      </ScopedOverlay>
    </Context.Provider>
  );
}
export function useSourceToast() {
  const show = useContext(Context);
  if (!show) throw new Error('SourceToastProvider is required');
  return show;
}

const styles = StyleSheet.create({
  host: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 30,
    paddingVertical: 50,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  bubble: {
    maxWidth: '100%',
    maxHeight: '100%',
    paddingHorizontal: 25,
    paddingVertical: 10,
    borderRadius: 20,
    overflow: 'hidden',
  },
});
