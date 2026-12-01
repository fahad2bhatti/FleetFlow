import { createColumnHelper } from '@tanstack/react-table';
import { ResourcePage } from '../components/ResourcePage';
import { auditRes } from '../store/resources';
import type { AuditEntry } from '../store/types';
import { dateTime, label } from '../lib/format';

/** Shows "status: pending → assigned" style summaries of what changed. */
export function ChangeSummary({ entry }: { entry: AuditEntry }) {
  const keys = Object.keys(entry.newValues ?? entry.oldValues ?? {}).slice(0, 4);
  if (!keys.length) return <span className="muted">—</span>;
  const show = (v: unknown) => (v === null || v === undefined || v === '' ? '∅' : typeof v === 'object' ? JSON.stringify(v) : String(v).slice(0, 40));
  return (
    <span className="small" style={{ display: 'flex', flexDirection: 'column', gap: '.15rem' }}>
      {keys.map((k) => (
        <span key={k}>
          <b>{k}</b>:{' '}
          {entry.oldValues && k in entry.oldValues && <span className="muted">{show(entry.oldValues[k])} → </span>}
          {show(entry.newValues?.[k])}
        </span>
      ))}
    </span>
  );
}

const col = createColumnHelper<AuditEntry>();
const columns = [
  col.accessor('createdAt', { header: 'When', cell: (c) => dateTime(c.getValue()) }),
  col.display({ id: 'user', header: 'Who', cell: ({ row }) => row.original.user?.name ?? 'System' }),
  col.accessor('action', { header: 'Action', cell: (c) => <span className="badge neutral"><i />{label(c.getValue())}</span> }),
  col.accessor('entity', { header: 'Record', cell: ({ row }) => <span><b>{row.original.entity}</b> #{row.original.entityId}</span> }),
  col.display({ id: 'changes', header: 'Changes', cell: ({ row }) => <ChangeSummary entry={row.original} /> }),
  col.accessor('ipAddress', { header: 'IP', cell: (c) => <span className="muted small">{c.getValue() ?? '—'}</span> }),
];

const opts = (xs: string[]) => xs.map((x) => ({ value: x, label: label(x) }));

export default function AuditLogs() {
  return (
    <ResourcePage<AuditEntry>
      resource={auditRes}
      module="auditLogs"
      title="Audit logs"
      subtitle="Who changed what, and when. Written automatically by the server."
      noun="log"
      columns={columns}
      defaultQuery={{ limit: 20 }}
      searchPlaceholder="Search by record, action or user…"
      initialHidden={['ipAddress']}
      filters={[
        { key: 'entity', label: 'Record', options: opts(['Trip', 'Vehicle', 'Driver', 'Expense', 'Maintenance', 'FuelLog', 'User', 'Company', 'VehicleType', 'Supplier', 'Delivery', 'AccidentRecord']) },
        { key: 'action', label: 'Action', options: opts(['create', 'update', 'delete', 'status_change', 'assign', 'approve', 'reject', 'login', 'location']) },
      ]}
    />
  );
}
