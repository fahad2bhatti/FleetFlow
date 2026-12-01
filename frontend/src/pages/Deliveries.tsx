import { Link } from 'react-router-dom';
import { createColumnHelper } from '@tanstack/react-table';
import { z } from 'zod';
import { ResourcePage } from '../components/ResourcePage';
import { StatusBadge } from '../components/ui';
import { deliveriesRes } from '../store/resources';
import type { Delivery, Trip } from '../store/types';
import { enumOptions, f, useOptions } from '../lib/forms';
import { dateTime, num } from '../lib/format';
import { useAppSelector } from '../store';

const STATUS = ['pending', 'delivered', 'failed'] as const;
const col = createColumnHelper<Delivery>();
const columns = [
  col.display({ id: 'trip', header: 'Trip', cell: ({ row }) => <Link to={`/trips/${row.original.tripId}`}><strong>{row.original.trip?.tripNumber}</strong></Link> }),
  col.accessor('customerName', { header: 'Customer', enableSorting: true }),
  col.accessor('customerPhone', { header: 'Phone', cell: (c) => c.getValue() ?? '—' }),
  col.accessor('address', { header: 'Address' }),
  col.accessor('weightKg', { header: 'Weight', cell: (c) => `${num(c.getValue())} kg` }),
  col.accessor('status', { header: 'Status', enableSorting: true, cell: (c) => <StatusBadge status={c.getValue()} /> }),
  col.accessor('receivedBy', { header: 'Received by', cell: (c) => c.getValue() ?? '—' }),
  col.accessor('deliveredAt', { header: 'Delivered', enableSorting: true, cell: (c) => dateTime(c.getValue()) }),
];

const fullSchema = z.object({
  tripId: f.id(), customerName: f.text(2, 120), customerPhone: f.optText(30), address: f.text(3, 255), cargoDescription: f.optText(255),
  weightKg: f.num(0), status: f.select(STATUS), receivedBy: f.optText(120), proofNotes: f.optText(2000),
});
const driverSchema = z.object({ status: f.select(STATUS), receivedBy: f.optText(120), proofNotes: f.optText(2000) });

export default function Deliveries() {
  const role = useAppSelector((s) => s.auth.user?.role);
  const isDriver = role === 'driver';
  const trips = useOptions<Trip>('/trips', (t) => ({ value: t.id, label: `${t.tripNumber} · ${t.destination}` }), { limit: 200, status: 'pending,assigned,in_transit,delayed' }, !isDriver);
  return (
    <ResourcePage<Delivery>
      resource={deliveriesRes}
      module="deliveries"
      title={isDriver ? 'My deliveries' : 'Deliveries'}
      subtitle="Drop-off points of each trip: customer, cargo and proof of delivery."
      noun="delivery"
      columns={columns}
      initialHidden={['customerPhone']}
      filters={[{ key: 'status', label: 'Status', options: enumOptions(STATUS).map((o) => ({ value: String(o.value), label: o.label })) }]}
      fields={() =>
        isDriver
          ? [
              { name: 'status', label: 'Status', type: 'select', options: enumOptions(STATUS) },
              { name: 'receivedBy', label: 'Received by' },
              { name: 'proofNotes', label: 'Proof / notes', type: 'textarea' },
            ]
          : [
              { name: 'tripId', label: 'Trip', type: 'select', options: trips },
              { name: 'customerName', label: 'Customer name' },
              { name: 'customerPhone', label: 'Customer phone', type: 'tel' },
              { name: 'weightKg', label: 'Weight (kg)', type: 'number' },
              { name: 'address', label: 'Delivery address', full: true },
              { name: 'cargoDescription', label: 'Cargo', full: true },
              { name: 'status', label: 'Status', type: 'select', options: enumOptions(STATUS) },
              { name: 'receivedBy', label: 'Received by' },
              { name: 'proofNotes', label: 'Proof / notes', type: 'textarea' },
            ]
      }
      schema={() => (isDriver ? driverSchema : fullSchema)}
      toForm={(r) => ({
        tripId: r?.tripId ?? '', customerName: r?.customerName ?? '', customerPhone: r?.customerPhone ?? '', address: r?.address ?? '',
        cargoDescription: r?.cargoDescription ?? '', weightKg: r?.weightKg ?? 0, status: r?.status ?? 'pending', receivedBy: r?.receivedBy ?? '', proofNotes: r?.proofNotes ?? '',
      })}
    />
  );
}
