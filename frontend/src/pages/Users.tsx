import { createColumnHelper } from '@tanstack/react-table';
import { z } from 'zod';
import { Check, Minus } from 'lucide-react';
import { ResourcePage } from '../components/ResourcePage';
import { StatusBadge } from '../components/ui';
import { usersRes } from '../store/resources';
import type { UserRow } from '../store/types';
import { f } from '../lib/forms';
import { dateTime } from '../lib/format';
import { Action, Module, PERMISSIONS, Role, ROLE_LABEL } from '../lib/permissions';

const ROLES = Object.keys(ROLE_LABEL) as [Role, ...Role[]];
const roleOptions = ROLES.map((r) => ({ value: r, label: ROLE_LABEL[r] }));

const col = createColumnHelper<UserRow>();
const columns = [
  col.accessor('name', { header: 'Name', enableSorting: true, cell: (c) => <strong>{c.getValue()}</strong> }),
  col.accessor('email', { header: 'Email', enableSorting: true }),
  col.accessor('role', { header: 'Role', enableSorting: true, cell: (c) => <span className="badge neutral"><i />{ROLE_LABEL[c.getValue() as Role]}</span> }),
  col.accessor('phone', { header: 'Phone', cell: (c) => c.getValue() ?? '—' }),
  col.accessor('isActive', { header: 'Status', cell: (c) => <StatusBadge status={c.getValue() ? 'active' : 'inactive'} /> }),
  col.accessor('lastLoginAt', { header: 'Last login', enableSorting: true, cell: (c) => dateTime(c.getValue()) }),
];

const base = { name: f.text(2, 120), email: f.email(), phone: f.optText(30), role: f.select(ROLES), isActive: z.boolean() };
const createSchema = z.object({ ...base, password: z.string().min(6, 'At least 6 characters') });
const editSchema = z.object({ ...base, password: z.preprocess((v) => (v === '' ? undefined : v), z.string().min(6, 'At least 6 characters').optional()) });

const MODULE_LABEL: Partial<Record<Module, string>> = { vehicleTypes: 'Vehicle types', fuelLogs: 'Fuel logs', auditLogs: 'Audit logs' };
const ACTIONS: Action[] = ['view', 'create', 'update', 'delete', 'approve', 'assign', 'status', 'export'];

/** Read-only view of the permission matrix (same table the server enforces). */
function PermissionMatrix() {
  const modules = Object.keys(PERMISSIONS) as Module[];
  return (
    <div className="card page-enter" style={{ marginTop: '1.1rem' }}>
      <div className="card-head">
        <div>
          <h3>Permission matrix</h3>
          <p>Role × module × action. The backend <code>permit()</code> middleware uses the same table.</p>
        </div>
      </div>
      <div className="table-wrap">
        <table className="tbl" style={{ fontSize: '.84rem' }}>
          <thead>
            <tr>
              <th>Module</th>
              {ROLES.map((r) => <th key={r}>{ROLE_LABEL[r]}</th>)}
            </tr>
          </thead>
          <tbody>
            {modules.map((m) => (
              <tr key={m}>
                <td><strong>{MODULE_LABEL[m] ?? m.charAt(0).toUpperCase() + m.slice(1)}</strong></td>
                {ROLES.map((r) => {
                  const acts = ACTIONS.filter((a) => PERMISSIONS[m][a]?.includes(r));
                  return (
                    <td key={r}>
                      {acts.length ? (
                        <span style={{ display: 'inline-flex', gap: '.3rem', alignItems: 'center', flexWrap: 'wrap' }}>
                          <Check size={14} color="var(--ok)" />
                          <span className="muted">{acts.join(', ')}</span>
                        </span>
                      ) : (
                        <Minus size={14} color="var(--faint)" />
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function Users() {
  return (
    <div>
      <ResourcePage<UserRow>
        resource={usersRes}
        module="users"
        title="Users & roles"
        subtitle="Create accounts and give each person one role."
        noun="user"
        columns={columns}
        filters={[{ key: 'role', label: 'Role', options: roleOptions.map((o) => ({ value: o.value, label: o.label })) }]}
        fields={(editing) => [
          { name: 'name', label: 'Full name' },
          { name: 'email', label: 'Email', type: 'email' },
          { name: 'phone', label: 'Phone', type: 'tel' },
          { name: 'role', label: 'Role', type: 'select', options: roleOptions },
          { name: 'password', label: editing ? 'New password (leave empty to keep)' : 'Password', type: 'password' },
          { name: 'isActive', label: 'Account active', type: 'checkbox' },
        ]}
        schema={(editing) => (editing ? editSchema : createSchema)}
        toForm={(r) => ({ name: r?.name ?? '', email: r?.email ?? '', phone: r?.phone ?? '', role: r?.role ?? 'dispatcher', password: '', isActive: r?.isActive ?? true })}
      />
      <PermissionMatrix />
    </div>
  );
}
