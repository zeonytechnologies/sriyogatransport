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
  BarChart3,
  UserCog,
} from 'lucide-react';
import { BrandLogo } from './components/BrandLogo';
import { getSupabaseClient, isSupabaseConfigured } from './lib/supabase';
import { isBackupOverdue } from './lib/calculations';
import { getBrowserLastBackupAt } from './lib/backup';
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
import { ReportsPage } from './pages/ReportsPage';
import { UserManagementPage } from './pages/UserManagementPage';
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
  | 'reports'
  | 'masters'
  | 'users'
  | 'settings';

const PAGE_TITLES: Record<PageId, string> = {
  dashboard: 'Dashboard',
  'loading-advice': 'Loading Advice',
  'commission-bill': 'Commission Bill',
  payments: 'Payments Ledger',
  receipts: 'Receipt Tracking (5-Day Rule)',
  'trip-register': 'Trip Register',
  reports: 'Reports & Analytics',
  masters: 'Parties, Vehicles & Drivers',
  users: 'User Management',
  settings: 'Settings, Backup & Sequences',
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
  const [printLayout, setPrintLayout] = useState<
    'a5' | 'a4-2up' | 'a4-2up-portrait'
  >('a4-2up-portrait');
  const [secondPrintId, setSecondPrintId] = useState<string>('same');
  const [recentAdvicesForPrint, setRecentAdvicesForPrint] = useState<LoadingAdvice[]>([]);
  const [recentBillsForPrint, setRecentBillsForPrint] = useState<CommissionBill[]>([]);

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
    } else {
      const browserLast = getBrowserLastBackupAt();
      setLastBackupAt(browserLast);
      setBackupRequired(isBackupOverdue(browserLast, 7));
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

  const openPrintPreview = async (
    target:
      | { type: 'advice'; data: LoadingAdvice }
      | { type: 'bill'; data: CommissionBill }
  ) => {
    setPrintTarget(target);
    setSecondPrintId('same');
    if (isSupabaseConfigured) {
      try {
        const supabase = getSupabaseClient();
        if (target.type === 'bill') {
          const { data } = await supabase
            .from('commission_bills')
            .select('*')
            .order('bill_no', { ascending: false })
            .limit(50);
          if (data) setRecentBillsForPrint(data as CommissionBill[]);
        } else {
          const { data } = await supabase
            .from('loading_advices')
            .select('*')
            .order('advice_no', { ascending: false })
            .limit(50);
          if (data) setRecentAdvicesForPrint(data as LoadingAdvice[]);
        }
      } catch {
        // Fallback to duplicate-only if offline
      }
    }
  };

  const handlePrintNow = async () => {
    if (window.electronAPI) {
      await window.electronAPI.printA5(printLayout);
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
        {
          id: 'reports',
          label: 'Reports & Analytics',
          icon: <BarChart3 className="w-5 h-5" />,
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
        ...(role === 'admin'
          ? [
              {
                id: 'users' as PageId,
                label: 'User Management',
                icon: <UserCog className="w-5 h-5" />,
              },
            ]
          : []),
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
                onPrintAdvice={(a) => openPrintPreview({ type: 'advice', data: a })}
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
                onPrintBill={(b) => openPrintPreview({ type: 'bill', data: b })}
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
            {page === 'reports' && (
              <ReportsPage onNetworkError={setNetworkError} />
            )}
            {page === 'masters' && (
              <MastersPage role={role} onNetworkError={setNetworkError} />
            )}
            {page === 'users' && (
              <UserManagementPage
                role={role}
                currentUserId={profile?.id ?? null}
                onNetworkError={setNetworkError}
              />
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

      {/* Print Preview Modal */}
      {printTarget && (() => {
        const secondAdvice =
          printTarget.type === 'advice'
            ? secondPrintId === 'same'
              ? printTarget.data
              : recentAdvicesForPrint.find((a) => a.id === secondPrintId) ??
                printTarget.data
            : null;
        const secondBill =
          printTarget.type === 'bill'
            ? secondPrintId === 'same'
              ? printTarget.data
              : recentBillsForPrint.find((b) => b.id === secondPrintId) ??
                printTarget.data
            : null;

        const is2Up = printLayout !== 'a5';
        const pageSizeCss =
          printLayout === 'a4-2up'
            ? 'A4 landscape'
            : printLayout === 'a4-2up-portrait'
              ? 'A4 portrait'
              : 'A5 portrait';

        return (
          <>
            <style>{`
              @media print {
                @page {
                  size: ${pageSizeCss};
                  margin: 0;
                }
              }
            `}</style>

            <div className="no-print fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4 overflow-y-auto">
              <div
                className={`bg-slate-200 rounded-xl shadow-2xl w-full overflow-hidden max-h-[95vh] flex flex-col ${
                  printLayout === 'a4-2up'
                    ? 'max-w-6xl'
                    : printLayout === 'a4-2up-portrait'
                      ? 'max-w-4xl'
                      : 'max-w-2xl'
                }`}
              >
                <div className="bg-navy-900 text-white px-5 py-3 flex flex-wrap items-center justify-between gap-3 shrink-0">
                  <span className="font-bold text-lg">
                    Print Preview —{' '}
                    {printTarget.type === 'advice'
                      ? `Loading Advice #${printTarget.data.advice_no}`
                      : `Commission Bill #${printTarget.data.bill_no}`}
                  </span>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <div className="inline-flex rounded-lg bg-navy-800 p-0.5 text-xs sm:text-sm">
                      <button
                        type="button"
                        onClick={() => setPrintLayout('a4-2up-portrait')}
                        className={`px-2.5 py-1 rounded-md font-bold ${
                          printLayout === 'a4-2up-portrait'
                            ? 'bg-white text-navy-900'
                            : 'text-navy-200 hover:text-white'
                        }`}
                      >
                        2 on 1 A4 (Top/Bottom)
                      </button>
                      <button
                        type="button"
                        onClick={() => setPrintLayout('a4-2up')}
                        className={`px-2.5 py-1 rounded-md font-bold ${
                          printLayout === 'a4-2up'
                            ? 'bg-white text-navy-900'
                            : 'text-navy-200 hover:text-white'
                        }`}
                      >
                        2 on 1 A4 (Side/Side)
                      </button>
                      <button
                        type="button"
                        onClick={() => setPrintLayout('a5')}
                        className={`px-2.5 py-1 rounded-md font-bold ${
                          printLayout === 'a5'
                            ? 'bg-white text-navy-900'
                            : 'text-navy-200 hover:text-white'
                        }`}
                      >
                        1 Bill (A5)
                      </button>
                    </div>

                    {is2Up && (
                      <select
                        value={secondPrintId}
                        onChange={(e) => setSecondPrintId(e.target.value)}
                        className="bg-white text-navy-950 rounded-lg px-3 py-1.5 text-sm font-bold outline-none"
                        title="Select 2nd bill"
                      >
                        <option value="same">
                          2nd: Duplicate (Same #
                          {printTarget.type === 'advice'
                            ? printTarget.data.advice_no
                            : printTarget.data.bill_no}
                          )
                        </option>
                        {printTarget.type === 'bill'
                          ? recentBillsForPrint
                              .filter((b) => b.id !== printTarget.data.id)
                              .map((b) => (
                                <option key={b.id} value={b.id}>
                                  2nd: Bill #{b.bill_no} ({b.truck_no})
                                </option>
                              ))
                          : recentAdvicesForPrint
                              .filter((a) => a.id !== printTarget.data.id)
                              .map((a) => (
                                <option key={a.id} value={a.id}>
                                  2nd: Memo #{a.advice_no} ({a.vehicle_no})
                                </option>
                              ))}
                      </select>
                    )}

                    <button
                      onClick={handlePrintNow}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-1.5 rounded-lg font-bold flex items-center gap-1.5"
                    >
                      <Printer className="w-4 h-4" />
                      Print
                    </button>
                    <button
                      onClick={() => setPrintTarget(null)}
                      className="bg-navy-800 hover:bg-navy-700 p-1.5 rounded-lg"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                </div>

                <div className="p-6 overflow-auto flex justify-center">
                  {printLayout === 'a4-2up-portrait' ? (
                    <div className="bg-white shadow-lg w-[204mm] shrink-0 p-[4mm] flex flex-col justify-between min-h-[285mm]">
                      <div className="border-b border-dashed border-slate-400 pb-3">
                        {printTarget.type === 'advice' ? (
                          <LoadingAdviceA5Print
                            advice={printTarget.data}
                            settings={settings}
                            compact
                          />
                        ) : (
                          <CommissionBillA5Print
                            bill={printTarget.data}
                            settings={settings}
                            compact
                          />
                        )}
                      </div>
                      <div className="pt-3">
                        {printTarget.type === 'advice' && secondAdvice ? (
                          <LoadingAdviceA5Print
                            advice={secondAdvice}
                            settings={settings}
                            compact
                          />
                        ) : (
                          secondBill && (
                            <CommissionBillA5Print
                              bill={secondBill}
                              settings={settings}
                              compact
                            />
                          )
                        )}
                      </div>
                    </div>
                  ) : printLayout === 'a4-2up' ? (
                    <div className="bg-white shadow-lg grid grid-cols-2 w-[289mm] shrink-0 p-[4mm]">
                      <div className="border-r border-dashed border-slate-400 pr-2 flex justify-center items-start">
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
                      <div className="pl-2 flex justify-center items-start">
                        {printTarget.type === 'advice' && secondAdvice ? (
                          <LoadingAdviceA5Print
                            advice={secondAdvice}
                            settings={settings}
                          />
                        ) : (
                          secondBill && (
                            <CommissionBillA5Print
                              bill={secondBill}
                              settings={settings}
                            />
                          )
                        )}
                      </div>
                    </div>
                  ) : (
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
                  )}
                </div>
              </div>
            </div>

            {/* Actual Print Target */}
            <div className="print-only p-[5mm]">
              {printLayout === 'a4-2up-portrait' ? (
                <div className="w-[200mm] mx-auto flex flex-col justify-between h-[285mm]">
                  <div className="border-b border-dashed border-slate-400 pb-2 flex-1 flex items-start">
                    {printTarget.type === 'advice' ? (
                      <LoadingAdviceA5Print
                        advice={printTarget.data}
                        settings={settings}
                        compact
                      />
                    ) : (
                      <CommissionBillA5Print
                        bill={printTarget.data}
                        settings={settings}
                        compact
                      />
                    )}
                  </div>
                  <div className="pt-2 flex-1 flex items-start">
                    {printTarget.type === 'advice' && secondAdvice ? (
                      <LoadingAdviceA5Print
                        advice={secondAdvice}
                        settings={settings}
                        compact
                      />
                    ) : (
                      secondBill && (
                        <CommissionBillA5Print
                          bill={secondBill}
                          settings={settings}
                          compact
                        />
                      )
                    )}
                  </div>
                </div>
              ) : printLayout === 'a4-2up' ? (
                <div className="grid grid-cols-2 w-[287mm] mx-auto">
                  <div className="border-r border-dashed border-slate-400 pr-2 flex justify-center items-start">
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
                  <div className="pl-2 flex justify-center items-start">
                    {printTarget.type === 'advice' && secondAdvice ? (
                      <LoadingAdviceA5Print
                        advice={secondAdvice}
                        settings={settings}
                      />
                    ) : (
                      secondBill && (
                        <CommissionBillA5Print
                          bill={secondBill}
                          settings={settings}
                        />
                      )
                    )}
                  </div>
                </div>
              ) : printTarget.type === 'advice' ? (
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
          </>
        );
      })()}
    </>
  );
};
