import { FormEvent, useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { CarFront, ClipboardList, Calculator, RefreshCw, Send, Wrench, Briefcase } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../store';
import { fetchMe } from '../store/authSlice';
import { EmptyState, PageHeader, Skeleton, StatusBadge } from '../components/ui';
import { api, errorMessage } from '../lib/api';
import { date, dateTime } from '../lib/format';
import { ROLE_LABEL, Role } from '../lib/permissions';

export interface ApplicationRow {
  id: number;
  applicantName: string | null;
  applicantEmail: string | null;
  requestedRole: Role;
  phone: string | null;
  cnic: string | null;
  licenseNumber: string | null;
  licenseExpiry: string | null;
  message: string | null;
  status: 'pending' | 'approved' | 'rejected';
  grantedRole: Role | null;
  decisionNote: string | null;
  decidedAt: string | null;
  createdAt: string;
}

/** The posts a new account can apply for (everything except Super Admin). */
const POSTS: { role: Role; icon: typeof Briefcase; text: string }[] = [
  { role: 'fleet_manager', icon: Briefcase, text: 'Runs vehicles, drivers and daily fleet operations.' },
  { role: 'dispatcher', icon: ClipboardList, text: 'Creates trips and assigns trucks and drivers.' },
  { role: 'driver', icon: CarFront, text: 'Drives assigned trips, updates status, submits expenses.' },
  { role: 'maintenance_staff', icon: Wrench, text: 'Handles service schedules and repair requests.' },
  { role: 'accountant', icon: Calculator, text: 'Fuel logs, expenses approval and financial reports.' },
];

export default function Apply() {
  const dispatch = useAppDispatch();
  const user = useAppSelector((s) => s.auth.user);
  const [rows, setRows] = useState<ApplicationRow[] | null>(null);
  const [role, setRole] = useState<Role>('driver');
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ phone: user?.phone ?? '', cnic: '', licenseNumber: '', licenseExpiry: '', message: '' });
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await api.get('/applications/mine', { silent: true });
      setRows(res.data.data as ApplicationRow[]);
    } catch {
      setRows([]);
    }
  }, []);

  const refresh = useCallback(() => {
    load();
    dispatch(fetchMe()); // if the admin approved us, the role changes and the app opens the dashboard
  }, [load, dispatch]);

  useEffect(() => {
    load();
    const t = setInterval(refresh, 20_000);
    return () => clearInterval(t);
  }, [load, refresh]);

  const pending = rows?.find((r) => r.status === 'pending');
  const isDriver = role === 'driver';
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (isDriver && (!form.licenseNumber.trim() || !form.licenseExpiry)) {
      setError('Drivers must give a licence number and expiry date.');
      return;
    }
    setBusy(true);
    try {
      await api.post(
        '/applications',
        {
          requestedRole: role,
          phone: form.phone || null,
          cnic: form.cnic || null,
          licenseNumber: isDriver ? form.licenseNumber || null : null,
          licenseExpiry: isDriver ? form.licenseExpiry || null : null,
          message: form.message || null,
        },
        { silent: true },
      );
      toast.success('Application sent to the admin');
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader
        title="Apply for a post"
        subtitle={`Welcome ${user?.name.split(' ')[0] ?? ''}. Choose the post you want. The admin reviews your request and gives you a role.`}
        actions={<button className="btn plain" onClick={refresh}><RefreshCw size={16} /> Check status</button>}
      />

      {pending && (
        <div className="callout warn" style={{ marginBottom: '1.1rem' }}>
          <span>
            Your application for <b>{ROLE_LABEL[pending.requestedRole]}</b> is waiting for the admin ({dateTime(pending.createdAt)}).
            This page checks again every 20 seconds and opens your dashboard once you are approved.
          </span>
        </div>
      )}

      <div className="grid c3" style={{ marginBottom: '1.1rem' }}>
        {POSTS.map((p) => (
          <button
            key={p.role}
            type="button"
            className="card"
            disabled={!!pending}
            onClick={() => setRole(p.role)}
            style={{ textAlign: 'left', cursor: pending ? 'not-allowed' : 'pointer', opacity: pending ? 0.6 : 1, outline: role === p.role ? '2px solid var(--amber)' : 'none' }}
            aria-pressed={role === p.role}
          >
            <p.icon size={22} />
            <h3 style={{ margin: '.5rem 0 .2rem' }}>{ROLE_LABEL[p.role]}</h3>
            <p className="muted small">{p.text}</p>
          </button>
        ))}
      </div>

      {!pending && (
        <form className="card stack" onSubmit={submit} noValidate>
          <div className="card-head">
            <div>
              <h3>Application for {ROLE_LABEL[role]}</h3>
              <p>The admin sees these details when he decides.</p>
            </div>
          </div>
          <div className="grid c2">
            <label className="field"><span>Phone</span><input className="input" value={form.phone} onChange={set('phone')} /></label>
            <label className="field"><span>CNIC (optional)</span><input className="input" value={form.cnic} onChange={set('cnic')} placeholder="33100-1234567-1" /></label>
            {isDriver && (
              <>
                <label className="field"><span>Licence number</span><input className="input" value={form.licenseNumber} onChange={set('licenseNumber')} /></label>
                <label className="field"><span>Licence expiry</span><input className="input" type="date" value={form.licenseExpiry} onChange={set('licenseExpiry')} /></label>
              </>
            )}
          </div>
          <label className="field">
            <span>About you (experience, why this post)</span>
            <textarea className="input" rows={3} maxLength={1000} value={form.message} onChange={set('message')} />
          </label>
          {error && <div className="callout bad">{error}</div>}
          <div><button className="btn" type="submit" disabled={busy}>{busy ? <span className="spin" /> : <Send size={16} />} Send application</button></div>
        </form>
      )}

      <div className="card" style={{ marginTop: '1.1rem' }}>
        <div className="card-head"><div><h3>My applications</h3></div></div>
        {rows === null ? (
          <Skeleton rows={3} />
        ) : rows.length === 0 ? (
          <EmptyState title="No applications yet" text="Pick a post above and send your first application." />
        ) : (
          <div className="table-wrap">
            <table className="tbl">
              <thead><tr><th>Post</th><th>Sent</th><th>Status</th><th>Decision</th></tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td><strong>{ROLE_LABEL[r.requestedRole]}</strong></td>
                    <td>{date(r.createdAt)}</td>
                    <td><StatusBadge status={r.status} /></td>
                    <td className="muted">
                      {r.status === 'approved' && `You became ${r.grantedRole ? ROLE_LABEL[r.grantedRole] : ''}`}
                      {r.status === 'rejected' && (r.decisionNote || 'Rejected')}
                      {r.status === 'pending' && '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
