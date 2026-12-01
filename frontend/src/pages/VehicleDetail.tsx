import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Fuel, Gauge, Route, Wallet, Wrench } from 'lucide-react';
import { api } from '../lib/api';
import { date, daysLeftText, dateTime, num, pkr } from '../lib/format';
import { EmptyState, PageHeader, Skeleton, StatCard, StatusBadge } from '../components/ui';
import type { FuelLog, Maintenance, ServiceInfo, Trip, Vehicle } from '../store/types';

interface Detail extends Vehicle {
  service: ServiceInfo;
  insuranceDaysLeft: number | null;
  registrationDaysLeft: number | null;
  stats: { trips: number; delivered: number; km: number; revenue: number; fuelCost: number; maintenanceCost: number; kmPerLitre: number | null };
  recentTrips: Trip[];
  maintenance: Maintenance[];
  fuelLogs: FuelLog[];
}

export default function VehicleDetail() {
  const { id } = useParams();
  const [v, setV] = useState<Detail | null>(null);
  const [tab, setTab] = useState<'trips' | 'maintenance' | 'fuel'>('trips');

  useEffect(() => {
    api.get(`/vehicles/${id}/details`).then((r) => setV(r.data.data));
  }, [id]);

  if (!v) return <div className="card"><Skeleton rows={10} /></div>;
  const s = v.service;
  const servicePct = Math.min(100, Math.max(0, 100 - (s.kmLeft / v.serviceIntervalKm) * 100));

  return (
    <div>
      <PageHeader
        back={{ to: '/vehicles', label: 'Vehicles' }}
        title={<span className="row">{v.registrationNumber} <StatusBadge status={v.status} /></span>}
        subtitle={`${v.brand} ${v.model}${v.year ? ` (${v.year})` : ''} · ${v.vehicleType?.name}`}
      />

      <div className="grid c4 stagger" style={{ marginBottom: '1.1rem' }}>
        <StatCard icon={<Route size={20} />} value={v.stats.delivered} label="Trips delivered" sub={`${num(v.stats.km)} km driven`} />
        <StatCard icon={<Wallet size={20} />} value={v.stats.revenue} label="Revenue earned" format={pkr} />
        <StatCard icon={<Fuel size={20} />} value={v.stats.kmPerLitre ?? 0} label="Fuel efficiency" format={(x) => (v.stats.kmPerLitre ? `${x.toFixed(1)} km/l` : '—')} tone="info" sub={`${pkr(v.stats.fuelCost)} fuel`} />
        <StatCard icon={<Wrench size={20} />} value={v.stats.maintenanceCost} label="Maintenance cost" format={pkr} tone="warn" />
      </div>

      <div className="grid c3" style={{ marginBottom: '1.1rem' }}>
        <div className="card page-enter">
          <h3>Service schedule</h3>
          <p className="muted small" style={{ margin: '.3rem 0 1rem' }}>Every {num(v.serviceIntervalKm)} km or {v.serviceIntervalDays} days, whichever comes first.</p>
          <div className={`bar2 ${s.isDue ? 'bad' : s.isDueSoon ? 'warn' : ''}`}><i style={{ width: `${servicePct}%` }} /></div>
          <dl className="kv" style={{ marginTop: '1rem' }}>
            <dt>Odometer</dt><dd>{num(v.odometerKm)} km</dd>
            <dt>Next service at</dt><dd>{num(s.nextServiceKm)} km</dd>
            <dt>Km left</dt><dd style={{ color: s.kmLeft <= 0 ? 'var(--bad)' : undefined }}>{num(s.kmLeft)} km</dd>
            <dt>Or by date</dt><dd>{date(s.nextServiceDate)}</dd>
          </dl>
        </div>
        <div className="card page-enter">
          <h3>Documents</h3>
          <dl className="kv" style={{ marginTop: '1rem' }}>
            <dt>Insurance</dt><dd>{date(v.insuranceExpiry)}</dd>
            <dt /><dd className="small" style={{ color: (v.insuranceDaysLeft ?? 99) <= 30 ? 'var(--warn)' : 'var(--muted)' }}>{daysLeftText(v.insuranceDaysLeft)}</dd>
            <dt>Registration</dt><dd>{date(v.registrationExpiry)}</dd>
            <dt /><dd className="small" style={{ color: (v.registrationDaysLeft ?? 99) < 0 ? 'var(--bad)' : 'var(--muted)' }}>{daysLeftText(v.registrationDaysLeft)}</dd>
            <dt>Purchased</dt><dd>{date(v.purchaseDate)}</dd>
          </dl>
        </div>
        <div className="card page-enter">
          <h3>Capacity</h3>
          <dl className="kv" style={{ marginTop: '1rem' }}>
            <dt>Type</dt><dd>{v.vehicleType?.name}</dd>
            <dt>Max load</dt><dd>{num(v.vehicleType?.capacityKg)} kg</dd>
            <dt>All trips</dt><dd>{v.stats.trips}</dd>
          </dl>
          {v.notes && <p className="muted small" style={{ marginTop: '1rem' }}>{v.notes}</p>}
        </div>
      </div>

      <div className="card page-enter">
        <div className="card-head">
          <div className="tabs" role="tablist">
            <button className={`tab ${tab === 'trips' ? 'active' : ''}`} onClick={() => setTab('trips')}>Trip history</button>
            <button className={`tab ${tab === 'maintenance' ? 'active' : ''}`} onClick={() => setTab('maintenance')}>Maintenance history</button>
            <button className={`tab ${tab === 'fuel' ? 'active' : ''}`} onClick={() => setTab('fuel')}>Fuel logs</button>
          </div>
          <Gauge size={18} className="muted" />
        </div>
        {tab === 'trips' &&
          (v.recentTrips.length ? (
            <div className="table-wrap"><table className="tbl">
              <thead><tr><th>Trip</th><th>Route</th><th>Driver</th><th>Status</th><th>Departure</th></tr></thead>
              <tbody>{v.recentTrips.map((t) => (
                <tr key={t.id}><td><Link to={`/trips/${t.id}`}><strong>{t.tripNumber}</strong></Link></td><td>{t.origin} → {t.destination}</td><td>{t.driver?.fullName ?? '—'}</td><td><StatusBadge status={t.status} /></td><td>{dateTime(t.scheduledAt)}</td></tr>
              ))}</tbody>
            </table></div>
          ) : <EmptyState title="No trips yet" />)}
        {tab === 'maintenance' &&
          (v.maintenance.length ? (
            <div className="table-wrap"><table className="tbl">
              <thead><tr><th>Job</th><th>Type</th><th>Status</th><th>Workshop</th><th>Date</th><th>Cost</th></tr></thead>
              <tbody>{v.maintenance.map((m) => (
                <tr key={m.id}><td><strong>{m.title}</strong></td><td>{m.type.replace('_', ' ')}</td><td><StatusBadge status={m.status} /></td><td>{m.supplier?.name ?? '—'}</td><td>{date(m.completedDate ?? m.scheduledDate ?? m.createdAt)}</td><td>{pkr(m.cost)}</td></tr>
              ))}</tbody>
            </table></div>
          ) : <EmptyState title="No maintenance records" />)}
        {tab === 'fuel' &&
          (v.fuelLogs.length ? (
            <div className="table-wrap"><table className="tbl">
              <thead><tr><th>Date</th><th>Litres</th><th>Price / l</th><th>Total</th><th>Odometer</th></tr></thead>
              <tbody>{v.fuelLogs.map((fl) => (
                <tr key={fl.id}><td>{date(fl.filledAt)}</td><td>{num(fl.litres, 1)}</td><td>{pkr(fl.pricePerLitre)}</td><td>{pkr(fl.totalCost)}</td><td>{num(fl.odometerKm)} km</td></tr>
              ))}</tbody>
            </table></div>
          ) : <EmptyState title="No fuel logs" />)}
      </div>
    </div>
  );
}
