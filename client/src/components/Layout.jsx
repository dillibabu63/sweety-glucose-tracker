import { NavLink, useNavigate } from 'react-router-dom';
import { Activity, Droplets, ListOrdered, LogOut, Stethoscope } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

export function Layout({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate('/login');
  }

  const navLinkClass = ({ isActive }) =>
    `inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition ${
      isActive
        ? 'bg-teal-50 text-teal-700'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    }`;

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-6">
            <NavLink to="/" className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-600 text-white shadow-sm">
                <Droplets className="h-5 w-5" />
              </div>
              <div className="leading-tight">
                <span className="block text-base font-bold tracking-tight text-slate-900">
                  Sweety
                </span>
                <span className="hidden text-[11px] font-medium text-slate-500 sm:block">
                  Glucose Tracker
                </span>
              </div>
            </NavLink>

            <nav className="flex items-center gap-1" aria-label="Primary">
              {user?.role === 'doctor' ? (
                <NavLink to="/doctor" className={navLinkClass}>
                  <Stethoscope className="h-4 w-4" />
                  <span>Patients</span>
                </NavLink>
              ) : (
                <>
                  <NavLink to="/" end className={navLinkClass}>
                    <Activity className="h-4 w-4" />
                    <span>Dashboard</span>
                  </NavLink>
                  <NavLink to="/readings" className={navLinkClass}>
                    <ListOrdered className="h-4 w-4" />
                    <span>History</span>
                  </NavLink>
                </>
              )}
            </nav>
          </div>

          <div className="flex items-center gap-3">
            {user && (
              <div className="hidden text-right sm:block">
                <p className="text-sm font-medium text-slate-800">
                  {user.name}{' '}
                  {user.role === 'doctor' && (
                    <span className="ml-1 rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold uppercase text-indigo-700 ring-1 ring-indigo-200">
                      Doctor
                    </span>
                  )}
                </p>
                <p className="text-xs text-slate-500">{user.email}</p>
              </div>
            )}
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 hover:text-slate-900"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Log out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">{children}</main>
    </div>
  );
}
