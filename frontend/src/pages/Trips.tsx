import { Link } from 'react-router-dom';
import { createColumnHelper } from '@tanstack/react-table';
import { z } from 'zod';
import { ResourcePage } from '../components/ResourcePage';
import { StatusBadge } from '../components/ui';
import { tripsRes } from '../store/resources';
import type { Trip, VehicleType } from '../store/types';
import { f, useOptions } from '../lib/forms';
import { dateTime, num, pkr, toInputDateTime } from '../lib/format';
import { coordsFor } from '../lib/cities';
import { useAppSelector } from '../store';

const STATUS = ['pending', 'assigned', 'in_transit', 'delayed', 'delivered', 'cancelled'];

const col = createColumnHelper<Trip>();
const columns = [
  col.accessor('tripNumber', { header: 'Trip', enableSorting: true, cell: ({ row }) => <Link to={`/trips/${row.original.id}`}><strong>{row.original.tripNumber}</strong></Link> }),
  col.display({ id: 'route', header: 'Route', cell: ({ row }) => `${row.original.origin} → ${row.original.destination}` }),
  col.accessor('cargoDescription', { header: 'Cargo', cell: ({ row }) => <span>{row.original.cargoDescription ?? '—'}<br /><span className="muted small">{num(row.original.cargoWeightKg)} kg</span></span> }),
  col.display({ id: 'vehicle', header: 'Vehicle', cell: ({ row }) => row.original.vehicle?.registrationNumber ?? <span className="muted">Not assigned</span> }),
  col.display({ id: 'driver', header: 'Driver', cell: ({ row }) => row.original.driver?.fullName ?? <span className="muted">—</span> }),
  col.accessor('status', { header: 'Status', enableSorting: true, cell: (c) => <StatusBadge status={c.getValue()} /> }),
  col.accessor('currentLocation', { header: 'Location', cell: (c) => c.getValue() ?? '—' }),
  col.accessor('scheduledAt', { header: 'Departure', enableSorting: true, cell: (c) => dateTime(c.getValue()) }),
  col.accessor('distanceKm', { header: 'Distance', enableSorting: true, cell: (c) => `${num(c.getValue())} km` }),
  col.accessor('revenue', { header: 'Freight', enableSorting: true, cell: (c) => pkr(c.getValue()) }),
];

const coord = () => f.optNum(-180);
const schema = (isNew: boolean) =>
  z.object({
    origin: f.text(2, 150), destination: f.text(2, 150), scheduledAt: f.dateTime(), expectedDeliveryAt: f.optText(30),
    distanceKm: f.num(0), revenue: f.num(0), cargoDescription: f.optText(255), cargoWeightKg: f.num(0), requiredVehicleTypeId: f.optId(),
    originLat: coord(), originLng: coord(), destinationLat: coord(), destinationLng: coord(), notes: f.optText(2000),
    ...(isNew ? { customerName: f.text(2, 120), customerPhone: f.optText(30), address: f.text(3, 255) } : {}),
  });

/** Step 1 of dispatch: the delivery order. */
export default function Trips() {
  const role = useAppSelector((s) => s.auth.user?.role);
  const types = useOptions<VehicleType>('/vehicle-types', (t) => ({ value: t.id, label: `${t.name} (${num(t.capacityKg)} kg)` }), {}, role !== 'driver');

  return (
    <ResourcePage<Trip>
      resource={tripsRes}
      module="trips"
      title={role === 'driver' ? 'My trips' : 'Trips & dispatch'}
      subtitle={role === 'driver' ? 'Trips assigned to you. Open one to start, update or deliver it.' : 'Delivery orders from creation to delivery. Click a trip to assign and track it.'}
      noun="delivery order"
      createLabel="New delivery order"
      columns={columns}
      searchPlaceholder="Search trip no., city, vehicle, driver…"
      rowLink={(t) => `/trips/${t.id}`}
      defaultQuery={{ sortBy: 'scheduledAt', sortOrder: 'desc' }}
      initialHidden={['currentLocation', 'distanceKm']}
      filters={[{ key: 'status', label: 'Status', options: STATUS.map((s) => ({ value: s, label: s.replace('_', ' ') })) }]}
      canEditRow={(t) => t.status === 'pending' || t.status === 'assigned'}
      canDeleteRow={(t) => t.status === 'pending' || t.status === 'cancelled'}
      fields={(editing) => [
        { name: 'origin', label: 'From', placeholder: 'Faisalabad' },
        { name: 'destination', label: 'To', placeholder: 'Lahore' },
        { name: 'scheduledAt', label: 'Departure', type: 'datetime-local' },
        { name: 'expectedDeliveryAt', label: 'Expected delivery', type: 'datetime-local', hint: 'Used for the on-time rate' },
        { name: 'cargoDescription', label: 'Cargo', placeholder: 'Textile bales' },
        { name: 'cargoWeightKg', label: 'Weight (kg)', type: 'number' },
        { name: 'distanceKm', label: 'Distance (km)', type: 'number' },
        { name: 'revenue', label: 'Freight charge (PKR)', type: 'number' },
        { name: 'requiredVehicleTypeId', label: 'Vehicle type needed', type: 'select', options: types, placeholder: 'Any type' },
        { name: 'customerName', label: 'Customer name', hidden: !!editing },
        { name: 'customerPhone', label: 'Customer phone', type: 'tel', hidden: !!editing },
        { name: 'address', label: 'Delivery address', full: true, hidden: !!editing },
        { name: 'originLat', label: 'From latitude (optional)', type: 'number', hint: 'Filled from the city name if empty' },
        { name: 'originLng', label: 'From longitude (optional)', type: 'number' },
        { name: 'destinationLat', label: 'To latitude (optional)', type: 'number' },
        { name: 'destinationLng', label: 'To longitude (optional)', type: 'number' },
        { name: 'notes', label: 'Notes', type: 'textarea' },
      ]}
      schema={(editing) => schema(!editing)}
      toPayload={(v, editing) => {
        const from = coordsFor(String(v.origin));
        const to = coordsFor(String(v.destination));
        const body: Record<string, unknown> = {
          origin: v.origin, destination: v.destination,
          scheduledAt: new Date(String(v.scheduledAt)).toISOString(),
          expectedDeliveryAt: v.expectedDeliveryAt ? new Date(String(v.expectedDeliveryAt)).toISOString() : null,
          distanceKm: v.distanceKm, revenue: v.revenue, cargoDescription: v.cargoDescription, cargoWeightKg: v.cargoWeightKg,
          requiredVehicleTypeId: v.requiredVehicleTypeId, notes: v.notes,
          originLat: v.originLat ?? from?.[0] ?? null, originLng: v.originLng ?? from?.[1] ?? null,
          destinationLat: v.destinationLat ?? to?.[0] ?? null, destinationLng: v.destinationLng ?? to?.[1] ?? null,
        };
        if (!editing) body.delivery = { customerName: v.customerName, customerPhone: v.customerPhone, address: v.address, cargoDescription: v.cargoDescription, weightKg: v.cargoWeightKg };
        return body;
      }}
      toForm={(r) => {
        const tomorrow = new Date(Date.now() + 86_400_000);
        tomorrow.setHours(8, 0, 0, 0);
        return {
          origin: r?.origin ?? 'Faisalabad', destination: r?.destination ?? '', scheduledAt: toInputDateTime(r?.scheduledAt ?? tomorrow),
          expectedDeliveryAt: toInputDateTime(r?.expectedDeliveryAt), distanceKm: r?.distanceKm ?? '', revenue: r?.revenue ?? '',
          cargoDescription: r?.cargoDescription ?? '', cargoWeightKg: r?.cargoWeightKg ?? '', requiredVehicleTypeId: r?.requiredVehicleTypeId ?? '',
          originLat: r?.originLat ?? '', originLng: r?.originLng ?? '', destinationLat: r?.destinationLat ?? '', destinationLng: r?.destinationLng ?? '',
          notes: r?.notes ?? '', customerName: '', customerPhone: '', address: '',
        };
      }}
    />
  );
}
