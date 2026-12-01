import { Link } from 'react-router-dom';
import { createColumnHelper } from '@tanstack/react-table';
import { z } from 'zod';
import { ResourcePage } from '../components/ResourcePage';
import { StatusBadge } from '../components/ui';
import { vehiclesRes } from '../store/resources';
import type { Vehicle, VehicleType } from '../store/types';
import { enumOptions, f, useOptions } from '../lib/forms';
import { date, daysLeftText, num, toInputDate } from '../lib/format';

const STATUS = ['available', 'maintenance'] as const;

function Expiry({ value }: { value: string | null }) {
  if (!value) return <span className="muted">—</span>;
  const days = Math.round((new Date(value).getTime() - Date.now()) / 86_400_000);
  const tone = days < 0 ? 'var(--bad)' : days <= 30 ? 'var(--warn)' : undefined;
  return (
    <span title={daysLeftText(days)} style={{ color: tone, fontWeight: tone ? 700 : undefined }}>
      {date(value)}
    </span>
  );
}

const col = createColumnHelper<Vehicle>();
const columns = [
  col.accessor('registrationNumber', { header: 'Registration', enableSorting: true, cell: ({ row }) => <Link to={`/vehicles/${row.original.id}`}><strong>{row.original.registrationNumber}</strong></Link> }),
  col.accessor('brand', { header: 'Make / model', enableSorting: true, cell: ({ row }) => `${row.original.brand} ${row.original.model}` }),
  col.display({ id: 'type', header: 'Type', cell: ({ row }) => row.original.vehicleType?.name }),
  col.accessor('status', { header: 'Status', enableSorting: true, cell: (c) => <StatusBadge status={c.getValue()} /> }),
  col.accessor('odometerKm', { header: 'Odometer', enableSorting: true, cell: (c) => `${num(c.getValue())} km` }),
  col.display({
    id: 'service',
    header: 'Next service',
    cell: ({ row }) => {
      const s = row.original.service;
      if (!s) return '—';
      return s.isDue ? <StatusBadge status="expired" text="Overdue" /> : s.isDueSoon ? <StatusBadge status="pending" text={`${num(s.kmLeft)} km left`} /> : <span className="muted">{num(s.kmLeft)} km</span>;
    },
  }),
  col.accessor('insuranceExpiry', { header: 'Insurance', enableSorting: true, cell: (c) => <Expiry value={c.getValue()} /> }),
  col.accessor('registrationExpiry', { header: 'Registration exp.', enableSorting: true, cell: (c) => <Expiry value={c.getValue()} /> }),
];

const schema = z.object({
  registrationNumber: f.text(3, 30), brand: f.text(1, 60), model: f.text(1, 60), year: f.optNum(1970), vehicleTypeId: f.id(),
  purchaseDate: f.optDate(), status: f.select(STATUS), insuranceExpiry: f.optDate(), registrationExpiry: f.optDate(),
  odometerKm: f.num(0), serviceIntervalKm: f.num(500), serviceIntervalDays: f.num(7), lastServiceDate: f.optDate(), notes: f.optText(2000),
});

export default function Vehicles() {
  const types = useOptions<VehicleType>('/vehicle-types', (t) => ({ value: t.id, label: `${t.name} (${num(t.capacityKg)} kg)` }));
  return (
    <ResourcePage<Vehicle>
      resource={vehiclesRes}
      module="vehicles"
      title="Vehicles"
      subtitle="Every truck with its documents, service schedule and status."
      noun="vehicle"
      columns={columns}
      searchPlaceholder="Search registration, make, type…"
      rowLink={(v) => `/vehicles/${v.id}`}
      filters={[
        { key: 'status', label: 'Status', options: enumOptions(['available', 'on_trip', 'maintenance']).map((o) => ({ value: String(o.value), label: o.label })) },
        { key: 'vehicleTypeId', label: 'Type', options: types.map((t) => ({ value: String(t.value), label: t.label })) },
        { key: 'expiring', label: 'Documents', options: [{ value: '30', label: 'Expiring in 30 days' }] },
      ]}
      fields={(editing) => [
        { name: 'registrationNumber', label: 'Registration number', placeholder: 'FSD-4521' },
        { name: 'vehicleTypeId', label: 'Vehicle type', type: 'select', options: types },
        { name: 'brand', label: 'Brand', placeholder: 'Hino' },
        { name: 'model', label: 'Model', placeholder: '500 FM' },
        { name: 'year', label: 'Year', type: 'number' },
        { name: 'purchaseDate', label: 'Purchase date', type: 'date' },
        { name: 'status', label: 'Status', type: 'select', options: enumOptions(STATUS), hidden: editing?.status === 'on_trip', hint: '"On trip" is set automatically by trips.' },
        { name: 'odometerKm', label: 'Odometer (km)', type: 'number' },
        { name: 'insuranceExpiry', label: 'Insurance expiry', type: 'date' },
        { name: 'registrationExpiry', label: 'Registration expiry', type: 'date' },
        { name: 'serviceIntervalKm', label: 'Service every (km)', type: 'number' },
        { name: 'serviceIntervalDays', label: 'Service every (days)', type: 'number' },
        { name: 'lastServiceDate', label: 'Last service date', type: 'date' },
        { name: 'notes', label: 'Notes', type: 'textarea' },
      ]}
      schema={(editing) => (editing?.status === 'on_trip' ? schema.omit({ status: true }) : schema)}
      toPayload={(v, editing) => {
        const body = { ...v };
        if (editing?.status === 'on_trip') delete body.status;
        return body;
      }}
      toForm={(r) => ({
        registrationNumber: r?.registrationNumber ?? '', brand: r?.brand ?? '', model: r?.model ?? '', year: r?.year ?? '',
        vehicleTypeId: r?.vehicleTypeId ?? '', purchaseDate: toInputDate(r?.purchaseDate), status: r?.status === 'on_trip' ? 'available' : r?.status ?? 'available',
        insuranceExpiry: toInputDate(r?.insuranceExpiry), registrationExpiry: toInputDate(r?.registrationExpiry), odometerKm: r?.odometerKm ?? 0,
        serviceIntervalKm: r?.serviceIntervalKm ?? 10000, serviceIntervalDays: r?.serviceIntervalDays ?? 180, lastServiceDate: toInputDate(r?.lastServiceDate), notes: r?.notes ?? '',
      })}
    />
  );
}
