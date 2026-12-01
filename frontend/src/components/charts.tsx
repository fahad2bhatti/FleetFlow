import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { compact, label, monthLabel, pkr } from '../lib/format';

/** Chart colours (work in light and dark mode). */
export const C = {
  green: '#2FA866',
  blue: '#3D86D6',
  amber: '#F2A516',
  red: '#E0634B',
  purple: '#8C6BD1',
  teal: '#22A3A0',
  grey: '#9AA9A3',
};

const STATUS_COLOR: Record<string, string> = {
  pending: C.amber, assigned: C.purple, in_transit: C.blue, delayed: C.red, delivered: C.green, cancelled: C.grey,
  available: C.green, on_trip: C.blue, maintenance: C.amber,
};

const tooltipStyle = { borderRadius: 12, border: 0, boxShadow: '0 12px 30px -12px rgba(0,0,0,.35)', background: 'var(--card)', color: 'var(--ink)' };

export function StatusDonut({ data, height = 240 }: { data: { status: string; count: number }[]; height?: number }) {
  const rows = data.filter((d) => d.count > 0);
  const total = rows.reduce((s, r) => s + r.count, 0);
  return (
    <div style={{ position: 'relative', height }}>
      <ResponsiveContainer>
        <PieChart>
          <Pie data={rows} dataKey="count" nameKey="status" innerRadius="62%" outerRadius="88%" paddingAngle={3} stroke="none" animationDuration={900}>
            {rows.map((r) => (
              <Cell key={r.status} fill={STATUS_COLOR[r.status] ?? C.grey} />
            ))}
          </Pie>
          <Tooltip contentStyle={tooltipStyle} formatter={(v: number, n: string) => [v, label(n)]} />
          <Legend formatter={(v: string) => <span style={{ color: 'var(--muted)', fontWeight: 600, fontSize: 12 }}>{label(v)}</span>} iconType="circle" />
        </PieChart>
      </ResponsiveContainer>
      <div style={{ position: 'absolute', inset: '0 0 36px 0', display: 'grid', placeItems: 'center', pointerEvents: 'none', textAlign: 'center' }}>
        <div>
          <b style={{ fontSize: '1.8rem', letterSpacing: '-.05em' }}>{total}</b>
          <div className="muted small">total</div>
        </div>
      </div>
    </div>
  );
}

export function MoneyArea({ data, height = 260 }: { data: { month: string; revenue: number; expenses: number; profit?: number }[]; height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ left: -10, right: 8, top: 8 }}>
        <defs>
          <linearGradient id="gRev" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={C.green} stopOpacity={0.35} /><stop offset="100%" stopColor={C.green} stopOpacity={0} /></linearGradient>
          <linearGradient id="gExp" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={C.amber} stopOpacity={0.35} /><stop offset="100%" stopColor={C.amber} stopOpacity={0} /></linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" vertical={false} />
        <XAxis dataKey="month" tickFormatter={monthLabel} tickLine={false} axisLine={false} />
        <YAxis tickFormatter={(v) => compact(Number(v))} tickLine={false} axisLine={false} />
        <Tooltip contentStyle={tooltipStyle} labelFormatter={(l) => monthLabel(String(l))} formatter={(v: number, n: string) => [pkr(v), label(n)]} />
        <Legend iconType="circle" formatter={(v: string) => <span style={{ color: 'var(--muted)', fontWeight: 600, fontSize: 12 }}>{label(v)}</span>} />
        <Area type="monotone" dataKey="revenue" stroke={C.green} strokeWidth={2.5} fill="url(#gRev)" animationDuration={1100} />
        <Area type="monotone" dataKey="expenses" stroke={C.amber} strokeWidth={2.5} fill="url(#gExp)" animationDuration={1100} />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function SimpleBars({ data, x, bars, height = 260, money, horizontal }: {
  data: Record<string, unknown>[]; x: string; bars: { key: string; color: string; name?: string }[]; height?: number; money?: boolean; horizontal?: boolean;
}) {
  const fmt = (v: number) => (money ? pkr(v) : Number(v).toLocaleString('en-PK'));
  const isMonth = /^\d{4}-\d{2}$/.test(String(data[0]?.[x] ?? ''));
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} layout={horizontal ? 'vertical' : 'horizontal'} margin={{ left: horizontal ? 10 : -10, right: 10, top: 8 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" vertical={horizontal} horizontal={!horizontal} />
        {horizontal ? (
          <>
            <XAxis type="number" tickFormatter={(v) => compact(Number(v))} tickLine={false} axisLine={false} />
            <YAxis type="category" dataKey={x} width={90} tickLine={false} axisLine={false} />
          </>
        ) : (
          <>
            <XAxis dataKey={x} tickFormatter={isMonth ? monthLabel : undefined} tickLine={false} axisLine={false} />
            <YAxis tickFormatter={(v) => compact(Number(v))} tickLine={false} axisLine={false} />
          </>
        )}
        <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'var(--soft)' }} labelFormatter={(l) => (isMonth ? monthLabel(String(l)) : String(l))} formatter={(v: number, n: string) => [fmt(v), label(n)]} />
        {bars.length > 1 && <Legend iconType="circle" formatter={(v: string) => <span style={{ color: 'var(--muted)', fontWeight: 600, fontSize: 12 }}>{label(v)}</span>} />}
        {bars.map((b) => (
          <Bar key={b.key} dataKey={b.key} name={b.name ?? b.key} fill={b.color} radius={horizontal ? [0, 8, 8, 0] : [8, 8, 0, 0]} maxBarSize={38} animationDuration={900} />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}

export function TrendLine({ data, x, y, color = C.blue, height = 240, unit }: { data: Record<string, unknown>[]; x: string; y: string; color?: string; height?: number; unit?: string }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ left: -10, right: 10, top: 8 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" vertical={false} />
        <XAxis dataKey={x} tickFormatter={monthLabel} tickLine={false} axisLine={false} />
        <YAxis tickLine={false} axisLine={false} />
        <Tooltip contentStyle={tooltipStyle} labelFormatter={(l) => monthLabel(String(l))} formatter={(v: number) => [`${v ?? '—'} ${unit ?? ''}`, label(y)]} />
        <Line type="monotone" dataKey={y} stroke={color} strokeWidth={3} dot={{ r: 4, strokeWidth: 0, fill: color }} activeDot={{ r: 6 }} animationDuration={1100} connectNulls />
      </LineChart>
    </ResponsiveContainer>
  );
}
