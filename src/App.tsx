import React, { useEffect, useState } from 'react';
import {
  LayoutDashboard,
  FileText,
  Receipt,
  IndianRupee,
  Clock,
  BookOpen,
  Users,
  Settings as SettingsIcon,
  LogOut,
  Printer,
  X,
  Plus,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { BrandLogo } from './components/BrandLogo';
import { getSupabaseClient, isSupabaseConfigured } from './lib/supabase';
import { isBackupOverdue } from './lib/calculations';
import { OfflineBanner } from './components/OfflineBanner';
import { WeeklyBackupModal } from './components/WeeklyBackupModal';
import {
  CommissionBillA5Print,
  LoadingAdviceA5Print,
} from './components/A5PrintViews';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { LoadingAdvicePage } from './pages/LoadingAdvicePage';
import { CommissionBillPage } from './pages/CommissionBillPage';
import { PaymentsPage } from './pages/PaymentsPage';
import { ReceiptsPage } from './pages/ReceiptsPage';
import { TripRegisterPage } from './pages/TripRegisterPage';
import { MastersPage } from './pages/MastersPage';
import { SettingsPage } from './pages/SettingsPage';
import type {
  CommissionBill,
  LoadingAdvice,
  Profile,
  Settings,
} from './types/database';

type PageId =
  | 'dashboard'
  | 'loading-advice'
  | 'commission-bill'
  | 'payments'
  | 'receipts'
  | 'trip-register'
  | 'masters'
  | 'settings';

const PAGE_TITLES: Record<PageId, string> = {
  dashboard: 'Dashboard',
  'loading-advice': 'Loading Advice',
  'commission-bill': 'Commission Bill',
  payments: 'Payments Ledger',
  receipts: 'Receipt Tracking (5-Day Rule)',
  'trip-register': 'Trip Register',
  masters: 'Parties, Vehicles & Drivers',
  settings: 'Settings, Backup & Users',
};

export const App: React.FC = () => {
  const [authChecked, setAuthChecked] = useState(false);
  const [loggedIn, setLoggedIn] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [settings, setSettings] = useState<Settings | null>(null);

  const [isOnline, setIsOnline] = useState(() => navigator.onLine);
  const [networkError, setNetworkError] = useState<string | null>(null);

  const [lastBackupAt, setLastBackupAt] = useState<string | null>(null);
  const [backupRequired, setBackupRequired] = useState(false);

  const [page, setPage] = useState<PageId>('dashboard');
  const [prefillAdvice, setPrefillAdvice] = useState<LoadingAdvice | null>(null);

  const [printTarget, setPrintTarget] = useState<
    | { type: 'advice'; data: LoadingAdvice }
    | { type: 'bill'; data: CommissionBill }
    | null
  >(null);

  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true);
      setNetworkError(null);
    };
    const onOffline = () => setIsOnline(false);

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const loadSessionContext = async () => {
    if (!isSupabaseConfigured) {
      setAuthChecked(true);
      setLoggedIn(false);
      return;
    }

    const supabase = getSupabaseClient();
    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (!session) {
      setLoggedIn(false);
      setProfile(null);
      setAuthChecked(true);
      return;
    }

    setLoggedIn(true);

    const [profRes, setRes] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', session.user.id).single(),
      supabase.from('settings').select('*').eq('id', 1).single(),
    ]);

    if (profRes.data) setProfile(profRes.data as Profile);
    if (setRes.data) setSettings(setRes.data as Settings);

    if (window.electronAPI) {
      const meta = await window.electronAPI.getLastBackup();
      setLastBackupAt(meta.lastBackupAt);
      setBackupRequired(isBackupOverdue(meta.lastBackupAt, 7));
    }

    setAuthChecked(true);
  };

  useEffect(() => {
    loadSessionContext();
  }, []);

  const handleSignOut = async () => {
    if (isSupabaseConfigured) {
      await getSupabaseClient().auth.signOut();
    }
    setLoggedIn(false);
    setProfile(null);
    setBackupRequired(false);
  };

  const handlePrintNow = async () => {
    if (window.electronAPI) {
      await window.electronAPI.printA5();
    } else {
      window.print();
    }
  };

  if (!authChecked) {
    return (
      <div className="min-h-screen bg-navy-950 text-white flex items-center justify-center text-xl font-bold">
        Loading Sri Yoga Transport...
      </div>
    );
  }

  if (!loggedIn) {
    return <LoginPage onLoginSuccess={loadSessionContext} />;
  }

  const role = profile?.role ?? 'staff';

  const navGroups: {
    group: string;
    items: { id: PageId; label: string; icon: React.ReactNode }[];
  }[] = [
    {
      group: 'Operations',
      items: [
        {
          id: 'dashboard',
          label: 'Dashboard',
          icon: <LayoutDashboard className="w-5 h-5" />,
        },
        {
          id: 'loading-advice',
          label: 'Loading Advice',
          icon: <FileText className="w-5 h-5" />,
        },
        {
          id: 'commission-bill',
          label: 'Commission Bill',
          icon: <Receipt className="w-5 h-5" />,
        },
        {
          id: 'trip-register',
          label: 'Trip Register',
          icon: <BookOpen className="w-5 h-5" />,
        },
      ],
    },
    {
      group: 'Accounts',
      items: [
        {
          id: 'payments',
          label: 'Payments',
          icon: <IndianRupee className="w-5 h-5" />,
        },
        {
          id: 'receipts',
          label: 'Receipt Tracking',
          icon: <Clock className="w-5 h-5" />,
        },
      ],
    },
    {
      group: 'System',
      items: [
        {
          id: 'masters',
          label: 'Parties / Vehicles',
          icon: <Users className="w-5 h-5" />,
        },
        {
          id: 'settings',
          label: 'Settings & Backup',
          icon: <SettingsIcon className="w-5 h-5" />,
        },
      ],
    },
  ];

  return (
    <>
      {backupRequired && (
        <WeeklyBackupModal
          lastBackupAt={lastBackupAt}
          onBackupComplete={(res) => {
            setLastBackupAt(res.timestamp);
            setBackupRequired(false);
          }}
        />
      )}

      {/* Main App Shell */}
      <div className="no-print min-h-screen flex bg-slate-50">
        {/* Light White & Navy Sidebar */}
        <aside className="w-64 bg-white text-navy-950 flex flex-col shrink-0 border-r border-slate-200 shadow-sm">
          <div className="px-4 py-4 border-b border-slate-200 flex items-center justify-center bg-white">
            <BrandLogo className="w-44 h-20" />
          </div>

          <nav className="flex-1 px-3 py-4 space-y-5 overflow-y-auto">
            {navGroups.map((g) => (
              <div key={g.group}>
                <div className="px-3 mb-1.5 text-[11px] font-bold uppercase tracking-widest text-slate-400">
                  {g.group}
                </div>
                <div className="space-y-1">
                  {g.items.map((item) => {
                    const active = page === item.id;
                    return (
                      <button
                        key={item.id}
                        onClick={() => setPage(item.id)}
                        className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-base font-bold transition ${
                          active
                            ? 'bg-navy-50 text-navy-900 border-l-4 border-navy-800 shadow-sm'
                            : 'text-slate-600 hover:bg-slate-100 hover:text-navy-950'
                        }`}
                      >
                        {item.icon}
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>

          <div className="p-4 border-t border-slate-200 bg-slate-50 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="font-bold text-sm truncate text-navy-950">
                  {profile?.full_name || profile?.email}
                </div>
                <div className="text-xs text-slate-500 truncate">
                  {profile?.email}
                </div>
              </div>
              <span className="shrink-0 text-[11px] uppercase tracking-wider bg-navy-100 text-navy-900 px-2 py-0.5 rounded font-extrabold">
                {role}
              </span>
            </div>
            <button
              onClick={handleSignOut}
              className="w-full flex items-center justify-center gap-2 bg-white hover:bg-slate-100 border border-slate-300 text-navy-900 py-2 rounded-lg font-bold text-sm transition"
            >
              <LogOut className="w-4 h-4" />
              Sign Out
            </button>
          </div>
        </aside>

        {/* Main Column */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Top Header Bar */}
          <header className="bg-white border-b border-slate-200 px-6 py-3.5 flex flex-wrap items-center justify-between gap-4 shadow-sm">
            <div className="flex items-center gap-3">
              <h2 className="text-xl font-extrabold text-navy-950">
                {PAGE_TITLES[page]}
              </h2>
              {isOnline && !networkError ? (
                <span className="inline-flex items-center gap-1.5 text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 px-2.5 py-1 rounded-full">
                  <Wifi className="w-3.5 h-3.5" />
                  Online
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-xs font-bold bg-red-50 text-red-800 border border-red-200 px-2.5 py-1 rounded-full">
                  <WifiOff className="w-3.5 h-3.5" />
                  Offline
                </span>
              )}
            </div>

            <div className="flex items-center gap-2.5">
              <button
                onClick={() => setPage('loading-advice')}
                className="bg-navy-900 hover:bg-navy-800 text-white px-3.5 py-2 rounded-lg text-sm font-bold flex items-center gap-1.5 shadow-sm"
              >
                <Plus className="w-4 h-4" />
                Loading Advice
              </button>
              <button
                onClick={() => setPage('commission-bill')}
                className="bg-white hover:bg-slate-50 text-navy-900 border-2 border-navy-900 px-3.5 py-1.5 rounded-lg text-sm font-bold flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                Commission Bill
              </button>
            </div>
          </header>

          <OfflineBanner isOnline={isOnline} connectionError={networkError} />

          <main className="flex-1 p-6 overflow-y-auto">
            {page === 'dashboard' && (
              <DashboardPage
                settings={settings}
                lastBackupAt={lastBackupAt}
                onNavigate={(p) => setPage(p as PageId)}
                onNetworkError={setNetworkError}
              />
            )}
            {page === 'loading-advice' && (
              <LoadingAdvicePage
                role={role}
                settings={settings}
                onPrintAdvice={(a) => setPrintTarget({ type: 'advice', data: a })}
                onCreateBillFromAdvice={(a) => {
                  setPrefillAdvice(a);
                  setPage('commission-bill');
                }}
                onNetworkError={setNetworkError}
              />
            )}
            {page === 'commission-bill' && (
              <CommissionBillPage
                role={role}
                settings={settings}
                prefillAdvice={prefillAdvice}
                onClearPrefill={() => setPrefillAdvice(null)}
                onPrintBill={(b) => setPrintTarget({ type: 'bill', data: b })}
                onNetworkError={setNetworkError}
              />
            )}
            {page === 'payments' && (
              <PaymentsPage
                role={role}
                settings={settings}
                onNetworkError={setNetworkError}
              />
            )}
            {page === 'receipts' && (
              <ReceiptsPage
                role={role}
                settings={settings}
                onNetworkError={setNetworkError}
              />
            )}
            {page === 'trip-register' && (
              <TripRegisterPage onNetworkError={setNetworkError} />
            )}
            {page === 'masters' && (
              <MastersPage role={role} onNetworkError={setNetworkError} />
            )}
            {page === 'settings' && (
              <SettingsPage
                role={role}
                settings={settings}
                lastBackupAt={lastBackupAt}
                onSettingsUpdated={loadSessionContext}
                onBackupDone={(res) => setLastBackupAt(res.timestamp)}
              />
            )}
          </main>
        </div>
      </div>

      {/* A5 Print Preview Modal */}
      {printTarget && (
        <div className="no-print fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-slate-200 rounded-xl shadow-2xl max-w-2xl w-full overflow-hidden">
            <div className="bg-navy-900 text-white px-5 py-3 flex items-center justify-between">
              <span className="font-bold text-lg">
                A5 Print Preview —{' '}
                {printTarget.type === 'advice'
                  ? `Loading Advice #${printTarget.data.advice_no}`
                  : `Commission Bill #${printTarget.data.bill_no}`}
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={handlePrintNow}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-1.5 rounded-lg font-bold flex items-center gap-1.5"
                >
                  <Printer className="w-4 h-4" />
                  Print A5
                </button>
                <button
                  onClick={() => setPrintTarget(null)}
                  className="bg-navy-800 hover:bg-navy-700 p-1.5 rounded-lg"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="p-6 flex justify-center">
              <div className="shadow-lg">
                {printTarget.type === 'advice' ? (
                  <LoadingAdviceA5Print
                    advice={printTarget.data}
                    settings={settings}
                  />
                ) : (
                  <CommissionBillA5Print
                    bill={printTarget.data}
                    settings={settings}
                  />
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Actual A5 Print Target */}
      {printTarget && (
        <div className="print-only">
          {printTarget.type === 'advice' ? (
            <LoadingAdviceA5Print
              advice={printTarget.data}
              settings={settings}
            />
          ) : (
            <CommissionBillA5Print
              bill={printTarget.data}
              settings={settings}
            />
          )}
        </div>
      )}
    </>
  );
};
