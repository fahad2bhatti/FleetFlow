import { ReactNode, useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import toast from 'react-hot-toast';
import { api, downloadCsv } from '../lib/api';
import { label, monthLabel, num, pkr, toInputDate } from '../lib/format';
import { EmptyState, PageHeader, Skeleton, StatCard } from '../components/ui';
import { C, MoneyArea, SimpleBars, TrendLine } from '../components/charts';
import { Fuel, TrendingUp, Truck, Wallet } from 'lucide-react';

type Tab = 'revenue' | 'trip-profit' | 'fuel' | 'utilization' | 'drivers' | 'maintenance' | 'vehicle-cost';
const TABS: { key: Tab; label: string }[] = [
  { key: 'revenue', label: 'Monthly revenue' },
  { key: 'trip-profit', label: 'Profit per trip' },
  { key: 'fuel', label: 'Fuel' },
  { key: 'utilization', label: 'Vehicle utilization' },
  { key: 'drivers', label: 'Driver performance' },
  { key: 'maintenance', label: 'Maintenance cost' },
  { key: 'vehicle-cost', label: 'Cost per vehicle' },
];

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;

function Table({ rows, cols }: { rows: Row[]; cols: { key: string; label: string; fmt?: (v: unknown, r: Row) => ReactNode }[] }) {
  if (!rows.length) return <EmptyState title="No data in this date range" />;
  return (
    <div className="table-wrap">
      <table className="tbl">
        <thead><tr>{cols.map((c) => <th key={c.key}>{c.label}</th>)}</tr></thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>{cols.map((c) => <td key={c.key}>{c.fmt ? c.fmt(r[c.key], r) : String(r[c.key] ?? '—')}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const money = (v: unknown) => pkr(Number(v));
const n0 = (v: unknown) => num(Number(v));

export default function Reports() {
  const sixMonthsAgo = new Date();
  sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 5, 1);
  const [from, setFrom] = useState(toInputDate(sixMonthsAgo));
  const [to, setTo] = useState(toInputDate(new Date()));
  const [tab, setTab] = useState<Tab>('revenue');
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setLoading(true);
    api
      .get(`/reports/${tab}`, { params: { from, to } })
      .then((r) => setData(r.data.data))
      .finally(() => setLoading(false));
  }, [tab, from, to]);

  async function exportCsv() {
    try {
      await downloadCsv(`/reports/${tab}`, { from, to }, `fleetflow-${tab}-${from}-to-${to}.csv`);
      toast.success('CSV downloaded');
    } catch {
      /* interceptor */
    }
  }

  function body() {
    if (loading || !data) return <Skeleton rows={10} />;
    switch (tab) {
      case 'revenue': {
        const rows = data as Row[];
        const sum = (k: string) => rows.reduce((s, r) => s + Number(r[k] ?? 0), 0);
        return (
          <>
            <div className="grid c4 stagger" style={{ marginBottom: '1.1rem' }}>
              <StatCard icon={<TrendingUp size={20} />} value={sum('revenue')} label="Revenue" format={pkr} />
              <StatCard icon={<Wallet size={20} />} value={sum('expenses')} label="Approved expenses" format={pkr} tone="warn" />
              <StatCard icon={<Fuel size={20} />} value={sum('fuel')} label="Fuel bought" format={pkr} tone="info" />
              <StatCard icon={<TrendingUp size={20} />} value={sum('profit')} label="Profit" format={pkr} />
            </div>
            <MoneyArea data={rows as never} height={300} />
            <div style={{ marginTop: '1rem' }}>
              <Table rows={rows} cols={[
                { key: 'month', label: 'Month', fmt: (v) => monthLabel(String(v)) },
                { key: 'revenue', label: 'Revenue', fmt: money },
                { key: 'expenses', label: 'Expenses', fmt: money },
                { key: 'fuel', label: 'Fuel bought', fmt: money },
                { key: 'litres', label: 'Litres', fmt: n0 },
                { key: 'profit', label: 'Profit', fmt: (v) => <b style={{ color: Number(v) >= 0 ? 'var(--ok)' : 'var(--bad)' }}>{pkr(Number(v))}</b> },
              ]} />
            </div>
          </>
        );
      }
      case 'trip-profit':
        return (
          <Table rows={data} cols={[
            { key: 'tripNumber', label: 'Trip' }, { key: 'route', label: 'Route' }, { key: 'vehicle', label: 'Vehicle' }, { key: 'driver', label: 'Driver' },
            { key: 'distanceKm', label: 'Km', fmt: n0 }, { key: 'revenue', label: 'Revenue', fmt: money }, { key: 'cost', label: 'Cost', fmt: money },
            { key: 'profit', label: 'Profit', fmt: (v) => <b style={{ color: Number(v) >= 0 ? 'var(--ok)' : 'var(--bad)' }}>{pkr(Number(v))}</b> },
          ]} />
        );
      case 'fuel':
        return (
          <>
            <div className="grid c2" style={{ marginBottom: '1rem' }}>
              <div><b className="small">km per litre by vehicle</b><SimpleBars horizontal data={(data.byVehicle as Row[]).filter((v) => v.kmPerLitre)} x="registrationNumber" bars={[{ key: 'kmPerLitre', color: C.teal, name: 'km per litre' }]} height={300} /></div>
              <div><b className="small">Fuel cost by month</b><SimpleBars data={data.monthly} x="month" bars={[{ key: 'cost', color: C.blue, name: 'fuel cost' }]} money height={300} /></div>
            </div>
            <TrendLine data={data.monthly} x="month" y="kmPerLitre" unit="km/l" color={C.green} height={220} />
            <Table rows={data.byVehicle} cols={[
              { key: 'registrationNumber', label: 'Vehicle' }, { key: 'fills', label: 'Fill-ups' }, { key: 'km', label: 'Km', fmt: n0 },
              { key: 'litres', label: 'Litres', fmt: n0 }, { key: 'totalCost', label: 'Cost', fmt: money }, { key: 'kmPerLitre', label: 'km / l', fmt: (v) => (v ? Number(v).toFixed(2) : '—') },
            ]} />
          </>
        );
      case 'utilization':
        return (
          <>
            <SimpleBars data={data} x="registrationNumber" bars={[{ key: 'utilization', color: C.green, name: 'utilization %' }]} height={280} />
            <Table rows={data} cols={[
              { key: 'registrationNumber', label: 'Vehicle' }, { key: 'vehicleType', label: 'Type' }, { key: 'status', label: 'Now', fmt: (v) => label(String(v)) },
              { key: 'trips', label: 'Trips' }, { key: 'km', label: 'Km', fmt: n0 }, { key: 'hoursOnTrip', label: 'Hours on road', fmt: n0 },
              { key: 'revenue', label: 'Revenue', fmt: money },
              { key: 'utilization', label: 'Utilization', fmt: (v) => (<span style={{ display: 'flex', alignItems: 'center', gap: '.5rem', minWidth: 120 }}><span className="bar2" style={{ flex: 1 }}><i style={{ width: `${Math.min(100, Number(v))}%` }} /></span>{Number(v).toFixed(1)}%</span>) },
            ]} />
          </>
        );
      case 'drivers':
        return (
          <>
            <SimpleBars data={data} x="fullName" bars={[{ key: 'completed', color: C.green, name: 'completed' }, { key: 'delayed', color: C.amber, name: 'delayed' }, { key: 'cancelled', color: C.grey, name: 'cancelled' }]} height={280} />
            <Table rows={data} cols={[
              { key: 'fullName', label: 'Driver' }, { key: 'totalTrips', label: 'Trips' }, { key: 'completed', label: 'Completed' },
              { key: 'onTimeRate', label: 'On time', fmt: (v) => `${v}%` }, { key: 'delayed', label: 'Delayed' }, { key: 'cancelled', label: 'Cancelled' },
              { key: 'accidents', label: 'Accidents' }, { key: 'km', label: 'Km', fmt: n0 }, { key: 'revenue', label: 'Revenue', fmt: money },
            ]} />
          </>
        );
      case 'maintenance':
        return (
          <div className="grid c2">
            <div><b className="small">By vehicle</b><SimpleBars horizontal data={data.byVehicle} x="registrationNumber" bars={[{ key: 'cost', color: C.amber, name: 'cost' }]} money height={280} /></div>
            <div>
              <b className="small">By type</b>
              <SimpleBars data={(data.byType as Row[]).map((r) => ({ ...r, type: label(r.type) }))} x="type" bars={[{ key: 'cost', color: C.purple, name: 'cost' }]} money height={280} />
              <Table rows={data.byType} cols={[{ key: 'type', label: 'Type', fmt: (v) => label(String(v)) }, { key: 'jobs', label: 'Jobs' }, { key: 'cost', label: 'Cost', fmt: money }]} />
            </div>
          </div>
        );
      case 'vehicle-cost':
        return (
          <>
            <SimpleBars data={data} x="registrationNumber" bars={[{ key: 'fuel', color: C.blue, name: 'fuel' }, { key: 'tripExpenses', color: C.amber, name: 'trip expenses' }, { key: 'maintenance', color: C.purple, name: 'maintenance' }]} money height={300} />
            <Table rows={data} cols={[
              { key: 'registrationNumber', label: 'Vehicle' }, { key: 'fuel', label: 'Fuel', fmt: money }, { key: 'tripExpenses', label: 'Trip expenses', fmt: money },
              { key: 'maintenance', label: 'Maintenance', fmt: money }, { key: 'total', label: 'Total', fmt: (v) => <b>{pkr(Number(v))}</b> },
            ]} />
          </>
        );
    }
  }

  return (
    <div>
      <PageHeader
        title="Reports & analytics"
        subtitle="Pick a date range, read the charts, export the table to CSV."
        actions={
          <>
            <label className="field" style={{ flexDirection: 'row', alignItems: 'center', gap: '.4rem' }}><span className="small">From</span><input className="input" type="date" value={from} onChange={(e) => setFrom(e.target.value)} style={{ width: 'auto' }} /></label>
            <label className="field" style={{ flexDirection: 'row', alignItems: 'center', gap: '.4rem' }}><span className="small">To</span><input className="input" type="date" value={to} onChange={(e) => setTo(e.target.value)} style={{ width: 'auto' }} /></label>
            <button className="btn" onClick={exportCsv}><Download size={17} /> Export CSV</button>
            <button className="btn ghost" onClick={() => window.print()}>Print / PDF</button>
          </>
        }
      />
      <div className="tabs no-print" style={{ marginBottom: '1.1rem' }} role="tablist">
        {TABS.map((t) => (
          <button key={t.key} role="tab" aria-selected={tab === t.key} className={`tab ${tab === t.key ? 'active' : ''}`} onClick={() => { setData(null); setTab(t.key); }}>
            {t.key === 'utilization' ? <Truck size={14} style={{ display: 'inline', marginRight: 4 }} /> : null}{t.label}
          </button>
        ))}
      </div>
      <div className="card page-enter" key={tab}>{body()}</div>
    </div>
  );
}
