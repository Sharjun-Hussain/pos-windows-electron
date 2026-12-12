import React from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  ShoppingCart,
  Receipt,
  FileText,
  RotateCcw,
  Truck,
  WifiOff,
  LogOut,
  ClipboardList,
} from 'lucide-react';
import { useAuthStore, signOut } from '@/shims/next-auth';

const navItems = [
  { to: '/pos', label: 'POS', icon: ShoppingCart },
  { to: '/sales', label: 'Sales', icon: Receipt, end: true },
  { to: '/sales/invoices', label: 'Invoices', icon: FileText },
  { to: '/sales/orders', label: 'Orders', icon: ClipboardList },
  { to: '/sales/returns', label: 'Returns', icon: RotateCcw },
  { to: '/sales/deliveries', label: 'Deliveries', icon: Truck },
  { to: '/sales/offline', label: 'Offline Sync', icon: WifiOff },
];

export default function DesktopShell() {
  const user = useAuthStore((s) => s.user);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-[#0f0f11]">
      <header className="h-12 border-b border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 flex items-center justify-between shrink-0">
        <nav className="flex items-center gap-1 overflow-x-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition ${
                    isActive
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800'
                  }`
                }
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </NavLink>
            );
          })}
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          {user && (
            <span className="text-xs text-slate-500 dark:text-zinc-400 hidden sm:inline">
              {user.name || user.email}
            </span>
          )}
          <button
            onClick={() => signOut()}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 transition"
            title="Sign Out"
          >
            <LogOut className="w-3.5 h-3.5" />
            Logout
          </button>
        </div>
      </header>

      <main className="flex-1 min-h-0">
        <Outlet />
      </main>
    </div>
  );
}

