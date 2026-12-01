import { Fragment, ReactNode, useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  AlertTriangle, Ban, Check, CheckCircle2, Clock, MapPin, PackageCheck, Play, Plus, Printer, Receipt, Sparkles, Truck, UserRound, X,
} from 'lucide-react';
import { api } from '../lib/api';
import { can } from '../lib/permissions';
import { dateTime, label, num, pkr, toInputDate } from '../lib/format';
import { useAppSelector } from '../store';
import type { Expense, Trip, TripStatus } from '../store/types';
import { EmptyState, Modal, PageHeader, Skeleton, StatusBadge } from '../components/ui';
import { TripSteps } from '../components/TripSteps';
import { RouteMap } from '../components/RouteMap';
import { ChangeSummary } from './AuditLogs';

/* Same rules as backend/src/domain/tripRules.ts (the server checks them again). */
const NEXT: Record<TripStatus, TripStatus[]> = {
  pending: ['cancelled'],
  assigned: ['in_transit', 'cancelled'],
  in_transit: ['delivered', 'delayed', 'cancelled'],
  delayed: ['in_transit', 'delivered', 'cancelled'],
  delivered: [],
  cancelled: [],
};
const DRIVER_CAN: TripStatus[] = ['in_transit', 'delayed', 'delivered'];

interface Ranked { id: number; eligible: boolean; reasons: string[]; recentTrips: number; status: string }
interface VehicleOpt extends Ranked { label: string; vehicleType?: string; capacityKg: number }
interface DriverOpt extends Ranked { fullName: string; licenseDaysLeft: number }
interface Suggestions { best: { vehicleId: number; driverId: number } | null; vehicles: VehicleOpt[]; drivers: DriverOpt[] }

const ACTION_UI: Record<string, { text: string; icon: typeof Play; cls: string }> = {
  in_transit: { text: 'Start trip', icon: Play, cls: '' },
  delayed: { text: 'Report delay', icon: Clock, cls: 'amber' },
  delivered: { text: 'Mark delivered', icon: PackageCheck, cls: '' },
  cancelled: { text: 'Cancel trip', icon: Ban, cls: 'danger' },
};

/* -------- smart assignment panel -------- */
function AssignPanel({ trip, onDone }: { trip: Trip; onDone: (t: Trip) => void }) {
  const [s, setS] = useState<Suggestions | null>(null);
  const [vehicleId, setVehicleId] = useState<number | null>(trip.vehicleId);
  const [driverId, setDriverId] = useState<number | null>(trip.driverId);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.get(`/trips/${trip.id}/suggestions`).then((r) => {
      const data: Suggestions = r.data.data;
      setS(data);
      if (!trip.vehicleId && data.best) {
        setVehicleId(data.best.vehicleId);
        setDriverId(data.best.driverId);
      }
    });
  }, [trip.id, trip.vehicleId]);

  async function assign() {
    if (!vehicleId || !driverId) return;
    setBusy(true);
    try {
      const r = await api.post(`/trips/${trip.id}/assign`, { vehicleId, driverId });
      toast.success(`${trip.tripNumber} assigned`);
      onDone(r.data.data);
    } catch {
      /* toast shown by the interceptor */
    } finally {
      setBusy(false);
    }
  }

  if (!s) return <Skeleton rows={6} />;
  const pick = (list: Ranked[], selected: number | null, set: (id: number) => void, render: (x: Ranked) => ReactNode) => (
    <div className="stack" style={{ gap: '.45rem', maxHeight: 280, overflowY: 'auto', paddingRight: 4 }}>
      {list.map((x) => (
        <button
          key={x.id}
          type="button"
          disabled={!x.eligible}
          onClick={() => set(x.id)}
          className="card"
          style={{
            textAlign: 'left', padding: '.7rem .85rem', cursor: x.eligible ? 'pointer' : 'not-allowed', opacity: x.eligible ? 1 : 0.55,
            boxShadow: selected === x.id ? '0 0 0 2px var(--green), 0 12px 26px -16px var(--green)' : undefined, transition: 'box-shadow .2s, transform .25s',
          }}
        >
          {render(x)}
          {!x.eligible && <div className="small" style={{ color: 'var(--bad)', marginTop: '.25rem' }}>{x.reasons.join(' · ')}</div>}
        </button>
      ))}
    </div>
  );

  return (
    <div>
      {s.best && (
        <div className="callout ok" style={{ marginBottom: '1rem' }}>
          <Sparkles size={18} />
          <span>
            <b>Smart suggestion:</b> {s.vehicles.find((v) => v.id === s.best!.vehicleId)?.label} with {s.drivers.find((d) => d.id === s.best!.driverId)?.fullName}.
            Free, licensed, and fewest trips in the last 30 days.
          </span>
        </div>
      )}
      {!s.best && <div className="callout warn" style={{ marginBottom: '1rem' }}><AlertTriangle size={18} /> No eligible vehicle and driver pair right now.</div>}
      <div className="grid c2">
        <div>
          <b className="small">Vehicle</b>
          {pick(s.vehicles, vehicleId, setVehicleId, (x) => {
            const v = x as VehicleOpt;
            return (
              <div className="row-between">
                <span><b>{v.label}</b><br /><span className="muted small">{v.vehicleType} · {num(v.capacityKg)} kg · {v.recentTrips} trips/30d</span></span>
                <StatusBadge status={v.status} />
              </div>
            );
          })}
        </div>
        <div>
          <b className="small">Driver</b>
          {pick(s.drivers, driverId, setDriverId, (x) => {
            const d = x as DriverOpt;
            return (
              <div className="row-between">
                <span><b>{d.fullName}</b><br /><span className="muted small">Licence {d.licenseDaysLeft < 0 ? 'expired' : `${d.licenseDaysLeft} d left`} · {d.recentTrips} trips/30d</span></span>
                <StatusBadge status={d.status} />
              </div>
            );
          })}
        </div>
      </div>
      <button className="btn" style={{ marginTop: '1rem', width: '100%', minHeight: 46 }} onClick={assign} disabled={!vehicleId || !driverId || busy}>
        {busy && <span className="spin" />} <Truck size={18} /> {trip.status === 'assigned' ? 'Reassign' : 'Assign vehicle & driver'}
      </button>
    </div>
  );
}

/* -------- page -------- */
export default function TripDetail() {
  const { id } = useParams();
  const user = useAppSelector((s) => s.auth.user);
  const role = user?.role;
  const [trip, setTrip] = useState<Trip | null>(null);
  const [action, setAction] = useState<TripStatus | null>(null);
  const [form, setForm] = useState({ reason: '', currentLocation: '', receivedBy: '', proofNotes: '' });
  const [busy, setBusy] = useState(false);
  const [locOpen, setLocOpen] = useState(false);
  const [expOpen, setExpOpen] = useState(false);
  const [exp, setExp] = useState({ type: 'toll', amount: '', expenseDate: toInputDate(new Date()), description: '', receiptNote: '' });

  const load = useCallback(() => {
    api.get(`/trips/${id}`).then((r) => setTrip(r.data.data));
  }, [id]);
  useEffect(load, [load]);

  if (!trip) return <div className="card"><Skeleton rows={12} /></div>;

  const isDriver = role === 'driver';
  const canAssign = can(role, 'trips', 'assign') && (trip.status === 'pending' || trip.status === 'assigned');
  const nextActions = can(role, 'trips', 'status') ? NEXT[trip.status].filter((s) => (isDriver ? DRIVER_CAN.includes(s) : true)) : [];
  const onRoad = trip.status === 'in_transit' || trip.status === 'delayed';
  const canAddExpense = can(role, 'expenses', 'create') && trip.status !== 'cancelled' && trip.status !== 'pending';
  const canApprove = can(role, 'expenses', 'approve');

  async function changeStatus() {
    if (!action) return;
    if ((action === 'delayed' || action === 'cancelled') && !form.reason.trim()) {
      toast.error('Please give a reason');
      return;
    }
    setBusy(true);
    try {
      const body: Record<string, unknown> = { status: action };
      if (form.reason) body.reason = form.reason;
      if (form.currentLocation) body.currentLocation = form.currentLocation;
      if (form.receivedBy) body.receivedBy = form.receivedBy;
      if (form.proofNotes) body.proofNotes = form.proofNotes;
      const r = await api.patch(`/trips/${trip!.id}/status`, body);
      setTrip(r.data.data);
      toast.success(`${trip!.tripNumber}: ${label(action)}`);
      setAction(null);
      setForm({ reason: '', currentLocation: '', receivedBy: '', proofNotes: '' });
    } catch {
      /* toast by interceptor */
    } finally {
      setBusy(false);
    }
  }

  async function updateLocation() {
    if (!form.currentLocation.trim()) return;
    setBusy(true);
    try {
      const r = await api.patch(`/trips/${trip!.id}/location`, { currentLocation: form.currentLocation });
      setTrip(r.data.data);
      toast.success('Location updated');
      setLocOpen(false);
      setForm((f) => ({ ...f, currentLocation: '' }));
    } catch {
      /* interceptor */
    } finally {
      setBusy(false);
    }
  }

  async function addExpense() {
    if (!Number(exp.amount)) {
      toast.error('Enter an amount');
      return;
    }
    setBusy(true);
    try {
      await api.post('/expenses', { ...exp, amount: Number(exp.amount), tripId: trip!.id, description: exp.description || null, receiptNote: exp.receiptNote || null });
      toast.success('Expense submitted for approval');
      setExpOpen(false);
      setExp({ ...exp, amount: '', description: '', receiptNote: '' });
      load();
    } catch {
      /* interceptor */
    } finally {
      setBusy(false);
    }
  }

  async function review(e: Expense, status: 'approved' | 'rejected') {
    const rejectionReason = status === 'rejected' ? window.prompt('Reason for rejecting?') ?? '' : undefined;
    if (status === 'rejected' && !rejectionReason) return;
    try {
      await api.patch(`/expenses/${e.id}/review`, { status, rejectionReason });
      toast.success(`Expense ${status}`);
      load();
    } catch {
      /* interceptor */
    }
  }

  const c = trip.costs;

  return (
    <div>
      <PageHeader
        back={{ to: '/trips', label: isDriver ? 'My trips' : 'Trips' }}
        title={<span className="row">{trip.tripNumber} <StatusBadge status={trip.status} /></span>}
        subtitle={`${trip.origin} → ${trip.destination} · ${num(trip.distanceKm)} km · departs ${dateTime(trip.scheduledAt)}`}
        actions={<button className="btn ghost" onClick={() => window.print()}><Printer size={17} /> Trip report</button>}
      />

      {/* progress + actions */}
      <div className="card page-enter" style={{ marginBottom: '1.1rem' }}>
        <div className="row-between">
          <TripSteps status={trip.status} />
          <div className="row no-print">
            {onRoad && can(role, 'trips', 'status') && (
              <button className="btn ghost" onClick={() => setLocOpen(true)}><MapPin size={17} /> Update location</button>
            )}
            {nextActions.map((s) => {
              const ui = ACTION_UI[s];
              const text = s === 'in_transit' && trip.status === 'delayed' ? 'Resume trip' : ui.text;
              return (
                <button key={s} className={`btn ${ui.cls}`} onClick={() => setAction(s)}>
                  <ui.icon size={17} /> {text}
                </button>
              );
            })}
          </div>
        </div>
        {trip.status === 'delayed' && trip.delayReason && <div className="callout warn" style={{ marginTop: '1rem' }}><Clock size={18} /> Delayed: {trip.delayReason}</div>}
        {trip.status === 'cancelled' && <div className="callout bad" style={{ marginTop: '1rem' }}><Ban size={18} /> Cancelled: {trip.cancelReason ?? 'no reason given'}</div>}
        {trip.status === 'delivered' && (
          <div className="callout ok" style={{ marginTop: '1rem' }}>
            <CheckCircle2 size={18} /> Delivered {dateTime(trip.deliveredAt)}
            {trip.durationHours != null && ` · ${trip.durationHours} h on the road`}
            {trip.onTime != null && (trip.onTime ? ' · on time' : ' · late')}
          </div>
        )}
      </div>

      <div className="grid c32">
        <div className="stack" style={{ gap: '1.1rem' }}>
          {canAssign && (
            <div className="card page-enter no-print">
              <div className="card-head"><div><h3>Smart assignment</h3><p>Ranked by the dispatch rules. Blocked options show why.</p></div></div>
              <AssignPanel trip={trip} onDone={setTrip} />
            </div>
          )}

          <div className="card page-enter">
            <div className="card-head">
              <div><h3>Route</h3><p>{trip.currentLocation ? `Last reported location: ${trip.currentLocation}` : 'Location is updated by the driver (no live GPS).'}</p></div>
            </div>
            <RouteMap trip={trip} />
          </div>

          <div className="card page-enter">
            <div className="card-head"><h3>Deliveries</h3>{!isDriver && <Link to="/deliveries" className="btn plain sm">All deliveries</Link>}</div>
            {trip.deliveries?.length ? (
              trip.deliveries.map((d) => (
                <div key={d.id} className="alert-row">
                  <span className="ic" style={{ background: 'var(--g1)', color: 'var(--green)' }}><PackageCheck size={17} /></span>
                  <span style={{ flex: 1 }}>
                    <span className="row-between">
                      <b>{d.customerName}</b>
                      <StatusBadge status={d.status} />
                    </span>
                    <span className="muted small" style={{ display: 'block' }}>{d.address} · {d.customerPhone ?? 'no phone'} · {num(d.weightKg)} kg</span>
                    {d.receivedBy && <span className="small">Received by {d.receivedBy} at {dateTime(d.deliveredAt)}</span>}
                  </span>
                </div>
              ))
            ) : (
              <EmptyState title="No deliveries on this trip" />
            )}
          </div>

          <div className="card page-enter">
            <div className="card-head">
              <div><h3>Expenses</h3><p>Only approved expenses count toward cost.</p></div>
              {canAddExpense && <button className="btn sm no-print" onClick={() => setExpOpen(true)}><Plus size={16} /> Add expense</button>}
            </div>
            {trip.expenses?.length ? (
              <div className="table-wrap">
                <table className="tbl">
                  <thead><tr><th>Type</th><th>Amount</th><th>Date</th><th>By</th><th>Status</th>{canApprove && <th className="no-print" />}</tr></thead>
                  <tbody>
                    {trip.expenses.map((e) => (
                      <tr key={e.id}>
                        <td><b>{label(e.type)}</b><br /><span className="muted small">{e.description}</span></td>
                        <td>{pkr(e.amount)}</td>
                        <td>{toInputDate(e.expenseDate)}</td>
                        <td>{e.submittedBy?.name}</td>
                        <td><StatusBadge status={e.status} /></td>
                        {canApprove && (
                          <td className="no-print">
                            {e.status === 'pending' && (
                              <div className="actions">
                                <button className="btn plain icon" title="Approve" onClick={() => review(e, 'approved')}><Check size={17} color="var(--ok)" /></button>
                                <button className="btn plain icon" title="Reject" onClick={() => review(e, 'rejected')}><X size={17} color="var(--bad)" /></button>
                              </div>
                            )}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState title="No expenses yet" icon={<Receipt size={26} />} />
            )}
          </div>
        </div>

        <div className="stack" style={{ gap: '1.1rem' }}>
          {c && (
            <div className="card page-enter" style={{ background: 'linear-gradient(170deg, var(--card) 40%, var(--g1))' }}>
              <h3>Trip cost calculator</h3>
              <dl className="kv" style={{ marginTop: '1rem' }}>
                <dt>Freight charge</dt><dd>{pkr(c.revenue)}</dd>
                {Object.entries(c.byType).map(([k, v]) => (
                  <Fragment key={k}><dt>{label(k)}</dt><dd>{Number(v) ? `− ${pkr(Number(v))}` : '—'}</dd></Fragment>
                ))}
                <dt><b>Total cost</b></dt><dd>{pkr(c.totalCost)}</dd>
              </dl>
              <hr className="divider" />
              <div className="row-between">
                <span className="muted">Profit</span>
                <b style={{ fontSize: '1.6rem', letterSpacing: '-.04em', color: c.profit >= 0 ? 'var(--ok)' : 'var(--bad)' }}>{pkr(c.profit)}</b>
              </div>
              <div className="muted small" style={{ textAlign: 'right' }}>{c.margin}% margin{c.pendingAmount ? ` · ${pkr(c.pendingAmount)} pending approval` : ''}</div>
            </div>
          )}

          <div className="card page-enter">
            <h3>Trip details</h3>
            <dl className="kv" style={{ marginTop: '1rem' }}>
              <dt><Truck size={14} /> Vehicle</dt><dd>{trip.vehicle ? <Link to={isDriver ? '#' : `/vehicles/${trip.vehicleId}`}>{trip.vehicle.registrationNumber}</Link> : 'Not assigned'}</dd>
              <dt><UserRound size={14} /> Driver</dt><dd>{trip.driver ? (isDriver ? trip.driver.fullName : <Link to={`/drivers/${trip.driverId}`}>{trip.driver.fullName}</Link>) : 'Not assigned'}</dd>
              <dt>Cargo</dt><dd>{trip.cargoDescription ?? '—'}</dd>
              <dt>Weight</dt><dd>{num(trip.cargoWeightKg)} kg</dd>
              <dt>Type needed</dt><dd>{trip.requiredVehicleType?.name ?? 'Any'}</dd>
              <dt>Departure</dt><dd>{dateTime(trip.scheduledAt)}</dd>
              <dt>Expected</dt><dd>{dateTime(trip.expectedDeliveryAt)}</dd>
              <dt>Started</dt><dd>{dateTime(trip.startedAt)}</dd>
              <dt>Delivered</dt><dd>{dateTime(trip.deliveredAt)}</dd>
            </dl>
            {trip.notes && <p className="muted small" style={{ marginTop: '1rem' }}>{trip.notes}</p>}
          </div>

          <div className="card page-enter">
            <h3 style={{ marginBottom: '1rem' }}>Timeline</h3>
            {trip.timeline?.length ? (
              <div className="timeline">
                {trip.timeline.map((t, i) => (
                  <div key={t.id} className="tl-item" style={{ animationDelay: `${i * 60}ms` }}>
                    <b>{t.action === 'status_change' ? `Status: ${label(String(t.newValues?.status ?? ''))}` : label(t.action)}</b>
                    <span>{dateTime(t.createdAt)} · {t.user?.name ?? 'System'}</span>
                    {t.action !== 'create' && <div style={{ marginTop: '.2rem' }}><ChangeSummary entry={t} /></div>}
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState title="No history yet" />
            )}
          </div>
        </div>
      </div>

      {/* status change dialog */}
      <Modal
        open={!!action}
        size="sm"
        title={action ? ACTION_UI[action].text : ''}
        onClose={() => setAction(null)}
        footer={
          <>
            <button className="btn ghost" onClick={() => setAction(null)}>Back</button>
            <button className={`btn ${action ? ACTION_UI[action].cls : ''}`} onClick={changeStatus} disabled={busy}>
              {busy && <span className="spin" />} Confirm
            </button>
          </>
        }
      >
        <div className="stack">
          {action === 'in_transit' && (
            <label className="field"><span>Current location (optional)</span><input className="input" value={form.currentLocation} onChange={(e) => setForm({ ...form, currentLocation: e.target.value })} placeholder={trip.origin} /></label>
          )}
          {(action === 'delayed' || action === 'cancelled') && (
            <label className="field"><span>Reason</span><textarea className="input" value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} placeholder={action === 'delayed' ? 'Road blocked near…' : 'Customer postponed…'} /></label>
          )}
          {action === 'delivered' && (
            <>
              <label className="field"><span>Received by</span><input className="input" value={form.receivedBy} onChange={(e) => setForm({ ...form, receivedBy: e.target.value })} placeholder="Name of the person who signed" /></label>
              <label className="field"><span>Proof / notes</span><textarea className="input" value={form.proofNotes} onChange={(e) => setForm({ ...form, proofNotes: e.target.value })} placeholder="Signed challan no. 4471" /></label>
            </>
          )}
          <p className="muted small">
            {action === 'in_transit' && 'The vehicle and driver will be marked "on trip".'}
            {action === 'delivered' && 'The vehicle and driver become available again and the odometer is updated.'}
            {action === 'cancelled' && 'If the trip was on the road, the vehicle and driver are freed.'}
          </p>
        </div>
      </Modal>

      <Modal
        open={locOpen}
        size="sm"
        title="Update location"
        onClose={() => setLocOpen(false)}
        footer={<><button className="btn ghost" onClick={() => setLocOpen(false)}>Cancel</button><button className="btn" onClick={updateLocation} disabled={busy}>{busy && <span className="spin" />} Save</button></>}
      >
        <label className="field"><span>Where is the truck now?</span><input className="input" value={form.currentLocation} onChange={(e) => setForm({ ...form, currentLocation: e.target.value })} placeholder="Sheikhupura bypass" /></label>
      </Modal>

      <Modal
        open={expOpen}
        title={`Add expense to ${trip.tripNumber}`}
        onClose={() => setExpOpen(false)}
        footer={<><button className="btn ghost" onClick={() => setExpOpen(false)}>Cancel</button><button className="btn" onClick={addExpense} disabled={busy}>{busy && <span className="spin" />} Submit</button></>}
      >
        <div className="form-grid">
          <label className="field"><span>Type</span>
            <select className="input" value={exp.type} onChange={(e) => setExp({ ...exp, type: e.target.value })}>
              {['fuel', 'toll', 'driver_allowance', 'repair', 'other'].map((t) => <option key={t} value={t}>{label(t)}</option>)}
            </select>
          </label>
          <label className="field"><span>Amount (PKR)</span><input className="input" type="number" min="1" value={exp.amount} onChange={(e) => setExp({ ...exp, amount: e.target.value })} /></label>
          <label className="field"><span>Date</span><input className="input" type="date" value={exp.expenseDate} onChange={(e) => setExp({ ...exp, expenseDate: e.target.value })} /></label>
          <label className="field"><span>Receipt no.</span><input className="input" value={exp.receiptNote} onChange={(e) => setExp({ ...exp, receiptNote: e.target.value })} /></label>
          <label className="field full"><span>Description</span><input className="input" value={exp.description} onChange={(e) => setExp({ ...exp, description: e.target.value })} placeholder="M-3 toll plaza" /></label>
        </div>
      </Modal>
    </div>
  );
}
