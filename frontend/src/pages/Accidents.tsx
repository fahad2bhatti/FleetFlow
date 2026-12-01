import { Link } from 'react-router-dom';
import { createColumnHelper } from '@tanstack/react-table';
import { z } from 'zod';
import { ResourcePage } from '../components/ResourcePage';
import { StatusBadge } from '../components/ui';
import { accidentsRes } from '../store/resources';
import type { Accident, Driver, Trip, Vehicle } from '../store/types';
import { enumOptions, f, useOptions } from '../lib/forms';
import { date, pkr, toInputDate } from '../lib/format';

const SEVERITY = ['minor', 'major', 'critical'] as const;
const col = createColumnHelper<Accident>();
const columns = [
  col.accessor('occurredAt', { header: 'Date', enableSorting: true, cell: (c) => date(c.getValue()) }),
  col.display({ id: 'driver', header: 'Driver', cell: ({ row }) => <Link to={`/drivers/${row.original.driverId}`}>{row.original.driver?.fullName}</Link> }),
  col.display({ id: 'vehicle', header: 'Vehicle', cell: ({ row }) => row.original.vehicle?.registrationNumber }),
  col.display({ id: 'trip', header: 'Trip', cell: ({ row }) => (row.original.trip ? <Link to={`/trips/${row.original.tripId}`}>{row.original.trip.tripNumber}</Link> : '—') }),
  col.accessor('location', { header: 'Location', cell: (c) => c.getValue() ?? '—' }),
  col.accessor('description', { header: 'What happened' }),
  col.accessor('severity', { header: 'Severity', enableSorting: true, cell: (c) => <StatusBadge status={c.getValue()} /> }),
  col.accessor('damageCost', { header: 'Damage', enableSorting: true, cell: (c) => pkr(c.getValue()) }),
];

const schema = z.object({
  driverId: f.id(), vehicleId: f.id(), tripId: f.optId(), occurredAt: f.date(), location: f.optText(150),
  description: f.text(3, 2000), severity: f.select(SEVERITY), damageCost: f.num(0),
});

export default function Accidents() {
  const drivers = useOptions<Driver>('/drivers', (d) => ({ value: d.id, label: d.fullName }));
  const vehicles = useOptions<Vehicle>('/vehicles', (v) => ({ value: v.id, label: v.registrationNumber }));
  const trips = useOptions<Trip>('/trips', (t) => ({ value: t.id, label: `${t.tripNumber} · ${t.origin} → ${t.destination}` }), { limit: 200 });
  return (
    <ResourcePage<Accident>
      resource={accidentsRes}
      module="accidents"
      title="Accident records"
      subtitle="Incidents per driver and vehicle. They count in driver performance."
      noun="accident record"
      createLabel="Record accident"
      columns={columns}
      filters={[{ key: 'severity', label: 'Severity', options: enumOptions(SEVERITY).map((o) => ({ value: String(o.value), label: o.label })) }]}
      fields={() => [
        { name: 'driverId', label: 'Driver', type: 'select', options: drivers },
        { name: 'vehicleId', label: 'Vehicle', type: 'select', options: vehicles },
        { name: 'occurredAt', label: 'Date', type: 'date' },
        { name: 'tripId', label: 'Trip (optional)', type: 'select', options: trips, placeholder: 'No trip' },
        { name: 'location', label: 'Location' },
        { name: 'severity', label: 'Severity', type: 'select', options: enumOptions(SEVERITY) },
        { name: 'damageCost', label: 'Damage cost (PKR)', type: 'number' },
        { name: 'description', label: 'What happened', type: 'textarea' },
      ]}
      schema={() => schema}
      toForm={(r) => ({
        driverId: r?.driverId ?? '', vehicleId: r?.vehicleId ?? '', tripId: r?.tripId ?? '', occurredAt: toInputDate(r?.occurredAt) || toInputDate(new Date()),
        location: r?.location ?? '', description: r?.description ?? '', severity: r?.severity ?? 'minor', damageCost: r?.damageCost ?? 0,
      })}
    />
  );
}
