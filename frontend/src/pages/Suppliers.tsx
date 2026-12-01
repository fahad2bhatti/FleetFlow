import { createColumnHelper } from '@tanstack/react-table';
import { z } from 'zod';
import { ResourcePage } from '../components/ResourcePage';
import { StatusBadge } from '../components/ui';
import { suppliersRes } from '../store/resources';
import type { Supplier } from '../store/types';
import { enumOptions, f } from '../lib/forms';
import { label } from '../lib/format';

const TYPES = ['fuel', 'service', 'parts', 'other'] as const;
const col = createColumnHelper<Supplier>();
const columns = [
  col.accessor('name', { header: 'Name', enableSorting: true, cell: (c) => <strong>{c.getValue()}</strong> }),
  col.accessor('type', { header: 'Type', enableSorting: true, cell: (c) => label(c.getValue()) }),
  col.accessor('phone', { header: 'Phone', cell: (c) => c.getValue() ?? '—' }),
  col.accessor('email', { header: 'Email', cell: (c) => c.getValue() || '—' }),
  col.accessor('address', { header: 'Address', cell: (c) => c.getValue() ?? '—' }),
  col.accessor('isActive', { header: 'Status', cell: (c) => <StatusBadge status={c.getValue() ? 'active' : 'inactive'} /> }),
];

const schema = z.object({
  name: f.text(2, 120), type: f.select(TYPES), phone: f.optText(30), email: f.optEmail(), address: f.optText(255), isActive: z.boolean(),
});

export default function Suppliers() {
  return (
    <ResourcePage<Supplier>
      resource={suppliersRes}
      module="suppliers"
      title="Suppliers"
      subtitle="Fuel stations, workshops and parts shops."
      noun="supplier"
      columns={columns}
      filters={[{ key: 'type', label: 'Type', options: enumOptions(TYPES).map((o) => ({ value: String(o.value), label: o.label })) }]}
      fields={() => [
        { name: 'name', label: 'Name' },
        { name: 'type', label: 'Type', type: 'select', options: enumOptions(TYPES) },
        { name: 'phone', label: 'Phone', type: 'tel' },
        { name: 'email', label: 'Email', type: 'email' },
        { name: 'address', label: 'Address', full: true },
        { name: 'isActive', label: 'Active', type: 'checkbox', full: true },
      ]}
      schema={() => schema}
      toForm={(r) => ({ name: r?.name ?? '', type: r?.type ?? 'fuel', phone: r?.phone ?? '', email: r?.email ?? '', address: r?.address ?? '', isActive: r?.isActive ?? true })}
    />
  );
}
