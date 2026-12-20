import { useCallback, useLayoutEffect, useMemo, useRef } from 'react';

/** Retire JS callbacks on committed changes/unmount. Distinct logical requests
 * must also key their modal component: Fabric reads current props from a native
 * event target at delivery, so a JS token alone cannot identify an old event. */
export default function useOverlayEscape(
  visible: boolean,
  onRequestClose: () => void,
) {
  const entry = useMemo(
    () => ({ visible, close: onRequestClose }),
    [visible, onRequestClose],
  );
  const current = useRef<typeof entry | undefined>(undefined);
  useLayoutEffect(() => {
    current.current = entry;
    return () => {
      if (current.current === entry) current.current = undefined;
    };
  }, [entry]);
  return useCallback(() => {
    if (entry.visible && current.current === entry) entry.close();
  }, [entry]);
}
