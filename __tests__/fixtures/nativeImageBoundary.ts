import React from 'react';

type EventName =
  | 'onFastImageLoadStart'
  | 'onFastImageLoad'
  | 'onFastImageError'
  | 'onFastImageLoadEnd';
type NativeProps = Partial<Record<EventName, (event: unknown) => void>> & {
  [key: string]: unknown;
};
let nextIdentity = 0;
const currentProps = new Map<number, NativeProps>();

/** Only the native image boundary is doubled; FastImage's JS wrapper is real.
 * Dispatch resolves current props for a native identity, like Fabric, instead
 * of calling the callback closure captured when a URL request began.
 */
export function NativeImageBoundary(props: NativeProps) {
  const [identity] = React.useState(() => ++nextIdentity);
  React.useLayoutEffect(() => {
    currentProps.set(identity, props);
    return () => {
      currentProps.delete(identity);
    };
  });
  return React.createElement('NativeImage', {
    ...props,
    nativeIdentity: identity,
  });
}

/** Retired native views cannot dispatch a queued event to a reused URL. */
export function emitNativeImage(
  identity: number,
  eventName: EventName,
): boolean {
  const props = currentProps.get(identity);
  if (!props) return false;
  props[eventName]?.({ nativeEvent: { width: 1920, height: 1080 } });
  return true;
}
