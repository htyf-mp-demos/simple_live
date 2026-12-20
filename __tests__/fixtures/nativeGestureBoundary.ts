/** Boundary doubles only: the product's native gesture configs/callbacks and
 * lifecycle remain real. Actual recognizer timing is checked on iOS. */
class NativeGestureBoundary {
  config: Record<string, any> = {};
  handlers: Record<string, (...args: any[]) => void> = {};
  constructor(readonly kind: string) {}
  minDuration(value: number) {
    this.config.minDurationMs = value;
    return this;
  }
  maxDistance(value: number) {
    this.config.maxDist = value;
    return this;
  }
  enabled(value: boolean) {
    this.config.enabled = value;
    return this;
  }
  shouldCancelWhenOutside(value: boolean) {
    this.config.shouldCancelWhenOutside = value;
    return this;
  }
  runOnJS(value: boolean) {
    this.config.runOnJS = value;
    return this;
  }
  disallowInterruption(value: boolean) {
    this.config.disallowInterruption = value;
    return this;
  }
  requireExternalGestureToFail(...gestures: unknown[]) {
    this.config.requireToFail = gestures;
    return this;
  }
  blocksExternalGesture(...gestures: unknown[]) {
    this.config.blocks = gestures;
    return this;
  }
  onStart(callback: (...args: any[]) => void) {
    this.handlers.onStart = callback;
    return this;
  }
  onEnd(callback: (...args: any[]) => void) {
    this.handlers.onEnd = callback;
    return this;
  }
  onFinalize(callback: (...args: any[]) => void) {
    this.handlers.onFinalize = callback;
    return this;
  }
  onTouchesDown(callback: (...args: any[]) => void) {
    this.handlers.onTouchesDown = callback;
    return this;
  }
  onTouchesMove(callback: (...args: any[]) => void) {
    this.handlers.onTouchesMove = callback;
    return this;
  }
  onTouchesUp(callback: (...args: any[]) => void) {
    this.handlers.onTouchesUp = callback;
    return this;
  }
  onTouchesCancelled(callback: (...args: any[]) => void) {
    this.handlers.onTouchesCancelled = callback;
    return this;
  }
}
export const nativeGestureBoundary = () => ({
  Gesture: {
    LongPress: () => new NativeGestureBoundary('longPress'),
    Manual: () => new NativeGestureBoundary('manual'),
    Simultaneous: (...gestures: NativeGestureBoundary[]) => ({ gestures }),
    Native: () => new NativeGestureBoundary('nativeScroll'),
  },
  GestureHandlerRootView: 'GestureRoot',
  GestureDetector: 'GestureDetector',
});

class AnimatedValueBoundary {
  __isNative = false;
  graphs = new Set<Set<AnimatedValueBoundary>>();
  jobs = new Set<() => void>();
  listeners = new Map<string, (event: { value: number }) => void>();
  nextListener = 0;
  constructor(public value: number) {}
  setValue(value: number) {
    this.value = value;
    for (const listener of this.listeners.values()) listener({ value });
  }
  addListener(listener: (event: { value: number }) => void) {
    const id = String(++this.nextListener);
    this.listeners.set(id, listener);
    return id;
  }
  removeListener(id: string) {
    this.listeners.delete(id);
  }
  interpolate(config: unknown) {
    return { value: this, config };
  }
  stopAnimation() {
    for (const stop of [...this.jobs]) stop();
  }
}

/** Native AnimatedProps/AnimatedStyle promote every value attached to one
 * native view, including interpolation parents. Detaching does not reset a
 * Value's native flag. Mirrors RN0.86.3's graph boundary, not UIKit frames.
 * Tests bind the real product proxy's rendered style explicitly, so the old
 * string-view double cannot hide cross-value driver promotion.
 */
export function bindAnimatedStyleGraph(style: unknown): () => void {
  const values = new Set<AnimatedValueBoundary>();
  const seen = new Set<unknown>();
  const visit = (value: unknown) => {
    if (value instanceof AnimatedValueBoundary) {
      values.add(value);
      return;
    }
    if (!value || typeof value !== 'object' || seen.has(value)) return;
    seen.add(value);
    for (const child of Object.values(value)) visit(child);
  };
  visit(style);
  for (const value of values) value.graphs.add(values);
  for (const value of values) if (value.__isNative) promoteNative(value);
  return () => {
    for (const value of values) value.graphs.delete(values);
  };
}

function promoteNative(
  value: AnimatedValueBoundary,
  seen = new Set<AnimatedValueBoundary>(),
) {
  if (seen.has(value)) return;
  seen.add(value);
  value.__isNative = true;
  for (const graph of value.graphs)
    for (const peer of graph) promoteNative(peer, seen);
}
export const animatedBoundary = () => ({
  View: 'AnimatedView',
  Value: AnimatedValueBoundary,
  timing(
    value: AnimatedValueBoundary,
    config: {
      toValue: number;
      duration: number;
      easing?: unknown;
      useNativeDriver?: boolean;
    },
  ) {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let complete: ((result: { finished: boolean }) => void) | undefined;
    const stop = () => {
      if (timer !== undefined) clearTimeout(timer);
      timer = undefined;
      value.jobs.delete(stop);
      complete?.({ finished: false });
      complete = undefined;
    };
    return {
      start(callback?: typeof complete) {
        if (!config.useNativeDriver && value.__isNative)
          throw Error(
            'Attempting to run JS driven animation on animated node that has been moved to "native" earlier by starting an animation with `useNativeDriver: true`',
          );
        if (config.useNativeDriver) promoteNative(value);
        value.stopAnimation();
        complete = callback;
        value.jobs.add(stop);
        const from = value.value;
        let elapsed = 0;
        // Model the JS Animated listener contract with intermediate frames.
        // This is not a native curve/pixel simulator; opaque test curves use
        // linear progress and real easing functions are respected when supplied.
        const frame = () => {
          const step = Math.min(16, config.duration - elapsed);
          timer = setTimeout(() => {
            elapsed += step;
            const fraction =
              config.duration > 0 ? elapsed / config.duration : 1;
            const progress =
              typeof config.easing === 'function'
                ? config.easing(fraction)
                : fraction;
            value.setValue(from + (config.toValue - from) * progress);
            if (elapsed < config.duration) frame();
            else {
              timer = undefined;
              value.jobs.delete(stop);
              complete?.({ finished: true });
              complete = undefined;
            }
          }, step);
        };
        frame();
      },
      stop,
    };
  },
});
