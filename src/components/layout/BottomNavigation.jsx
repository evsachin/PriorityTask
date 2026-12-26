import { NavLink, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  ListTodo,
  CalendarCheck2,
  Settings,
} from 'lucide-react';

const MOBILE_NAV = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/priority', label: 'Tasks', icon: ListTodo },
  { to: '/checklist', label: 'Checklist', icon: CalendarCheck2, matchPrefix: '/history' },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export function BottomNavigation() {
  const { pathname } = useLocation();

  return (
    <nav
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 bottom-nav-safe"
      style={{
        backgroundColor: 'var(--bg-sidebar)',
        borderTop: '1px solid var(--border-subtle)',
        boxShadow: '0 -4px 16px rgba(0, 0, 0, 0.12)',
      }}
      aria-label="Mobile navigation"
    >
      <div className="grid grid-cols-4 h-16 max-w-lg mx-auto">
        {MOBILE_NAV.map(({ to, label, icon: Icon, end, matchPrefix }) => {
          const isMatched =
            (end ? pathname === to : pathname.startsWith(to)) ||
            (matchPrefix && pathname.startsWith(matchPrefix));

          return (
            <NavLink
              key={to}
              to={to}
              end={end}
              className="flex flex-col items-center justify-center gap-1 min-w-0 px-1 transition-colors"
              style={{
                color: isMatched ? 'var(--unimportant-accent)' : 'var(--text-muted)',
              }}
            >
              <span
                className="flex items-center justify-center w-10 h-7 rounded-full transition-colors"
                style={{
                  backgroundColor: isMatched ? 'var(--unimportant-soft)' : 'transparent',
                }}
              >
                <Icon className="h-[19px] w-[19px]" strokeWidth={isMatched ? 2.25 : 1.9} />
              </span>
              <span
                className={`text-[11px] leading-none truncate ${
                  isMatched ? 'font-semibold' : 'font-medium'
                }`}
              >
                {label}
              </span>
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}
