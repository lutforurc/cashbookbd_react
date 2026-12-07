import { useEffect, useRef } from 'react';

/**
 * Escape closes an open overlay. The handler is read through a ref, so a caller
 * passing a fresh arrow every render does not re-bind the listener.
 */
const useEscapeClose = (active: boolean, onClose: () => void) => {
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close.current();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [active]);
};

export default useEscapeClose;
