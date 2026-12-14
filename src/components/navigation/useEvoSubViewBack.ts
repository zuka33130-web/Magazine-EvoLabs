import { useEffect, useRef, type MutableRefObject } from 'react';

export type EvoSubViewBackHandlerRef = MutableRefObject<(() => boolean) | null>;

/** Lets the persistent App header close an embedded lab before leaving its parent tome. */
export function useEvoSubViewBack(
  handlerRef: EvoSubViewBackHandlerRef | undefined,
  active: boolean,
  onClose: () => void,
) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!handlerRef || !active) return;
    const handler = () => {
      closeRef.current();
      return true;
    };
    handlerRef.current = handler;
    return () => {
      if (handlerRef.current === handler) handlerRef.current = null;
    };
  }, [handlerRef, active]);
}
