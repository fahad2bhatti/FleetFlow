import { Link } from 'react-router-dom';
import { createColumnHelper } from '@tanstack/react-table';
import { z } from 'zod';
import { ResourcePage } from '../components/ResourcePage';
import { StatusBadge } from '../components/ui';
import { driversRes } from '../store/resources';
import type { Driver, Vehicle } from '../store/types';
import { enumOptions, f, useOptions } from '../lib/forms';
import { date, daysLeftText, toInputDate } from '../lib/format';

const STATUS = ['available', 'off_duty'] as const;
const col = createColumnHelper<Driver>();
const columns = [
  col.accessor('fullName', { header: 'Driver', enableSorting: true, cell: ({ row }) => <Link to={`/drivers/${row.original.id}`}><strong>{row.original.fullName}</strong></Link> }),
  col.accessor('phone', { header: 'Phone' }),
  col.accessor('licenseNumber', { header: 'Licence no.' }),
  col.accessor('licenseExpiry', {
    header: 'Licence expiry',
    enableSorting: true,
    cell: ({ row }) => (
      <span className="row" style={{ gap: '.4rem' }}>
        {date(row.original.licenseExpiry)}
        {row.original.licenseStatus !== 'valid' && <StatusBadge status={row.original.licenseStatus ?? 'valid'} text={daysLeftText(row.original.licenseDaysLeft)} />}
      </span>
    ),
  }),
  col.display({ id: 'vehicle', header: 'Regular vehicle', cell: ({ row }) => row.original.assignedVehicle?.registrationNumber ?? '—' }),
  col.accessor('status', { header: 'Status', enableSorting: true, cell: (c) => <StatusBadge status={c.getValue()} /> }),
  col.display({ id: 'login', header: 'Login', cell: ({ row }) => row.original.user?.email ?? <span className="muted">No account</span> }),
];

const base = {
  fullName: f.text(2, 120), phone: f.text(7, 30), cnic: f.optText(20), licenseNumber: f.text(3, 40), licenseExpiry: f.date(),
  address: f.optText(255), status: f.select(STATUS), assignedVehicleId: f.optId(), joinedAt: f.optDate(),
};
const createSchema = z.object({ ...base, email: f.optEmail(), password: z.preprocess((v) => (v === '' ? null : v), z.string().min(6, 'At least 6 characters').nullable()) });
const editSchema = z.object(base);

export default function Drivers() {
  const vehicles = useOptions<Vehicle>('/vehicles', (v) => ({ value: v.id, label: v.registrationNumber }));
  return (
    <ResourcePage<Driver>
      resource={driversRes}
      module="drivers"
      title="Drivers"
      subtitle="Profiles, licences and who drives what. Expired licences are blocked from dispatch."
      noun="driver"
      columns={columns}
      searchPlaceholder="Search name, phone, licence…"
      rowLink={(d) => `/drivers/${d.id}`}
      filters={[
        { key: 'status', label: 'Status', options: enumOptions(['available', 'on_trip', 'off_duty']).map((o) => ({ value: String(o.value), label: o.label })) },
        { key: 'license', label: 'Licence', options: [{ value: 'valid', label: 'Valid' }, { value: 'expiring', label: 'Expiring in 30 days' }, { value: 'expired', label: 'Expired' }] },
      ]}
      fields={(editing) => [
        { name: 'fullName', label: 'Full name' },
        { name: 'phone', label: 'Phone', type: 'tel', placeholder: '0300-1234567' },
        { name: 'cnic', label: 'CNIC', placeholder: '33100-1234567-1' },
        { name: 'licenseNumber', label: 'Licence number' },
        { name: 'licenseExpiry', label: 'Licence expiry', type: 'date' },
        { name: 'assignedVehicleId', label: 'Regular vehicle', type: 'select', options: vehicles, placeholder: 'None' },
        { name: 'status', label: 'Status', type: 'select', options: enumOptions(STATUS), hidden: editing?.status === 'on_trip' },
        { name: 'joinedAt', label: 'Joined on', type: 'date' },
        { name: 'address', label: 'Address', full: true },
        { name: 'email', label: 'Login email (optional)', type: 'email', hidden: !!editing, hint: 'Creates a Driver login so they can use the app.' },
        { name: 'password', label: 'Login password', type: 'password', hidden: !!editing },
      ]}
      schema={(editing) => (editing ? (editing.status === 'on_trip' ? editSchema.omit({ status: true }) : editSchema) : createSchema)}
      toPayload={(v, editing) => {
        const body: Record<string, unknown> = { ...v };
        if (!body.email) { delete body.email; delete body.password; }
        if (editing?.status === 'on_trip') delete body.status;
        return body;
      }}
      toForm={(r) => ({
        fullName: r?.fullName ?? '', phone: r?.phone ?? '', cnic: r?.cnic ?? '', licenseNumber: r?.licenseNumber ?? '', licenseExpiry: toInputDate(r?.licenseExpiry),
        address: r?.address ?? '', status: r?.status === 'on_trip' ? 'available' : r?.status ?? 'available', assignedVehicleId: r?.assignedVehicleId ?? '',
        joinedAt: toInputDate(r?.joinedAt), email: '', password: '',
      })}
    />
  );
}
