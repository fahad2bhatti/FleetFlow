import { useState } from 'react';
import { Link } from 'react-router-dom';
import { createColumnHelper } from '@tanstack/react-table';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { Check, CheckCheck, Clock, Receipt, X } from 'lucide-react';
import { ResourcePage } from '../components/ResourcePage';
import { ConfirmDialog, StatCard, StatusBadge } from '../components/ui';
import { expensesRes } from '../store/resources';
import type { Expense, Trip } from '../store/types';
import { enumOptions, f, useOptions } from '../lib/forms';
import { date, label, pkr, toInputDate } from '../lib/format';
import { api } from '../lib/api';
import { can } from '../lib/permissions';
import { useAppSelector } from '../store';

const TYPES = ['fuel', 'toll', 'driver_allowance', 'repair', 'other'] as const;
const STATUS = ['pending', 'approved', 'rejected'];

const col = createColumnHelper<Expense>();
const baseColumns = [
  col.accessor('expenseDate', { header: 'Date', enableSorting: true, cell: (c) => date(c.getValue()) }),
  col.accessor('type', { header: 'Type', enableSorting: true, cell: (c) => <b>{label(c.getValue())}</b> }),
  col.accessor('amount', { header: 'Amount', enableSorting: true, cell: (c) => pkr(c.getValue()) }),
  col.display({ id: 'trip', header: 'Trip', cell: ({ row }) => (row.original.trip ? <Link to={`/trips/${row.original.tripId}`}>{row.original.trip.tripNumber}</Link> : '—') }),
  col.display({ id: 'vehicle', header: 'Vehicle', cell: ({ row }) => row.original.vehicle?.registrationNumber ?? '—' }),
  col.accessor('description', { header: 'Description', cell: (c) => c.getValue() ?? '—' }),
  col.display({ id: 'by', header: 'Submitted by', cell: ({ row }) => row.original.submittedBy?.name }),
  col.accessor('status', {
    header: 'Status',
    enableSorting: true,
    cell: ({ row }) => (
      <span title={row.original.rejectionReason ?? undefined}>
        <StatusBadge status={row.original.status} />
        {row.original.reviewedBy && <div className="muted small">by {row.original.reviewedBy.name}</div>}
      </span>
    ),
  }),
];

const schema = z.object({
  tripId: f.optId(), type: f.select(TYPES), amount: f.num(1), expenseDate: f.date(), description: f.optText(255), receiptNote: f.optText(255),
});

export default function Expenses() {
  const role = useAppSelector((s) => s.auth.user?.role);
  const state = useAppSelector((s) => expensesRes.select(s));
  const [reload, setReload] = useState(0);
  const [bulk, setBulk] = useState(false);
  const [busy, setBusy] = useState(false);
  const isDriver = role === 'driver';
  const canApprove = can(role, 'expenses', 'approve');
  const trips = useOptions<Trip>('/trips', (t) => ({ value: t.id, label: `${t.tripNumber} · ${t.origin} → ${t.destination}` }), { limit: 200, status: 'assigned,in_transit,delayed,delivered', sortBy: 'scheduledAt', sortOrder: 'desc' });

  const totals = (state.extra.totals as { status: string; amount: number; count: number }[] | undefined) ?? [];
  const t = (s: string) => totals.find((x) => x.status === s) ?? { amount: 0, count: 0 };
  const pendingOnPage = state.items.filter((e) => e.status === 'pending');

  async function review(e: Expense, status: 'approved' | 'rejected') {
    const rejectionReason = status === 'rejected' ? window.prompt('Reason for rejecting?') ?? '' : undefined;
    if (status === 'rejected' && !rejectionReason) return;
    try {
      await api.patch(`/expenses/${e.id}/review`, { status, rejectionReason });
      toast.success(`Expense ${status}`);
      setReload((n) => n + 1);
    } catch {
      /* interceptor */
    }
  }

  async function approveAll() {
    setBusy(true);
    try {
      await api.post('/expenses/review-bulk', { ids: pendingOnPage.map((e) => e.id), status: 'approved' });
      toast.success(`${pendingOnPage.length} expenses approved`);
      setBulk(false);
      setReload((n) => n + 1);
    } catch {
      /* interceptor */
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <ResourcePage<Expense>
        resource={expensesRes}
        module="expenses"
        title={isDriver ? 'My expenses' : 'Expenses'}
        subtitle={isDriver ? 'Submit tolls, fuel and other costs for your trips. The accountant approves them.' : 'Trip costs submitted by drivers. Only approved expenses count toward profit.'}
        noun="expense"
        createLabel="Submit expense"
        columns={baseColumns}
        reloadKey={reload}
        defaultQuery={{ sortBy: 'expenseDate', sortOrder: 'desc' }}
        filters={[
          { key: 'status', label: 'Status', options: STATUS.map((s) => ({ value: s, label: label(s) })) },
          { key: 'type', label: 'Type', options: enumOptions(TYPES).map((o) => ({ value: String(o.value), label: o.label })) },
        ]}
        headerActions={
          canApprove && pendingOnPage.length > 0 ? (
            <button className="btn amber" onClick={() => setBulk(true)}><CheckCheck size={18} /> Approve all {pendingOnPage.length}</button>
          ) : null
        }
        above={
          <div className="grid c3 stagger" style={{ marginBottom: '1.1rem' }}>
            <StatCard icon={<Clock size={20} />} value={t('pending').amount} format={pkr} label={`${t('pending').count} waiting for approval`} tone="warn" />
            <StatCard icon={<Check size={20} />} value={t('approved').amount} format={pkr} label={`${t('approved').count} approved`} />
            <StatCard icon={<Receipt size={20} />} value={t('rejected').amount} format={pkr} label={`${t('rejected').count} rejected`} tone="bad" />
          </div>
        }
        rowActions={(e) =>
          canApprove && e.status === 'pending' ? (
            <>
              <button className="btn plain icon" title="Approve" aria-label="Approve" onClick={() => review(e, 'approved')}><Check size={17} color="var(--ok)" /></button>
              <button className="btn plain icon" title="Reject" aria-label="Reject" onClick={() => review(e, 'rejected')}><X size={17} color="var(--bad)" /></button>
            </>
          ) : null
        }
        canEditRow={(e) => e.status === 'pending'}
        canDeleteRow={(e) => e.status !== 'approved' || role === 'super_admin'}
        fields={() => [
          { name: 'tripId', label: isDriver ? 'Trip' : 'Trip (optional)', type: 'select', options: trips, placeholder: isDriver ? 'Choose your trip' : 'No trip' },
          { name: 'type', label: 'Type', type: 'select', options: enumOptions(TYPES) },
          { name: 'amount', label: 'Amount (PKR)', type: 'number' },
          { name: 'expenseDate', label: 'Date', type: 'date' },
          { name: 'receiptNote', label: 'Receipt no. / note' },
          { name: 'description', label: 'Description', full: true },
        ]}
        schema={() => schema}
        toForm={(r) => ({
          tripId: r?.tripId ?? '', type: r?.type ?? 'toll', amount: r?.amount ?? '', expenseDate: toInputDate(r?.expenseDate) || toInputDate(new Date()),
          description: r?.description ?? '', receiptNote: r?.receiptNote ?? '',
        })}
      />
      <ConfirmDialog
        open={bulk}
        danger={false}
        title="Approve all pending?"
        confirmText={`Approve ${pendingOnPage.length}`}
        text={`This approves the ${pendingOnPage.length} pending expenses on this page (${pkr(pendingOnPage.reduce((s, e) => s + e.amount, 0))}).`}
        busy={busy}
        onConfirm={approveAll}
        onClose={() => setBulk(false)}
      />
    </>
  );
}
