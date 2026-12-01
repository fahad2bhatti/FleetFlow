import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowRight, CalendarClock, ClipboardList, Gauge, Receipt, Truck, Users, Wrench } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../store';
import { fetchDashboard } from '../store/appSlices';
import { daysLeftText, dateTime, label, pkr } from '../lib/format';
import { ROLE_LABEL } from '../lib/permissions';
import { EmptyState, PageHeader, Skeleton, StatCard, StatusBadge } from '../components/ui';
import { C, MoneyArea, SimpleBars, StatusDonut } from '../components/charts';
import { TripSteps } from '../components/TripSteps';
import type { Maintenance, Trip } from '../store/types';

interface AlertItem { type: string; severity: 'expired' | 'soon'; title: string; message: string; link: string; daysLeft: number | null }

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

function RecentTrips({ trips }: { trips: Trip[] }) {
  if (!trips.length) return <EmptyState title="No trips yet" />;
  return (
    <div className="table-wrap">
      <table className="tbl">
        <thead><tr><th>Trip</th><th>Route</th><th>Vehicle</th><th>Status</th><th>Departure</th></tr></thead>
        <tbody>
          {trips.map((t) => (
            <tr key={t.id}>
              <td><Link to={`/trips/${t.id}`}><strong>{t.tripNumber}</strong></Link></td>
              <td>{t.origin} → {t.destination}</td>
              <td>{t.vehicle?.registrationNumber ?? '—'}</td>
              <td><StatusBadge status={t.status} /></td>
              <td className="muted">{dateTime(t.scheduledAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Alerts({ alerts }: { alerts: AlertItem[] }) {
  if (!alerts.length) return <EmptyState title="All documents are valid" text="No licence, insurance or service alerts." />;
  return (
    <div>
      {alerts.map((a, i) => (
        <Link key={i} to={a.link} className="alert-row" style={{ color: 'inherit' }}>
          <span className={`ic ${a.severity === 'expired' ? 'bad' : 'warn'}`}>{a.type === 'service_due' ? <Wrench size={17} /> : <AlertTriangle size={17} />}</span>
          <span>
            <b style={{ display: 'block', fontSize: '.92rem' }}>{a.title}</b>
            <span className="muted small">{a.message}</span>
          </span>
        </Link>
      ))}
    </div>
  );
}

/** Driver dashboard: only their own work, phone-friendly. */
function DriverDashboard({ d }: { d: Record<string, any> }) {
  const active: Trip[] = d.activeTrips ?? [];
  const perf = d.performance;
  const pending = (d.expenses ?? []).find((e: { status: string }) => e.status === 'pending');
  return (
    <div className="stack" style={{ gap: '1.1rem' }}>
      {active.length ? (
        active.map((t) => (
          <div key={t.id} className="card page-enter" style={{ background: 'linear-gradient(160deg, var(--g1), var(--g2))' }}>
            <div className="row-between">
              <div>
                <div className="muted small">Your current trip</div>
                <h2 style={{ fontSize: '1.8rem', marginTop: '.2rem' }}>{t.tripNumber}: {t.origin} → {t.destination}</h2>
                <p className="muted" style={{ marginTop: '.3rem' }}>{t.vehicle?.registrationNumber} · {t.cargoDescription} · {dateTime(t.scheduledAt)}</p>
              </div>
              <StatusBadge status={t.status} />
            </div>
            <div style={{ margin: '1.2rem 0' }}><TripSteps status={t.status} /></div>
            <Link className="btn" to={`/trips/${t.id}`}>Open trip <ArrowRight size={17} /></Link>
          </div>
        ))
      ) : (
        <div className="card"><EmptyState title="No active trip" text="When the dispatcher assigns you a trip it shows up here." /></div>
      )}
      <div className="grid c4 stagger">
        <StatCard icon={<ClipboardList size={20} />} value={perf?.completed ?? 0} label="Trips completed" />
        <StatCard icon={<Gauge size={20} />} value={perf?.onTimeRate ?? 0} label="On-time rate" format={(v) => `${Math.round(v)}%`} />
        <StatCard icon={<Receipt size={20} />} value={pending?.amount ?? 0} label="Expenses waiting" format={pkr} tone="warn" />
        <StatCard icon={<CalendarClock size={20} />} value={d.driver?.licenseDaysLeft ?? 0} label="Licence days left" tone={(d.driver?.licenseDaysLeft ?? 0) < 30 ? 'bad' : undefined} sub={daysLeftText(d.driver?.licenseDaysLeft)} />
      </div>
      <div className="card">
        <div className="card-head"><h3>My recent trips</h3><Link to="/trips" className="btn plain sm">All trips</Link></div>
        <RecentTrips trips={d.recentTrips ?? []} />
      </div>
    </div>
  );
}

export default function Dashboard() {
  const dispatch = useAppDispatch();
  const user = useAppSelector((s) => s.auth.user);
  const { data, loading } = useAppSelector((s) => s.dashboard);

  useEffect(() => {
    dispatch(fetchDashboard());
  }, [dispatch]);

  const role = user?.role;
  const title = `${greeting()}, ${user?.name.split(' ')[0] ?? ''}`;
  const subtitle = `${role ? ROLE_LABEL[role] : ''} dashboard · ${new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}`;

  if (!data || (loading && !data)) {
    return (
      <div>
        <PageHeader title={title} subtitle={subtitle} />
        <div className="grid c4">{[0, 1, 2, 3].map((i) => <div key={i} className="card"><Skeleton rows={3} height={18} /></div>)}</div>
      </div>
    );
  }

  if (role === 'driver') {
    return (
      <div>
        <PageHeader title={title} subtitle={subtitle} actions={<Link className="btn ghost" to="/expenses">Submit expense</Link>} />
        <DriverDashboard d={data} />
      </div>
    );
  }

  const c = data.cards ?? {};
  const isMoney = role === 'accountant';
  const isWorkshop = role === 'maintenance_staff';

  return (
    <div>
      <PageHeader
        title={title}
        subtitle={subtitle}
        actions={
          <>
            {(role === 'fleet_manager' || role === 'dispatcher' || role === 'super_admin') && <Link className="btn" to="/trips?new=1">New delivery order</Link>}
            {isMoney && <Link className="btn" to="/expenses?status=pending">Review expenses</Link>}
            {isWorkshop && <Link className="btn" to="/maintenance">Open workshop</Link>}
          </>
        }
      />

      <div className="grid c4 stagger" style={{ marginBottom: '1.1rem' }}>
        <StatCard icon={<Truck size={20} />} value={c.totalVehicles ?? 0} label="Total vehicles" sub={`${c.availableVehicles ?? 0} available now`} />
        <StatCard icon={<ClipboardList size={20} />} value={c.activeTrips ?? 0} label="Active trips" sub={`${c.pendingTrips ?? 0} waiting for assignment`} tone="info" />
        <StatCard icon={<Users size={20} />} value={c.totalDrivers ?? 0} label="Total drivers" sub={`${c.availableDrivers ?? 0} available`} />
        <StatCard icon={<Wrench size={20} />} value={c.underMaintenance ?? 0} label="Under maintenance" sub={`${c.openMaintenance ?? 0} open jobs`} tone="warn" />
      </div>

      {(isMoney || role === 'super_admin' || role === 'fleet_manager') && (
        <div className="grid c3 stagger" style={{ marginBottom: '1.1rem' }}>
          <StatCard icon={<Receipt size={20} />} value={c.pendingExpenseAmount ?? 0} label={`${c.pendingExpenses ?? 0} expenses waiting`} format={pkr} tone="warn" />
          <StatCard icon={<Gauge size={20} />} value={c.utilization ?? 0} label="Fleet on the road now" format={(v) => `${Math.round(v)}%`} tone="info" />
          <StatCard
            icon={<ClipboardList size={20} />}
            value={(data.monthly ?? []).slice(-1)[0]?.profit ?? 0}
            label="Profit this month"
            format={pkr}
          />
        </div>
      )}

      <div className="grid c32" style={{ marginBottom: '1.1rem' }}>
        <div className="card page-enter">
          <div className="card-head"><div><h3>Revenue vs expenses</h3><p>Delivered trips and approved expenses, last 6 months</p></div></div>
          <MoneyArea data={data.monthly ?? []} />
        </div>
        <div className="card page-enter">
          <div className="card-head"><div><h3>Trips by status</h3><p>All trips</p></div></div>
          <StatusDonut data={data.tripsByStatus ?? []} />
        </div>
      </div>

      <div className="grid c2" style={{ marginBottom: '1.1rem' }}>
        <div className="card page-enter">
          <div className="card-head"><div><h3>Fuel cost trend</h3><p>From fuel logs</p></div><Link to="/reports" className="btn plain sm">Reports</Link></div>
          <SimpleBars data={data.monthly ?? []} x="month" bars={[{ key: 'fuel', color: C.blue, name: 'fuel cost' }]} money height={230} />
        </div>
        <div className="card page-enter">
          <div className="card-head"><div><h3>Vehicle utilization</h3><p>Where the fleet is right now</p></div></div>
          <SimpleBars
            data={(data.vehiclesByStatus ?? []).map((v: { status: string; count: number }) => ({ status: label(v.status), count: v.count }))}
            x="status"
            bars={[{ key: 'count', color: C.green, name: 'vehicles' }]}
            height={230}
          />
        </div>
      </div>

      <div className="grid c32">
        <div className="card page-enter">
          <div className="card-head"><h3>Recent trips</h3><Link to="/trips" className="btn plain sm">All trips <ArrowRight size={15} /></Link></div>
          <RecentTrips trips={data.recentTrips ?? []} />
        </div>
        <div className="stack" style={{ gap: '1.1rem' }}>
          <div className="card page-enter">
            <div className="card-head"><div><h3>Upcoming expiries & alerts</h3><p>Next 30 days</p></div></div>
            <Alerts alerts={data.alerts ?? []} />
          </div>
          {(data.openMaintenance ?? []).length > 0 && (
            <div className="card page-enter">
              <div className="card-head"><h3>Open maintenance</h3><Link to="/maintenance" className="btn plain sm">Workshop</Link></div>
              {(data.openMaintenance as Maintenance[]).map((m) => (
                <div key={m.id} className="alert-row">
                  <span className="ic warn"><Wrench size={16} /></span>
                  <span style={{ flex: 1 }}>
                    <b style={{ display: 'block', fontSize: '.92rem' }}>{m.vehicle?.registrationNumber} · {m.title}</b>
                    <StatusBadge status={m.status} />
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
