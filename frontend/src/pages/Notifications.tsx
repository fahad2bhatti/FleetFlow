import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { BellRing, CheckCheck, Play, Trash2 } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../store';
import { deleteNotification, fetchNotifications, markAllRead, markRead } from '../store/appSlices';
import { EmptyState, PageHeader, Skeleton } from '../components/ui';
import { api } from '../lib/api';
import { label, timeAgo } from '../lib/format';

export default function Notifications() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { items, unread, loading } = useAppSelector((s) => s.notifications);
  const role = useAppSelector((s) => s.auth.user?.role);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  useEffect(() => {
    dispatch(fetchNotifications({ limit: 100, isRead: filter === 'unread' ? 'false' : undefined }));
  }, [dispatch, filter]);

  async function runAlerts() {
    const r = await api.post('/alerts/run');
    toast.success(`Alert job created ${r.data.data.created} new notifications`);
    dispatch(fetchNotifications({ limit: 100 }));
  }

  return (
    <div>
      <PageHeader
        title="Notifications"
        subtitle={`${unread} unread. Expiry and service alerts are created every morning by a scheduled job.`}
        actions={
          <>
            {(role === 'super_admin' || role === 'fleet_manager') && <button className="btn ghost" onClick={runAlerts}><Play size={16} /> Run alert job now</button>}
            <button className="btn" onClick={() => dispatch(markAllRead())} disabled={!unread}><CheckCheck size={17} /> Mark all read</button>
          </>
        }
      />
      <div className="row" style={{ marginBottom: '1rem' }}>
        <button className={`chip-filter ${filter === 'all' ? 'on' : ''}`} onClick={() => setFilter('all')}>All</button>
        <button className={`chip-filter ${filter === 'unread' ? 'on' : ''}`} onClick={() => setFilter('unread')}>Unread</button>
      </div>
      <div className="card page-enter" style={{ padding: 0, overflow: 'hidden' }}>
        {loading && !items.length ? (
          <div style={{ padding: '1.2rem' }}><Skeleton rows={6} /></div>
        ) : items.length === 0 ? (
          <EmptyState title="No notifications" text="You’re all caught up." icon={<BellRing size={26} />} />
        ) : (
          items.map((n, i) => (
            <div key={n.id} className={`notif ${n.isRead ? 'read' : ''}`} style={{ animation: `pin .4s var(--ease) ${i * 30}ms both` }}>
              <span className="dot" />
              <div style={{ flex: 1 }} onClick={() => { dispatch(markRead(n.id)); if (n.link) navigate(n.link); }}>
                <b>{n.title}</b>
                <span>{n.message}</span>
                <div className="muted" style={{ fontSize: '.75rem', marginTop: '.2rem' }}>{label(n.type)} · {timeAgo(n.createdAt)}</div>
              </div>
              <button className="btn plain icon" aria-label="Delete" onClick={() => dispatch(deleteNotification(n.id))}><Trash2 size={16} /></button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
