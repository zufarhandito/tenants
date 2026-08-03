import { useSetAtom } from 'jotai';
import { useEffect } from 'react';

import { tickClockAtom } from '../state/delivery-atoms';

/**
 * Moves `nowAtom` every 30 seconds so queue ages and the SLA warning stay
 * honest while the screen sits open. Renders nothing; it exists to own the
 * interval in one place instead of one timer per card.
 */
export function DeliveryClock() {
  const tick = useSetAtom(tickClockAtom);

  useEffect(() => {
    const timer = setInterval(tick, 30_000);
    return () => clearInterval(timer);
  }, [tick]);

  return null;
}
