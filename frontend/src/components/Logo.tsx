import { Link } from 'react-router-dom';

export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg viewBox="0 0 28 28" width={size} height={size} aria-hidden="true">
      <rect width="28" height="28" rx="8" fill="#1F8A52" />
      <path d="M8 20V9h12M8 14.5h9" stroke="#fff" strokeWidth="2.8" fill="none" strokeLinecap="square" />
      <circle cx="20.5" cy="19.5" r="2.4" fill="#FFB020" />
    </svg>
  );
}

export function Brand({ to = '/' }: { to?: string }) {
  return (
    <Link className="brand" to={to} aria-label="FleetFlow home">
      <LogoMark />
      FleetFlow
    </Link>
  );
}
