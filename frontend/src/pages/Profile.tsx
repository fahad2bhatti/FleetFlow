import { useState } from 'react';
import toast from 'react-hot-toast';
import { KeyRound, Save, ShieldCheck } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../store';
import { updateProfile } from '../store/authSlice';
import { api } from '../lib/api';
import { PageHeader } from '../components/ui';
import { Action, Module, PERMISSIONS, ROLE_LABEL } from '../lib/permissions';
import { label } from '../lib/format';

export default function Profile() {
  const dispatch = useAppDispatch();
  const user = useAppSelector((s) => s.auth.user);
  const [name, setName] = useState(user?.name ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [busy, setBusy] = useState(false);

  if (!user) return null;

  async function saveProfile() {
    const res = await dispatch(updateProfile({ name, phone: phone || null }));
    if (updateProfile.fulfilled.match(res)) toast.success('Profile saved');
  }

  async function changePassword() {
    if (pw.newPassword.length < 6) return toast.error('New password needs at least 6 characters');
    if (pw.newPassword !== pw.confirm) return toast.error('Passwords do not match');
    setBusy(true);
    try {
      await api.post('/me/password', { currentPassword: pw.currentPassword, newPassword: pw.newPassword });
      toast.success('Password changed');
      setPw({ currentPassword: '', newPassword: '', confirm: '' });
    } catch {
      /* interceptor */
    } finally {
      setBusy(false);
    }
  }

  const allowed = (Object.keys(PERMISSIONS) as Module[])
    .map((m) => ({ m, acts: (Object.keys(PERMISSIONS[m]) as Action[]).filter((a) => PERMISSIONS[m][a]?.includes(user.role)) }))
    .filter((x) => x.acts.length);

  return (
    <div>
      <PageHeader title="My profile" subtitle={`${user.email} · ${ROLE_LABEL[user.role]}${user.company ? ` · ${user.company.name}` : ''}`} />
      <div className="grid c2">
        <div className="stack" style={{ gap: '1.1rem' }}>
          <div className="card page-enter">
            <h3 style={{ marginBottom: '1rem' }}>Details</h3>
            <div className="stack">
              <label className="field"><span>Full name</span><input className="input" value={name} onChange={(e) => setName(e.target.value)} /></label>
              <label className="field"><span>Phone</span><input className="input" value={phone} onChange={(e) => setPhone(e.target.value)} /></label>
              <label className="field"><span>Email</span><input className="input" value={user.email} disabled /></label>
              <button className="btn" onClick={saveProfile}><Save size={17} /> Save</button>
            </div>
          </div>
          <div className="card page-enter">
            <h3 style={{ marginBottom: '1rem' }}>Change password</h3>
            <div className="stack">
              <label className="field"><span>Current password</span><input className="input" type="password" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} /></label>
              <label className="field"><span>New password</span><input className="input" type="password" value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} /></label>
              <label className="field"><span>Confirm new password</span><input className="input" type="password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} /></label>
              <button className="btn ghost" onClick={changePassword} disabled={busy}><KeyRound size={17} /> Change password</button>
            </div>
          </div>
        </div>
        <div className="card page-enter">
          <div className="card-head"><div><h3>What I can do</h3><p>Your role: {ROLE_LABEL[user.role]}</p></div><ShieldCheck size={20} color="var(--green)" /></div>
          {allowed.map(({ m, acts }) => (
            <div key={m} className="row-between" style={{ padding: '.55rem 0', borderTop: '1px solid var(--line)' }}>
              <b>{label(m.replace(/([A-Z])/g, '_$1').toLowerCase())}</b>
              <span className="row" style={{ gap: '.3rem' }}>{acts.map((a) => <span key={a} className="badge ok"><i />{a}</span>)}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
