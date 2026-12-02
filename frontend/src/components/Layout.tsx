import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { Layers, LayoutDashboard, FolderKanban, CheckSquare, Settings, LogOut, Menu, X } from 'lucide-react';
import { useAuth } from '../AuthContext';

const NAV_ITEMS = [
  { to: '/',         label: 'Dashboard', icon: LayoutDashboard, exact: true  },
  { to: '/projects', label: 'Projects',  icon: FolderKanban,   exact: false },
  { to: '/pending',  label: 'Tasks',     icon: CheckSquare,    exact: false },
  { to: '/settings', label: 'Settings',  icon: Settings,       exact: false },
];

const SidebarContent = ({ onClose }: { onClose?: () => void }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
    onClose?.();
  };

  const initials = user?.name
    ?.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2) ?? '?';

  return (
    <>
      {/* Logo */}
      <div className="sidebar-brand">
        <div className="brand-lockup">
          <div className="brand-icon"><Layers size={17} color="#fff" /></div>
          <div>
            <div className="sidebar-brand-name">TaskFlow</div>
            <div className="sidebar-brand-caption">PROJECT WORKSPACE</div>
          </div>
        </div>
        {onClose && (
          <button className="btn btn-ghost btn-sm" onClick={onClose} style={{ padding: 6 }}>
            <X size={16} />
          </button>
        )}
      </div>

      {/* Section label */}
      <div className="sidebar-section-label">
        Workspace
      </div>

      {/* Nav items */}
      <nav style={{ flex: 1, padding: '0 8px' }}>
        {NAV_ITEMS.map(item => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.exact}
            onClick={onClose}
            className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
          >
            <item.icon size={14} strokeWidth={2.2} />
            {item.label}
          </NavLink>
        ))}
      </nav>

      {/* User footer */}
      <div className="sidebar-footer">
        <div className="sidebar-user">
          <div className="avatar">{initials}</div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="sidebar-user-name">
              {user?.name}
            </div>
            <div className="sidebar-user-email">
              {user?.email}
            </div>
          </div>
        </div>
        <button
          onClick={handleLogout}
          className="btn btn-secondary btn-sm"
          style={{ width: '100%', justifyContent: 'center', gap: 7 }}
        >
          <LogOut size={13} strokeWidth={2.5} /> Sign Out
        </button>
      </div>
    </>
  );
};

const Layout = ({ children }: { children: React.ReactNode }) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  return (
    <div className="app-shell">
      <aside className="sidebar"><SidebarContent /></aside>

      {mobileOpen && (
        <>
          <div className="sidebar-overlay" onClick={() => setMobileOpen(false)} />
          <aside className="sidebar-drawer">
            <SidebarContent onClose={() => setMobileOpen(false)} />
          </aside>
        </>
      )}

      <div className="main-content">
        <header className="topbar">
          <button className="btn btn-ghost btn-sm" onClick={() => setMobileOpen(true)} style={{ padding: 7 }} aria-label="Open navigation menu">
            <Menu size={18} />
          </button>
          <div className="topbar-brand">
            <div className="brand-icon"><Layers size={15} color="#fff" /></div>
            <span>TaskFlow</span>
          </div>
          <div className="topbar-context">
            <span className="topbar-context-dot" />
            Project workspace
          </div>
        </header>

        <main className="page-body">
          <div className="page-max">{children}</div>
        </main>
      </div>
    </div>
  );
};

export default Layout;