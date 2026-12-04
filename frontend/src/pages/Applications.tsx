import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Check, X } from 'lucide-react';
import { EmptyState, Modal, PageHeader, Skeleton, StatusBadge } from '../components/ui';
import { api, errorMessage } from '../lib/api';
import { date } from '../lib/format';
import { ROLE_LABEL, Role } from '../lib/permissions';
import type { ApplicationRow } from './Apply';

const FILTERS = [
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
  { value: '', label: 'All' },
];
const GRANTABLE: Role[] = ['fleet_manager', 'dispatcher', 'driver', 'maintenance_staff', 'accountant'];

/** Super Admin: reads the role requests of new accounts and decides each one. */
export default function Applications() {
  const [status, setStatus] = useState('pending');
  const [rows, setRows] = useState<ApplicationRow[] | null>(null);
  const [pending, setPending] = useState(0);
  const [open, setOpen] = useState<ApplicationRow | null>(null);
  const [role, setRole] = useState<Role>('driver');
  const [note, setNote] = useState('');
  const [licenseNumber, setLicenseNumber] = useState('');
  const [licenseExpiry, setLicenseExpiry] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setRows(null);
    try {
      const res = await api.get('/applications', { params: { limit: 100, status: status || undefined } });
      setRows(res.data.data as ApplicationRow[]);
      setPending(Number(res.data.meta?.pending ?? 0));
    } catch {
      setRows([]);
    }
  }, [status]);

  useEffect(() => {
    load();
  }, [load]);

  function review(r: ApplicationRow) {
    setOpen(r);
    setRole(r.requestedRole);
    setNote('');
    setLicenseNumber(r.licenseNumber ?? '');
    setLicenseExpiry(r.licenseExpiry ?? '');
    setError('');
  }

  async function decide(decision: 'approve' | 'reject') {
    if (!open) return;
    setBusy(true);
    setError('');
    try {
      await api.post(
        `/applications/${open.id}/decision`,
        {
          decision,
          role: decision === 'approve' ? role : undefined,
          note: note || null,
          licenseNumber: role === 'driver' && licenseNumber ? licenseNumber : null,
          licenseExpiry: role === 'driver' && licenseExpiry ? licenseExpiry : null,
        },
        { silent: true },
      );
      toast.success(decision === 'approve' ? `${open.applicantName} is now ${ROLE_LABEL[role]}` : 'Application rejected');
      setOpen(null);
      load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const needsLicense = open && role === 'driver';

  return (
    <div>
      <PageHeader title="Applications" subtitle={`New accounts ask for a post here. You decide the final role. ${pending} waiting.`} />
      <div className="table-tools">
        {FILTERS.map((f) => (
          <button key={f.label} className={`chip-filter ${status === f.value ? 'on' : ''}`} onClick={() => setStatus(f.value)}>{f.label}</button>
        ))}
      </div>

      {rows === null ? (
        <div className="card"><Skeleton rows={5} /></div>
      ) : rows.length === 0 ? (
        <EmptyState title="Nothing here" text="No applications match this filter." />
      ) : (
        <div className="table-wrap">
          <table className="tbl">
            <thead><tr><th>Applicant</th><th>Applied for</th><th>Sent</th><th>Status</th><th /></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td><strong>{r.applicantName}</strong><div className="muted small">{r.applicantEmail}</div></td>
                  <td>{ROLE_LABEL[r.requestedRole]}</td>
                  <td>{date(r.createdAt)}</td>
                  <td>
                    <StatusBadge status={r.status} />
                    {r.grantedRole && <div className="muted small">as {ROLE_LABEL[r.grantedRole]}</div>}
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    {r.status === 'pending' ? <button className="btn sm" onClick={() => review(r)}>Review</button> : <button className="btn plain sm" onClick={() => review(r)}>View</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={!!open}
        onClose={() => setOpen(null)}
        title={open ? `${open.applicantName} · ${ROLE_LABEL[open.requestedRole]}` : ''}
        footer={
          open?.status === 'pending' ? (
            <>
              <button className="btn danger" disabled={busy} onClick={() => decide('reject')}><X size={16} /> Reject</button>
              <button className="btn" disabled={busy} onClick={() => decide('approve')}>{busy ? <span className="spin" /> : <Check size={16} />} Approve as {ROLE_LABEL[role]}</button>
            </>
          ) : (
            <button className="btn plain" onClick={() => setOpen(null)}>Close</button>
          )
        }
      >
        {open && (
          <div className="stack">
            <div className="muted small">{open.applicantEmail} · {open.phone ?? 'no phone'}{open.cnic ? ` · CNIC ${open.cnic}` : ''}</div>
            {open.message && <div className="callout info">{open.message}</div>}
            {open.licenseNumber && <div className="small">Licence <b>{open.licenseNumber}</b>, expires {date(open.licenseExpiry)}</div>}

            {open.status === 'pending' ? (
              <>
                <label className="field">
                  <span>Role to give (you decide)</span>
                  <select className="input" value={role} onChange={(e) => setRole(e.target.value as Role)}>
                    {GRANTABLE.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}{r === open.requestedRole ? ' (asked for)' : ''}</option>)}
                  </select>
                </label>
                {needsLicense && (
                  <div className="grid c2">
                    <label className="field"><span>Licence number</span><input className="input" value={licenseNumber} onChange={(e) => setLicenseNumber(e.target.value)} /></label>
                    <label className="field"><span>Licence expiry</span><input className="input" type="date" value={licenseExpiry} onChange={(e) => setLicenseExpiry(e.target.value)} /></label>
                  </div>
                )}
                <label className="field">
                  <span>Note to the applicant (optional)</span>
                  <textarea className="input" rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
                </label>
                {error && <div className="callout bad">{error}</div>}
              </>
            ) : (
              <div className="small">
                <StatusBadge status={open.status} /> {open.grantedRole && <>as <b>{ROLE_LABEL[open.grantedRole]}</b></>}
                {open.decisionNote && <p className="muted">{open.decisionNote}</p>}
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
