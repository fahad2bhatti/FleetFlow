import { createColumnHelper } from '@tanstack/react-table';
import { z } from 'zod';
import { ResourcePage } from '../components/ResourcePage';
import { StatusBadge } from '../components/ui';
import { companiesRes } from '../store/resources';
import type { Company } from '../store/types';
import { f } from '../lib/forms';

const col = createColumnHelper<Company>();
const columns = [
  col.accessor('name', { header: 'Company', cell: (c) => <strong>{c.getValue()}</strong> }),
  col.accessor('code', { header: 'Code', cell: (c) => <code>{c.getValue()}</code> }),
  col.accessor('city', { header: 'City' }),
  col.accessor('phone', { header: 'Phone', cell: (c) => c.getValue() ?? '—' }),
  col.accessor('userCount', { header: 'Users', cell: (c) => c.getValue() ?? 0 }),
  col.accessor('isActive', { header: 'Status', cell: (c) => <StatusBadge status={c.getValue() ? 'active' : 'inactive'} /> }),
];

const schema = z.object({
  name: f.text(2, 150), code: f.text(2, 50), city: f.text(2, 80), phone: f.optText(30), address: f.optText(255), isActive: z.boolean(),
});

/** Multi-company ready: every business row has a companyId and every query is scoped to it. */
export default function Companies() {
  return (
    <ResourcePage<Company>
      resource={companiesRes}
      module="companies"
      title="Companies"
      subtitle="Each company sees only its own fleet. New users join a company with its code."
      noun="company"
      columns={columns}
      fields={() => [
        { name: 'name', label: 'Company name' },
        { name: 'code', label: 'Code', hint: 'Used when registering, e.g. FSD-LOGISTICS' },
        { name: 'city', label: 'City' },
        { name: 'phone', label: 'Phone', type: 'tel' },
        { name: 'address', label: 'Address', full: true },
        { name: 'isActive', label: 'Active', type: 'checkbox', full: true },
      ]}
      schema={() => schema}
      toPayload={(v) => ({ ...v, code: String(v.code).toUpperCase() })}
      toForm={(r) => ({ name: r?.name ?? '', code: r?.code ?? '', city: r?.city ?? 'Faisalabad', phone: r?.phone ?? '', address: r?.address ?? '', isActive: r?.isActive ?? true })}
    />
  );
}
