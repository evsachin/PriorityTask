import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  ListTodo,
  CalendarCheck2,
  History,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  LogOut,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useApp } from '../../context/AppContext';
import { ThemeToggle } from '../common/ThemeToggle';

const NAV_ITEMS = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/priority', label: 'Priority Tasks', icon: ListTodo },
  { to: '/checklist', label: 'Daily Checklist', icon: CalendarCheck2 },
  { to: '/history', label: 'History', icon: History },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export function Sidebar() {
  const { user, signOut, authActionLoading } = useAuth();
  const { settings, toggleSidebarCollapsed, priorityStats, checklist } = useApp();
  const collapsed = Boolean(settings.sidebarCollapsed);

  const displayName =
    user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    user?.email?.split('@')[0] ||
    'Account';
  const avatarUrl = user?.user_metadata?.avatar_url || user?.user_metadata?.picture || '';
  const initial = displayName.charAt(0).toUpperCase();

  const pendingPriority =
    priorityStats.importantRemaining + priorityStats.unimportantRemaining;

  return (
    <aside
      className={`hidden md:flex flex-col shrink-0 sticky top-0 h-[100dvh] transition-[width] duration-200 ease-out select-none ${
        collapsed ? 'w-[72px]' : 'w-[244px]'
      }`}
      style={{
        backgroundColor: 'var(--bg-sidebar)',
        borderRight: '1px solid var(--border-subtle)',
      }}
      aria-label="Primary navigation"
    >
      {/* Brand header */}
      <div
        className={`flex items-center h-16 px-3.5 shrink-0 ${
          collapsed ? 'justify-center' : 'justify-between'
        }`}
        style={{ borderBottom: '1px solid var(--divider-subtle)' }}
      >
        <NavLink
          to="/"
          className="flex items-center gap-2.5 min-w-0 no-underline"
          title="FocusFlow"
        >
          <img
            src="/icon.svg"
            alt="FocusFlow logo"
            className="h-8 w-8 rounded-lg shrink-0"
          />
          {!collapsed && (
            <span
              className="text-[1.05rem] font-bold tracking-tight truncate"
              style={{ color: 'var(--text-primary)' }}
            >
              FocusFlow
            </span>
          )}
        </NavLink>

        {!collapsed && (
          <button
            type="button"
            onClick={toggleSidebarCollapsed}
            className="ff-icon-btn h-8 w-8 shrink-0"
            aria-label="Collapse sidebar"
            title="Collapse sidebar"
          >
            <PanelLeftClose className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 flex flex-col gap-1 p-2.5 overflow-y-auto">
        {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            title={collapsed ? label : undefined}
            className={({ isActive }) =>
              `group flex items-center rounded-[10px] text-sm font-medium transition-colors ${
                collapsed ? 'justify-center h-11 w-full px-0' : 'gap-3 px-3 py-2.5'
              } ${isActive ? '' : 'hover:bg-[var(--icon-hover-bg)]'}`
            }
            style={({ isActive }) => ({
              backgroundColor: isActive ? 'var(--nav-active-bg)' : 'transparent',
              color: isActive ? 'var(--text-primary)' : 'var(--text-secondary)',
            })}
          >
            {({ isActive }) => (
              <>
                <Icon
                  className="h-[18px] w-[18px] shrink-0"
                  style={{
                    color: isActive ? 'var(--unimportant-accent)' : 'currentColor',
                  }}
                />
                {!collapsed && (
                  <>
                    <span className="truncate flex-1">{label}</span>
                    {to === '/priority' && pendingPriority > 0 && (
                      <span
                        className="text-[11px] font-semibold px-1.5 py-0.5 rounded-full tabular-nums"
                        style={{
                          backgroundColor: 'var(--important-soft)',
                          color: 'var(--important-accent)',
                        }}
                      >
                        {pendingPriority}
                      </span>
                    )}
                    {to === '/checklist' && checklist.todayStats.total > 0 && (
                      <span
                        className="text-[11px] font-semibold px-1.5 py-0.5 rounded-full tabular-nums"
                        style={{
                          backgroundColor: 'var(--pill-bg)',
                          color: 'var(--text-secondary)',
                          border: '1px solid var(--pill-border)',
                        }}
                      >
                        {checklist.todayStats.percentage}%
                      </span>
                    )}
                  </>
                )}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      {/* Bottom controls */}
      <div
        className={`p-2.5 flex flex-col gap-2 shrink-0 ${
          collapsed ? 'items-center' : ''
        }`}
        style={{ borderTop: '1px solid var(--divider-subtle)' }}
      >
        {user && (
          <div
            className={`flex items-center rounded-[10px] ${
              collapsed ? 'flex-col gap-2 py-1' : 'gap-2.5 px-2 py-1.5'
            }`}
          >
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={displayName}
                className="h-7 w-7 rounded-full shrink-0 object-cover"
                referrerPolicy="no-referrer"
              />
            ) : (
              <span
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold"
                style={{
                  backgroundColor: 'var(--unimportant-soft)',
                  color: 'var(--unimportant-accent)',
                }}
              >
                {initial}
              </span>
            )}
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <p
                  className="text-xs font-medium truncate"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {displayName}
                </p>
                {user.email && (
                  <p
                    className="text-[11px] truncate"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    {user.email}
                  </p>
                )}
              </div>
            )}
            <button
              type="button"
              onClick={signOut}
              disabled={authActionLoading}
              className="ff-icon-btn h-8 w-8 shrink-0 disabled:opacity-50"
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        )}
        <ThemeToggle showLabel={!collapsed} className={collapsed ? 'w-10 h-10 !p-0' : 'w-full py-2'} />
        {collapsed && (
          <button
            type="button"
            onClick={toggleSidebarCollapsed}
            className="ff-icon-btn h-10 w-10"
            aria-label="Expand sidebar"
            title="Expand sidebar"
          >
            <PanelLeftOpen className="h-4 w-4" />
          </button>
        )}
      </div>
    </aside>
  );
}
