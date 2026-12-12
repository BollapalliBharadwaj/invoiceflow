import React, { useState, useEffect } from 'react';
import { Navigate, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Files,
  UsersRound,
  Blocks,
  Settings2,
  LogOut,
  Menu,
  X,
  PanelTop,
} from 'lucide-react';
import { useAuth } from '../context/Auth';
import { Brand, Load } from '../components/UI';
const links = [
  ['/dashboard', 'Overview', LayoutDashboard],
  ['/invoices', 'Invoices', Files],
  ['/clients', 'Clients', UsersRound],
  ['/integrations', 'Integrations', Blocks],
  ['/settings', 'Settings', Settings2],
];
export default function Workspace() {
  const { user, loading, error, retry, logout } = useAuth(),
    [open, setOpen] = useState(false),
    loc = useLocation();
  useEffect(() => {
    setOpen(false);
  }, [loc.pathname]);
  if (loading || error) return <Load state={{ loading, error, reload: retry }} />;
  if (!user) return <Navigate to="/login" replace state={{ from: loc.pathname + loc.search }} />;
  return (
    <div className="workspace">
      <div className="mobile-bar">
        <Brand to="/dashboard" />
        <button className="icon-btn" aria-label="Open navigation" onClick={() => setOpen(true)}>
          <Menu />
        </button>
      </div>
      {open && <button className="scrim" aria-label="Close navigation" onClick={() => setOpen(false)} />}
      <aside className={'sidebar ' + (open ? 'open' : '')}>
        <div className="side-logo">
          <Brand to="/dashboard" />
          <button
            className="mobile-close icon-btn"
            aria-label="Close navigation"
            onClick={() => setOpen(false)}
          >
            <X />
          </button>
        </div>
        <div className="workspace-name">
          <PanelTop size={18} />
          <span>{user.business_name || user.name}</span>
        </div>
        <div className="nav-label">Workspace</div>
        <nav>
          {links.map(([to, label, Icon]) => (
            <NavLink key={to} to={to}>
              <Icon size={19} />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="side-user">
          <span className="avatar">{user.name.slice(0, 1).toUpperCase()}</span>
          <div>
            <strong>{user.name}</strong>
            <small>{user.email}</small>
          </div>
          <button className="icon-btn" aria-label="Log out" title="Log out" onClick={logout}>
            <LogOut size={17} />
          </button>
        </div>
      </aside>
      <main className="workspace-main">
        <Outlet />
      </main>
    </div>
  );
}
