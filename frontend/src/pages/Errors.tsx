import { Link } from 'react-router-dom';

export function NotFound() {
  return (
    <div className="center-page page-enter">
      <div>
        <div className="big-num">404</div>
        <h2 style={{ marginTop: '.6rem' }}>This road doesn’t exist.</h2>
        <p className="muted" style={{ margin: '.6rem 0 1.4rem' }}>The page you opened was moved or never existed.</p>
        <Link className="btn" to="/dashboard">Back to dashboard</Link>
      </div>
    </div>
  );
}

export function Unauthorized() {
  return (
    <div className="center-page page-enter">
      <div>
        <div className="big-num">403</div>
        <h2 style={{ marginTop: '.6rem' }}>Not allowed for your role.</h2>
        <p className="muted" style={{ margin: '.6rem 0 1.4rem' }}>Ask a Super Admin if you need access to this page.</p>
        <Link className="btn" to="/dashboard">Go to my dashboard</Link>
      </div>
    </div>
  );
}
