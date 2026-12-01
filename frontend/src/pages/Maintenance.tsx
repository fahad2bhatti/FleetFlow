import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { createColumnHelper } from '@tanstack/react-table';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { CalendarCheck, CheckCircle2, Play, Wrench, XCircle } from 'lucide-react';
import { ResourcePage } from '../components/ResourcePage';
import { EmptyState, Modal, StatusBadge } from '../components/ui';
import { maintenanceRes } from '../store/resources';
import type { Maintenance as MRow, ServiceInfo, Supplier, Vehicle } from '../store/types';
import { enumOptions, f, useOptions } from '../lib/forms';
import { date, label, num, pkr, toInputDate } from '../lib/format';
import { api } from '../lib/api';
import { can } from '../lib/permissions';
import { useAppSelector } from '../store';

const TYPES = ['service', 'oil_change', 'tire_replacement', 'repair', 'inspection'] as const;
const PRIORITY = ['low', 'medium', 'high'] as const;
const STATUS = ['requested', 'scheduled', 'in_progress', 'completed', 'cancelled'];

/* Same flow as the backend */
const NEXT: Record<string, string[]> = {
  requested: ['scheduled', 'in_progress', 'cancelled'],
  scheduled: ['in_progress', 'cancelled'],
  in_progress: ['completed'],
  completed: [],
  cancelled: [],
};
const ICON: Record<string, typeof Play> = { scheduled: CalendarCheck, in_progress: Play, completed: CheckCircle2, cancelled: XCircle };

const col = createColumnHelper<MRow>();
const columns = [
  col.display({ id: 'vehicle', header: 'Vehicle', cell: ({ row }) => <Link to={`/vehicles/${row.original.vehicleId}`}><strong>{row.original.vehicle?.registrationNumber}</strong></Link> }),
  col.accessor('title', { header: 'Job', cell: ({ row }) => <span>{row.original.title}<br /><span className="muted small">{label(row.original.type)}</span></span> }),
  col.accessor('priority', { header: 'Priority', enableSorting: true, cell: (c) => <StatusBadge status={c.getValue()} /> }),
  col.accessor('status', { header: 'Status', enableSorting: true, cell: (c) => <StatusBadge status={c.getValue()} /> }),
  col.accessor('scheduledDate', { header: 'Scheduled', enableSorting: true, cell: (c) => date(c.getValue()) }),
  col.accessor('completedDate', { header: 'Completed', cell: (c) => date(c.getValue()) }),
  col.display({ id: 'workshop', header: 'Workshop', cell: ({ row }) => row.original.supplier?.name ?? '—' }),
  col.display({ id: 'people', header: 'Raised / handled', cell: ({ row }) => <span className="small">{row.original.requestedBy?.name ?? '—'}<br /><span className="muted">{row.original.assignedTo?.name ?? 'unassigned'}</span></span> }),
  col.accessor('cost', { header: 'Cost', enableSorting: true, cell: (c) => pkr(c.getValue()) }),
];

const fullSchema = z.object({
  vehicleId: f.id(), type: f.select(TYPES), title: f.text(3, 150), description: f.optText(2000), priority: f.select(PRIORITY),
  supplierId: f.optId(), scheduledDate: f.optDate(), cost: f.num(0), odometerKm: f.optNum(0), notes: f.optText(2000),
});
const driverSchema = z.object({ vehicleId: f.id(), title: f.text(3, 150), description: f.optText(2000), priority: f.select(PRIORITY), type: z.string().default('repair') });

interface Due { id: number; registrationNumber: string; vehicleType: string; status: string; odometerKm: number; service: ServiceInfo }

export default function Maintenance() {
  const role = useAppSelector((s) => s.auth.user?.role);
  const isDriver = role === 'driver';
  const canStatus = can(role, 'maintenance', 'status');
  const vehicles = useOptions<Vehicle>('/vehicles', (v) => ({ value: v.id, label: v.registrationNumber }), {}, !isDriver);
  const suppliers = useOptions<Supplier>('/suppliers', (s) => ({ value: s.id, label: s.name }), {}, !isDriver);
  const [due, setDue] = useState<Due[]>([]);
  const [reload, setReload] = useState(0);
  const [change, setChange] = useState<{ row: MRow; to: string } | null>(null);
  const [form, setForm] = useState({ scheduledDate: '', cost: '', odometerKm: '', notes: '' });
  const [busy, setBusy] = useState(false);
  // Drivers pick from the vehicle of their trips (they can't list all vehicles)
  const driverVehicles = useOptions<{ id: number; vehicle?: Vehicle | null }>('/trips', (t) => ({ value: t.vehicle?.id ?? 0, label: t.vehicle?.registrationNumber ?? '' }), { limit: 50 }, isDriver);
  const vehicleOptions = isDriver ? driverVehicles.filter((o, i, all) => o.value && all.findIndex((x) => x.value === o.value) === i) : vehicles;

  useEffect(() => {
    if (!isDriver) api.get('/maintenance/due').then((r) => setDue(r.data.data));
  }, [reload, isDriver]);

  async function submitChange() {
    if (!change) return;
    setBusy(true);
    try {
      const body: Record<string, unknown> = { status: change.to };
      if (form.scheduledDate) body.scheduledDate = form.scheduledDate;
      if (form.cost) body.cost = Number(form.cost);
      if (form.odometerKm) body.odometerKm = Number(form.odometerKm);
      if (form.notes) body.notes = form.notes;
      await api.patch(`/maintenance/${change.row.id}/status`, body);
      toast.success(`${change.row.vehicle?.registrationNumber}: ${label(change.to)}`);
      setChange(null);
      setReload((n) => n + 1);
    } catch {
      /* interceptor */
    } finally {
      setBusy(false);
    }
  }

  function open(row: MRow, to: string) {
    setForm({ scheduledDate: toInputDate(row.scheduledDate) || toInputDate(new Date()), cost: row.cost ? String(row.cost) : '', odometerKm: row.odometerKm ? String(row.odometerKm) : '', notes: row.notes ?? '' });
    setChange({ row, to });
  }

  return (
    <>
      <ResourcePage<MRow>
        resource={maintenanceRes}
        module="maintenance"
        title={isDriver ? 'Repair requests' : 'Maintenance'}
        subtitle={isDriver ? 'Report a problem with your truck. The workshop will pick it up.' : 'Service schedules, repair requests and records. A vehicle in progress is blocked from dispatch.'}
        noun={isDriver ? 'repair request' : 'maintenance job'}
        createLabel={isDriver ? 'Report a problem' : 'New job'}
        columns={columns}
        reloadKey={reload}
        initialHidden={['completedDate', 'workshop']}
        filters={[
          { key: 'status', label: 'Status', options: STATUS.map((s) => ({ value: s, label: label(s) })) },
          { key: 'type', label: 'Type', options: enumOptions(TYPES).map((o) => ({ value: String(o.value), label: o.label })) },
          { key: 'priority', label: 'Priority', options: enumOptions(PRIORITY).map((o) => ({ value: String(o.value), label: o.label })) },
        ]}
        canEditRow={(m) => m.status !== 'completed' && m.status !== 'cancelled'}
        rowActions={(m) =>
          canStatus
            ? NEXT[m.status].map((to) => {
                const I = ICON[to];
                return (
                  <button key={to} className="btn plain icon" title={label(to)} aria-label={label(to)} onClick={() => open(m, to)}>
                    <I size={17} color={to === 'cancelled' ? 'var(--bad)' : to === 'completed' ? 'var(--ok)' : 'var(--info)'} />
                  </button>
                );
              })
            : null
        }
        above={
          !isDriver && due.length > 0 ? (
            <div className="card page-enter" style={{ marginBottom: '1.1rem' }}>
              <div className="card-head"><div><h3>Next service reminders</h3><p>Due within 15 days or 1,000 km</p></div><Wrench size={18} className="muted" /></div>
              <div className="grid c4">
                {due.map((d) => (
                  <Link key={d.id} to={`/vehicles/${d.id}`} className="card" style={{ textDecoration: 'none', padding: '1rem', boxShadow: 'var(--shadow-sm)' }}>
                    <div className="row-between"><b>{d.registrationNumber}</b><StatusBadge status={d.service.isDue ? 'expired' : 'pending'} text={d.service.isDue ? 'Overdue' : 'Due soon'} /></div>
                    <div className="muted small" style={{ marginTop: '.4rem' }}>{d.vehicleType}</div>
                    <div className="small" style={{ marginTop: '.4rem' }}>{num(d.service.kmLeft)} km left{d.service.nextServiceDate ? ` · by ${date(d.service.nextServiceDate)}` : ''}</div>
                  </Link>
                ))}
              </div>
            </div>
          ) : null
        }
        fields={() =>
          isDriver
            ? [
                { name: 'vehicleId', label: 'Vehicle', type: 'select', options: vehicleOptions },
                { name: 'priority', label: 'How urgent?', type: 'select', options: enumOptions(PRIORITY) },
                { name: 'title', label: 'What is wrong?', full: true, placeholder: 'Brake noise on front wheels' },
                { name: 'description', label: 'Details', type: 'textarea' },
              ]
            : [
                { name: 'vehicleId', label: 'Vehicle', type: 'select', options: vehicleOptions },
                { name: 'type', label: 'Type', type: 'select', options: enumOptions(TYPES) },
                { name: 'title', label: 'Title', full: true },
                { name: 'priority', label: 'Priority', type: 'select', options: enumOptions(PRIORITY) },
                { name: 'scheduledDate', label: 'Scheduled date', type: 'date', hint: 'With a date the job starts as "scheduled"' },
                { name: 'supplierId', label: 'Workshop / supplier', type: 'select', options: suppliers, placeholder: 'In-house' },
                { name: 'cost', label: 'Estimated cost (PKR)', type: 'number' },
                { name: 'odometerKm', label: 'Odometer (km)', type: 'number' },
                { name: 'description', label: 'Description', type: 'textarea' },
              ]
        }
        schema={() => (isDriver ? driverSchema : fullSchema)}
        toForm={(r) => ({
          vehicleId: r?.vehicleId ?? '', type: r?.type ?? 'service', title: r?.title ?? '', description: r?.description ?? '', priority: r?.priority ?? 'medium',
          supplierId: r?.supplierId ?? '', scheduledDate: toInputDate(r?.scheduledDate), cost: r?.cost ?? 0, odometerKm: r?.odometerKm ?? '', notes: r?.notes ?? '',
        })}
      />

      <Modal
        open={!!change}
        size="sm"
        title={change ? `${change.row.vehicle?.registrationNumber}: ${label(change.to)}` : ''}
        onClose={() => setChange(null)}
        footer={<><button className="btn ghost" onClick={() => setChange(null)}>Back</button><button className={`btn ${change?.to === 'cancelled' ? 'danger' : ''}`} onClick={submitChange} disabled={busy}>{busy && <span className="spin" />} Confirm</button></>}
      >
        {change ? (
          <div className="stack">
            {change.to === 'scheduled' && <label className="field"><span>Scheduled date</span><input className="input" type="date" value={form.scheduledDate} onChange={(e) => setForm({ ...form, scheduledDate: e.target.value })} /></label>}
            {change.to === 'completed' && (
              <>
                <label className="field"><span>Final cost (PKR)</span><input className="input" type="number" value={form.cost} onChange={(e) => setForm({ ...form, cost: e.target.value })} /></label>
                <label className="field"><span>Odometer (km)</span><input className="input" type="number" value={form.odometerKm} onChange={(e) => setForm({ ...form, odometerKm: e.target.value })} /></label>
              </>
            )}
            <label className="field"><span>Notes</span><textarea className="input" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></label>
            <p className="muted small">
              {change.to === 'in_progress' && 'The vehicle will be set to "maintenance" and blocked from new trips.'}
              {change.to === 'completed' && 'The vehicle goes back to "available". Services and oil changes reset the service counter.'}
            </p>
          </div>
        ) : (
          <EmptyState title="" />
        )}
      </Modal>
    </>
  );
}
