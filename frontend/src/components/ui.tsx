import { ReactNode, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { ArrowLeft, Inbox, X } from 'lucide-react';
import { label } from '../lib/format';

/* ---------------- status badge (colour + shape) ---------------- */
const TONE: Record<string, 'ok' | 'info' | 'warn' | 'bad' | 'neutral'> = {
  available: 'ok', delivered: 'ok', approved: 'ok', completed: 'ok', valid: 'ok', active: 'ok', low: 'neutral',
  on_trip: 'info', in_transit: 'info', assigned: 'info', scheduled: 'info', in_progress: 'info', medium: 'info',
  maintenance: 'warn', pending: 'warn', delayed: 'warn', requested: 'warn', expiring: 'warn', off_duty: 'neutral', minor: 'warn',
  cancelled: 'bad', rejected: 'bad', failed: 'bad', expired: 'bad', high: 'bad', major: 'bad', critical: 'bad', inactive: 'neutral',
};

export function StatusBadge({ status, text }: { status: string; text?: string }) {
  const tone = TONE[status] ?? 'neutral';
  const live = status === 'in_transit' || status === 'in_progress';
  return (
    <span className={`badge ${tone} ${live ? 'live' : ''}`}>
      <i />
      {text ?? label(status)}
    </span>
  );
}

/* ---------------- page header ---------------- */
export function PageHeader({ title, subtitle, actions, back }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode; back?: { to: string; label: string } }) {
  return (
    <div className="page-head page-enter">
      <div>
        {back && (
          <Link to={back.to} className="crumb">
            <ArrowLeft size={15} /> {back.label}
          </Link>
        )}
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {actions && <div className="row no-print">{actions}</div>}
    </div>
  );
}

/* ---------------- stat card with count-up ---------------- */
export function useCountUp(target: number, ms = 900) {
  const [v, setV] = useState(0);
  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / ms);
      setV(target * (1 - Math.pow(1 - p, 3)));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return v;
}

export function StatCard({ icon, value, label: lbl, sub, format, tone }: { icon: ReactNode; value: number; label: string; sub?: ReactNode; format?: (v: number) => string; tone?: string }) {
  const v = useCountUp(value);
  return (
    <div className="card stat">
      <div className="ico" style={tone ? { background: `var(--${tone}-bg)`, color: `var(--${tone})` } : undefined}>{icon}</div>
      <div className="val">{format ? format(v) : Math.round(v).toLocaleString('en-PK')}</div>
      <div className="lbl">{lbl}</div>
      {sub && <div className="sub">{sub}</div>}
    </div>
  );
}

/* ---------------- skeleton + empty ---------------- */
export function Skeleton({ rows = 5, height = 14 }: { rows?: number; height?: number }) {
  return (
    <div className="stack" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }).map((_, i) => (
        <span key={i} className="skel" style={{ height, width: `${90 - (i % 3) * 15}%` }} />
      ))}
    </div>
  );
}

export function EmptyState({ title, text, action, icon }: { title: string; text?: string; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="empty">
      <div className="ill">{icon ?? <Inbox size={28} />}</div>
      <b>{title}</b>
      {text && <p>{text}</p>}
      {action && <div style={{ marginTop: '1rem' }}>{action}</div>}
    </div>
  );
}

/* ---------------- modal ---------------- */
export function Modal({ open, title, onClose, children, footer, size }: { open: boolean; title: ReactNode; onClose: () => void; children: ReactNode; footer?: ReactNode; size?: 'sm' | 'lg' }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    setTimeout(() => ref.current?.querySelector<HTMLElement>('input, select, textarea, button')?.focus(), 50);
    return () => {
      removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);
  if (!open) return null;
  return createPortal(
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal ${size ?? ''}`} role="dialog" aria-modal="true" ref={ref}>
        <div className="modal-head">
          <h3>{title}</h3>
          <button className="btn plain icon" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

export function ConfirmDialog({ open, title, text, confirmText = 'Delete', danger = true, busy, onConfirm, onClose, children }: {
  open: boolean; title: string; text: ReactNode; confirmText?: string; danger?: boolean; busy?: boolean; onConfirm: () => void; onClose: () => void; children?: ReactNode;
}) {
  return (
    <Modal
      open={open}
      title={title}
      onClose={onClose}
      size="sm"
      footer={
        <>
          <button className="btn ghost" onClick={onClose}>Cancel</button>
          <button className={`btn ${danger ? 'danger' : ''}`} onClick={onConfirm} disabled={busy}>
            {busy && <span className="spin" />} {confirmText}
          </button>
        </>
      }
    >
      <p className="muted">{text}</p>
      {children}
    </Modal>
  );
}

export function Spinner() {
  return <span className="spin" style={{ width: 16, height: 16, border: '2px solid currentColor', borderRightColor: 'transparent', borderRadius: '50%', display: 'inline-block', animation: 'spin .7s linear infinite' }} />;
}
