import { type ComponentRef, useEffect, useRef } from 'react';
import { Animated, Easing, ScrollView } from 'react-native';

/** Source posts a300ms easeInOut animateTo(selectedIndex *60), deliberately
 * independent of measured row heights. Measurements only bound the scroll. */
export default function useTagPickerScroll(selectedIndex: number) {
  const ref = useRef<ComponentRef<typeof ScrollView>>(null);
  const value = useRef(new Animated.Value(0)).current;
  const position = useRef(0);
  const geometry = useRef({
    viewport: 0,
    content: undefined as number | undefined,
  });
  const animation = useRef<Animated.CompositeAnimation | undefined>(undefined);
  const pending = useRef(true),
    live = useRef(false);
  const index = useRef(selectedIndex);
  index.current = selectedIndex;
  const stop = () => {
    const job = animation.current;
    animation.current = undefined;
    job?.stop();
  };
  const reveal = () => {
    const { viewport, content } = geometry.current;
    if (!live.current || !pending.current || !viewport || content === undefined)
      return;
    pending.current = false;
    stop();
    if (index.current < 0) return;
    const target = Math.min(
      Math.max(0, index.current * 60),
      Math.max(0, content - viewport),
    );
    value.setValue(position.current);
    if (target === position.current) return;
    const job = Animated.timing(value, {
      toValue: target,
      duration: 300,
      easing: Easing.bezier(0.42, 0, 0.58, 1),
      useNativeDriver: false,
    });
    animation.current = job;
    job.start(() => {
      if (animation.current === job) animation.current = undefined;
    });
  };
  useEffect(() => {
    live.current = true;
    const listener = value.addListener(({ value: next }) => {
      if (!live.current || !animation.current) return;
      const { content, viewport } = geometry.current;
      position.current = Math.min(
        Math.max(0, next),
        Math.max(0, (content ?? 0) - viewport),
      );
      ref.current?.scrollTo({ y: position.current, animated: false });
    });
    return () => {
      live.current = false;
      stop();
      value.removeListener(listener);
    };
  }, [value]);
  useEffect(() => {
    pending.current = true;
    reveal();
  }, [selectedIndex]);
  return {
    ref,
    scrollEventThrottle: 16,
    onLayout: (event: { nativeEvent: { layout: { height: number } } }) => {
      const height = event.nativeEvent.layout.height;
      if (!Number.isFinite(height) || height <= 0) return;
      geometry.current.viewport = height;
      reveal();
    },
    onContentSizeChange: (_width: number, height: number) => {
      if (!Number.isFinite(height) || height < 0) return;
      geometry.current.content = height;
      reveal();
    },
    onScrollBeginDrag: stop,
    onScroll: (event: { nativeEvent: { contentOffset: { y: number } } }) => {
      const y = event.nativeEvent.contentOffset.y;
      if (!animation.current && Number.isFinite(y)) position.current = y;
    },
  };
}
