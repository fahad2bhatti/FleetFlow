import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  BadgeCheck, Bell, Building2, CarFront, ClipboardList, FileBarChart, Fuel, LayoutDashboard, LogOut, Menu, Moon, Package, Receipt,
  ShieldCheck, Siren, Sun, Tags, Truck, UserCircle, Users, Wrench, Store, ScrollText, UserPlus, Inbox, Home,
} from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../store';
import { fetchMe, logout } from '../store/authSlice';
import { fetchNotifications, fetchUnread, markAllRead, markRead, setSidebar, toggleTheme } from '../store/appSlices';
import { Action, can, homePath, Module, ROLE_LABEL } from '../lib/permissions';
import { timeAgo } from '../lib/format';
import { Brand } from './Logo';

interface NavItem {
  to: string;
  label: string;
  icon: typeof Truck;
  module: Module;
  action?: Action;
  driverLabel?: string;
}

const NAV: { group: string; items: NavItem[] }[] = [
  { group: 'Join the company', items: [{ to: '/apply', label: 'Apply for a post', icon: UserPlus, module: 'applications', action: 'create' }] },
  {
    group: 'Overview',
    items: [
      { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, module: 'dashboard' },
      { to: '/roles', label: 'My role', icon: BadgeCheck, module: 'dashboard' },
    ],
  },
  {
    group: 'Dispatch',
    items: [
      { to: '/trips', label: 'Trips', icon: ClipboardList, module: 'trips', driverLabel: 'My trips' },
      { to: '/deliveries', label: 'Deliveries', icon: Package, module: 'deliveries', driverLabel: 'My deliveries' },
    ],
  },
  {
    group: 'Fleet',
    items: [
      { to: '/vehicles', label: 'Vehicles', icon: Truck, module: 'vehicles' },
      { to: '/drivers', label: 'Drivers', icon: CarFront, module: 'drivers' },
      { to: '/vehicle-types', label: 'Vehicle types', icon: Tags, module: 'vehicleTypes' },
      { to: '/accidents', label: 'Accidents', icon: Siren, module: 'accidents' },
    ],
  },
  {
    group: 'Money',
    items: [
      { to: '/expenses', label: 'Expenses', icon: Receipt, module: 'expenses', driverLabel: 'My expenses' },
      { to: '/fuel-logs', label: 'Fuel logs', icon: Fuel, module: 'fuelLogs' },
      { to: '/suppliers', label: 'Suppliers', icon: Store, module: 'suppliers' },
    ],
  },
  { group: 'Workshop', items: [{ to: '/maintenance', label: 'Maintenance', icon: Wrench, module: 'maintenance', driverLabel: 'Repair requests' }] },
  { group: 'Insights', items: [{ to: '/reports', label: 'Reports', icon: FileBarChart, module: 'reports' }] },
  {
    group: 'Admin',
    items: [
      { to: '/applications', label: 'Applications', icon: Inbox, module: 'applications' },
      { to: '/users', label: 'Users & roles', icon: Users, module: 'users' },
      { to: '/companies', label: 'Companies', icon: Building2, module: 'companies' },
      { to: '/audit-logs', label: 'Audit logs', icon: ScrollText, module: 'auditLogs' },
    ],
  },
];

function NotificationBell() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { items, unread } = useAppSelector((s) => s.notifications);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    dispatch(fetchUnread());
    const t = setInterval(() => dispatch(fetchUnread()), 60_000); // light polling for new alerts
    return () => clearInterval(t);
  }, [dispatch]);

  useEffect(() => {
    if (open) dispatch(fetchNotifications({ limit: 8 }));
    const close = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    addEventListener('mousedown', close);
    return () => removeEventListener('mousedown', close);
  }, [open, dispatch]);

  return (
    <div className="bell" ref={ref} style={{ position: 'relative' }}>
      <button className="btn plain icon" aria-label={`Notifications (${unread} unread)`} onClick={() => setOpen((v) => !v)}>
        <Bell size={19} />
        {unread > 0 && <span className="count" key={unread}>{unread > 99 ? '99+' : unread}</span>}
      </button>
      {open && (
        <div className="pop">
          <div className="pop-head">
            <b>Notifications</b>
            <button className="btn plain sm" onClick={() => dispatch(markAllRead())} disabled={!unread}>Mark all read</button>
          </div>
          <div className="pop-list">
            {items.length === 0 && <p className="muted small" style={{ padding: '1.2rem' }}>You’re all caught up.</p>}
            {items.map((n) => (
              <div
                key={n.id}
                className={`notif ${n.isRead ? 'read' : ''}`}
                onClick={() => {
                  dispatch(markRead(n.id));
                  setOpen(false);
                  if (n.link) navigate(n.link);
                }}
              >
                <span className="dot" />
                <div>
                  <b>{n.title}</b>
                  <span>{n.message}</span>
                  <div className="muted" style={{ fontSize: '.75rem', marginTop: '.2rem' }}>{timeAgo(n.createdAt)}</div>
                </div>
              </div>
            ))}
          </div>
          <div style={{ padding: '.6rem', textAlign: 'center' }}>
            <Link to="/notifications" className="btn plain sm" onClick={() => setOpen(false)}>See all</Link>
          </div>
        </div>
      )}
    </div>
  );
}

export function AppLayout() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const user = useAppSelector((s) => s.auth.user);
  const theme = useAppSelector((s) => s.ui.theme);
  const open = useAppSelector((s) => s.ui.sidebarOpen);

  // refresh the role from the server (an admin may have approved an application)
  useEffect(() => {
    dispatch(fetchMe());
  }, [dispatch]);

  // close the mobile menu after navigating
  useEffect(() => {
    dispatch(setSidebar(false));
  }, [location.pathname, dispatch]);

  const initials = (user?.name ?? '?').split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase();
  let delay = 0;

  return (
    <div className="app">
      <aside className={`sidebar ${open ? 'open' : ''}`} aria-label="Main menu">
        {/* Clicking the logo or "Main website" opens the public landing page (still logged in) */}
        <Brand to="/" />
        <Link to="/" className="nav-link" style={{ marginBottom: '.2rem' }}>
          <Home size={18} />
          Main website
        </Link>
        {NAV.map((g) => {
          const items = g.items.filter((i) => can(user?.role, i.module, i.action ?? 'view'));
          if (!items.length) return null;
          return (
            <div key={g.group}>
              <div className="nav-group">{g.group}</div>
              {items.map((i) => (
                <NavLink key={i.to} to={i.to} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} style={{ animationDelay: `${(delay += 30)}ms` }}>
                  <i.icon size={18} />
                  {i.to === '/roles' && user?.role === 'super_admin' ? 'Role guides' : user?.role === 'driver' && i.driverLabel ? i.driverLabel : i.label}
                </NavLink>
              ))}
            </div>
          );
        })}
        <Link to="/profile" className="me" style={{ textDecoration: 'none' }}>
          <span className="avatar">{initials}</span>
          <span style={{ minWidth: 0 }}>
            <b style={{ display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{user?.name}</b>
            <span className="muted small">{user ? ROLE_LABEL[user.role] : ''}</span>
          </span>
        </Link>
      </aside>
      <div className={`scrim ${open ? 'open' : ''}`} onClick={() => dispatch(setSidebar(false))} />

      <div className="main">
        <header className="topbar">
          <button className="btn plain icon menu-btn" aria-label="Open menu" onClick={() => dispatch(setSidebar(true))}>
            <Menu size={20} />
          </button>
          <span className="muted small" style={{ display: 'inline-flex', alignItems: 'center', gap: '.4rem' }}>
            <ShieldCheck size={16} color="var(--green)" /> {user?.company?.name ?? 'FleetFlow'}
          </span>
          <div className="grow" />
          <button className="btn plain icon" aria-label="Toggle dark mode" onClick={() => dispatch(toggleTheme())}>
            {theme === 'dark' ? <Sun size={19} /> : <Moon size={19} />}
          </button>
          <NotificationBell />
          <Link to="/profile" className="btn plain icon" aria-label="Profile">
            <UserCircle size={20} />
          </Link>
          <button
            className="btn plain icon"
            aria-label="Log out"
            title="Log out"
            onClick={() => {
              dispatch(logout());
              navigate('/login');
            }}
          >
            <LogOut size={19} />
          </button>
        </header>
        <main className="content" key={location.pathname}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
