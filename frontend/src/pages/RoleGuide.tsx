import { Link, Navigate, useParams } from 'react-router-dom';
import { ArrowRight, Ban, CheckCircle2, KeyRound, Lock } from 'lucide-react';
import { useAppSelector } from '../store';
import { can } from '../lib/permissions';
import { guideFor, passwordFor, ROLE_GUIDES } from '../lib/roleGuide';
import { PageHeader } from '../components/ui';

/**
 * /roles        -> Super Admin sees all 6 role pages; others go to their own.
 * /roles/:role  -> what that role does. Only the Super Admin can open another role's page.
 * Every page here is behind login (ProtectedRoute + JWT on the API).
 */
export default function RoleGuidePage() {
  const { role } = useParams();
  const user = useAppSelector((s) => s.auth.user);
  if (!user) return null;
  const isAdmin = user.role === 'super_admin';

  // Index page
  if (!role) {
    if (!isAdmin) return <Navigate to={`/roles/${user.role}`} replace />;
    return (
      <div>
        <PageHeader title="Role guides" subtitle="Six roles, one team member each. Every password is the first name + 123." />
        <div className="grid c3 stagger">
          {ROLE_GUIDES.map((g) => (
            <Link key={g.role} to={`/roles/${g.role}`} className="card" style={{ textDecoration: 'none' }}>
              <span className="avatar" style={{ background: g.color, color: '#0D1B18', marginBottom: '.9rem' }}>{g.letter}</span>
              <h3>{g.title}</h3>
              <span className="small" style={{ fontWeight: 700, color: 'var(--green)' }}>{g.member}</span>
              <p className="muted small" style={{ margin: '.4rem 0 .8rem' }}>{g.summary}</p>
              <div className="row-between small">
                <span className="muted">{g.email}</span>
                <ArrowRight size={16} color="var(--green)" />
              </div>
            </Link>
          ))}
        </div>
      </div>
    );
  }

  // A role page that isn't yours: only the Super Admin may open it
  if (role !== user.role && !isAdmin) return <Navigate to="/unauthorized" replace />;
  const g = guideFor(role);
  if (!g) return <Navigate to="/roles" replace />;
  const isMine = g.role === user.role;

  return (
    <div>
      <PageHeader
        back={isAdmin ? { to: '/roles', label: 'All roles' } : undefined}
        title={isMine ? `My role: ${g.title}` : g.title}
        subtitle={g.summary}
      />

      <div className="card page-enter" style={{ marginBottom: '1.1rem', background: `linear-gradient(160deg, var(--card) 40%, ${g.color})` }}>
        <div className="row-between">
          <div className="row">
            <span className="avatar" style={{ background: g.color, color: '#0D1B18', width: 52, height: 52, fontSize: '1.3rem' }}>{g.letter}</span>
            <div>
              <h2 style={{ fontSize: '1.5rem' }}>{g.title}</h2>
              <span className="muted small">{g.duties.length} main areas of work</span>
            </div>
          </div>
          {isAdmin && (
            <div className="callout info" style={{ padding: '.6rem .9rem' }}>
              <KeyRound size={18} />
              <span className="small">
                {g.member}: <b>{g.email}</b><br />Password: <b>{passwordFor(g.email)}</b>
              </span>
            </div>
          )}
        </div>
      </div>

      <div className="grid c2 stagger" style={{ marginBottom: '1.1rem' }}>
        {g.duties.map((d) => {
          // On another role's page the admin still sees the duty, but the button is for that role
          const allowed = can(user.role, d.module, 'view');
          return (
            <div key={d.title} className="card">
              <div className="card-head">
                <h3>{d.title}</h3>
                {allowed ? (
                  <Link to={d.link} className="btn sm">Open <ArrowRight size={15} /></Link>
                ) : (
                  <span className="badge neutral"><Lock size={12} /> {g.title} only</span>
                )}
              </div>
              <div className="stack" style={{ gap: '.45rem' }}>
                {d.items.map((it) => (
                  <span key={it} className="row" style={{ gap: '.5rem', alignItems: 'flex-start', flexWrap: 'nowrap' }}>
                    <CheckCircle2 size={17} color="var(--ok)" style={{ flex: 'none', marginTop: 2 }} />
                    {it}
                  </span>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      <div className="card page-enter">
        <h3 style={{ marginBottom: '.8rem' }}>Not allowed for this role</h3>
        <div className="stack" style={{ gap: '.45rem' }}>
          {g.cannot.map((c) => (
            <span key={c} className="row" style={{ gap: '.5rem' }}>
              <Ban size={16} color="var(--bad)" /> {c}
            </span>
          ))}
        </div>
        <p className="muted small" style={{ marginTop: '1rem' }}>The server blocks these actions too (HTTP 403), even if someone types the URL directly.</p>
      </div>
    </div>
  );
}
