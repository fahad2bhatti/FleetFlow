import { Fragment } from 'react';
import type { TripStatus } from '../store/types';

const FLOW: TripStatus[] = ['pending', 'assigned', 'in_transit', 'delivered'];
const NAMES: Record<string, string> = { pending: 'Order', assigned: 'Assigned', in_transit: 'On the road', delivered: 'Delivered' };

/** Progress steps: Order → Assigned → On the road → Delivered. */
export function TripSteps({ status }: { status: TripStatus }) {
  if (status === 'cancelled') return <span className="badge bad"><i />Cancelled</span>;
  const current = status === 'delayed' ? 2 : FLOW.indexOf(status);
  return (
    <div className="steps" aria-label={`Trip progress: ${status}`}>
      {FLOW.map((s, i) => {
        const done = i < current || status === 'delivered';
        const now = i === current && status !== 'delivered';
        return (
          <Fragment key={s}>
            {i > 0 && <span className={`step-line ${i <= current ? 'done' : ''}`} />}
            <span className={`step ${done ? 'done' : ''} ${now ? 'now' : ''}`}>
              <span className="n">{done ? '✓' : i + 1}</span>
              {s === 'in_transit' && status === 'delayed' ? 'Delayed' : NAMES[s]}
            </span>
          </Fragment>
        );
      })}
    </div>
  );
}
