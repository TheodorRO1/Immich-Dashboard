import { NavLink, Route, Routes, useLocation } from 'react-router-dom';
import {
  Boxes,
  Cpu,
  HardDrive,
  Images,
  LayoutDashboard,
  RefreshCw,
  Settings2,
  LogOut,
} from 'lucide-react';
import { api } from '../api';
import { useDashboard } from '../context/DashboardContext';
import { Wordmark } from './Logo';
import { ErrorNote, StatusDot } from './ui';
import { relativeTime } from '../lib/format';
import { Overview } from '../pages/Overview';
import { Services } from '../pages/Services';
import { Storage } from '../pages/Storage';
import { System } from '../pages/System';
import { Immich } from '../pages/Immich';
import { Settings } from '../pages/Settings';

const navigation = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/services', label: 'Services', icon: Boxes, end: false },
  { to: '/storage', label: 'Storage', icon: HardDrive, end: false },
  { to: '/system', label: 'System', icon: Cpu, end: false },
  { to: '/immich', label: 'Immich', icon: Images, end: false },
  { to: '/settings', label: 'Settings', icon: Settings2, end: false },
];

function Sidebar() {
  const { snapshot } = useDashboard();
  return (
    <aside className="sidebar">
      <div className="sidebar__brand"><Wordmark /></div>
      <div className="sidebar__label">WORKSPACE</div>
      <nav className="sidebar__nav">
        {navigation.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end} className={({ isActive }) => `nav-item ${isActive ? 'nav-item--active' : ''}`}>
            <Icon size={18} strokeWidth={1.9} />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
      <div className="sidebar__bottom">
        <div className="sidebar__server">
          <StatusDot status={snapshot?.server.status === 'online' ? 'online' : 'offline'} pulse />
          <div>
            <strong>{snapshot?.server.hostname || 'Connecting…'}</strong>
            <span>{snapshot?.server.status === 'online' ? 'Server online' : 'Server offline'}</span>
          </div>
        </div>
        <button
          className="sidebar__signout"
          onClick={() => void api.logout().finally(() => window.location.reload())}
        >
          <LogOut size={16} /> Sign out
        </button>
      </div>
    </aside>
  );
}

function BottomNav() {
  return (
    <nav className="bottom-nav" aria-label="Primary navigation">
      {navigation.map(({ to, label, icon: Icon, end }) => (
        <NavLink key={to} to={to} end={end} className={({ isActive }) => `bottom-nav__item ${isActive ? 'bottom-nav__item--active' : ''}`}>
          <Icon size={19} strokeWidth={1.9} />
          <span>{label}</span>
        </NavLink>
      ))}
    </nav>
  );
}

function LoadingState() {
  return (
    <div className="loading-state">
      <div className="loading-state__spinner" />
      <strong>Connecting to your server</strong>
      <span>Collecting real-time statistics…</span>
    </div>
  );
}

export function AppShell() {
  const location = useLocation();
  const { snapshot, loading, error, refreshing, refresh, lastUpdated } = useDashboard();
  const current = navigation.find((item) => item.to === location.pathname) || navigation[0];

  return (
    <div className="app-shell">
      <Sidebar />
      <div className="app-main">
        <header className="topbar">
          <div className="topbar__title">
            <span className="topbar__eyebrow">DASHBOARD / {current.label.toUpperCase()}</span>
            <h2>{current.label}</h2>
          </div>
          <div className="topbar__actions">
            <div className="live-chip">
              <StatusDot status={snapshot?.server.status === 'online' ? 'online' : 'offline'} pulse />
              <span>{snapshot?.server.status === 'online' ? 'Live' : 'Offline'}</span>
            </div>
            <div className="topbar__updated">
              <span>Updated {relativeTime(new Date(lastUpdated || Date.now()).toISOString())}</span>
            </div>
            <button className="icon-button" onClick={() => void refresh()} disabled={refreshing} aria-label="Refresh statistics" title="Refresh now">
              <RefreshCw size={18} className={refreshing ? 'spin' : ''} />
            </button>
            <div className="avatar" title="Administrator">A</div>
          </div>
        </header>

        <main className="content">
          {error && <ErrorNote message={error} />}
          {loading && !snapshot ? (
            <LoadingState />
          ) : !snapshot ? (
            <div className="unavailable"><strong>No statistics available</strong><span>Use Refresh to retry once the backend is reachable.</span></div>
          ) : (
            <Routes>
            <Route path="/" element={<Overview />} />
            <Route path="/services" element={<Services />} />
            <Route path="/storage" element={<Storage />} />
            <Route path="/system" element={<System />} />
            <Route path="/immich" element={<Immich />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="*" element={<Overview />} />
            </Routes>
          )}
        </main>
      </div>
      <BottomNav />
    </div>
  );
}
