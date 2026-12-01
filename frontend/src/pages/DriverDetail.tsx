import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertTriangle, BadgeCheck, Clock, Route } from 'lucide-react';
import { api } from '../lib/api';
import { date, daysLeftText, dateTime, num, pkr } from '../lib/format';
import { EmptyState, PageHeader, Skeleton, StatCard, StatusBadge } from '../components/ui';
import type { Accident, Driver, Trip } from '../store/types';

interface Perf { totalTrips: number; completed: number; onTime: number; late: number; delayed: number; cancelled: number; km: number; revenue: number; onTimeRate: number; accidents: number }
interface Detail extends Driver { performance: Perf; trips: Trip[]; accidents: Accident[]; activeTrip: Trip | null }

export default function DriverDetail() {
  const { id } = useParams();
  const [d, setD] = useState<Detail | null>(null);
  useEffect(() => {
    api.get(`/drivers/${id}/details`).then((r) => setD(r.data.data));
  }, [id]);
  if (!d) return <div className="card"><Skeleton rows={10} /></div>;
  const p = d.performance;

  return (
    <div>
      <PageHeader
        back={{ to: '/drivers', label: 'Drivers' }}
        title={<span className="row">{d.fullName} <StatusBadge status={d.status} /></span>}
        subtitle={`${d.phone} · Licence ${d.licenseNumber}`}
      />

      {d.licenseStatus !== 'valid' && (
        <div className={`callout ${d.licenseStatus === 'expired' ? 'bad' : 'warn'} page-enter`} style={{ marginBottom: '1.1rem' }}>
          <AlertTriangle size={18} />
          <span>
            <b>Licence {d.licenseStatus === 'expired' ? 'expired' : 'expiring soon'}</b> ({daysLeftText(d.licenseDaysLeft)}).
            {d.licenseStatus === 'expired' && ' This driver cannot be assigned to new trips until the licence is renewed.'}
          </span>
        </div>
      )}

      <div className="grid c4 stagger" style={{ marginBottom: '1.1rem' }}>
        <StatCard icon={<Route size={20} />} value={p.completed} label="Trips completed" sub={`${num(p.km)} km · ${pkr(p.revenue)}`} />
        <StatCard icon={<BadgeCheck size={20} />} value={p.onTimeRate} label="On-time rate" format={(v) => `${v.toFixed(0)}%`} tone="info" sub={`${p.onTime} on time · ${p.late} late`} />
        <StatCard icon={<Clock size={20} />} value={p.delayed + p.cancelled} label="Delayed / cancelled" tone="warn" sub={`${p.delayed} delayed · ${p.cancelled} cancelled`} />
        <StatCard icon={<AlertTriangle size={20} />} value={d.accidents.length} label="Accidents" tone={d.accidents.length ? 'bad' : undefined} />
      </div>

      <div className="grid c32">
        <div className="card page-enter">
          <div className="card-head"><h3>Trip history</h3></div>
          {d.trips.length ? (
            <div className="table-wrap"><table className="tbl">
              <thead><tr><th>Trip</th><th>Route</th><th>Vehicle</th><th>Status</th><th>Departure</th></tr></thead>
              <tbody>{d.trips.map((t) => (
                <tr key={t.id}><td><Link to={`/trips/${t.id}`}><strong>{t.tripNumber}</strong></Link></td><td>{t.origin} → {t.destination}</td><td>{t.vehicle?.registrationNumber ?? '—'}</td><td><StatusBadge status={t.status} /></td><td>{dateTime(t.scheduledAt)}</td></tr>
              ))}</tbody>
            </table></div>
          ) : <EmptyState title="No trips yet" />}
        </div>
        <div className="stack" style={{ gap: '1.1rem' }}>
          <div className="card page-enter">
            <h3>Profile</h3>
            <dl className="kv" style={{ marginTop: '1rem' }}>
              <dt>CNIC</dt><dd>{d.cnic ?? '—'}</dd>
              <dt>Licence expiry</dt><dd>{date(d.licenseExpiry)}</dd>
              <dt>Regular vehicle</dt><dd>{d.assignedVehicle?.registrationNumber ?? '—'}</dd>
              <dt>Joined</dt><dd>{date(d.joinedAt)}</dd>
              <dt>Login</dt><dd>{d.user?.email ?? 'No account'}</dd>
              <dt>Address</dt><dd>{d.address ?? '—'}</dd>
            </dl>
            {d.activeTrip && (
              <Link to={`/trips/${d.activeTrip.id}`} className="btn ghost" style={{ marginTop: '1rem', width: '100%' }}>
                Active trip {d.activeTrip.tripNumber}
              </Link>
            )}
          </div>
          <div className="card page-enter">
            <div className="card-head"><h3>Accident records</h3><Link to="/accidents" className="btn plain sm">All</Link></div>
            {d.accidents.length ? (
              d.accidents.map((a) => (
                <div key={a.id} className="alert-row">
                  <span className="ic bad"><AlertTriangle size={16} /></span>
                  <span>
                    <b style={{ display: 'block', fontSize: '.92rem' }}>{date(a.occurredAt)} · {a.vehicle?.registrationNumber}</b>
                    <span className="muted small">{a.description}</span>
                    <div className="row" style={{ marginTop: '.3rem' }}><StatusBadge status={a.severity} /><span className="small">{pkr(a.damageCost)}</span></div>
                  </span>
                </div>
              ))
            ) : (
              <EmptyState title="No accidents" text="Clean record." />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
