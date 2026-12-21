import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  AlertCircle,
  Trash2,
  ArrowUpRight,
  ArrowDownLeft,
  Search,
  X,
  IndianRupee,
  Clock,
  Check,
} from 'lucide-react';
import { getSupabaseClient, isNetworkError } from '../lib/supabase';
import { formatINR, isReceiptOverdue, round2 } from '../lib/calculations';
import { handleEnterToNextField } from '../lib/enterNavigation';
import type {
  CommissionBill,
  LoadingAdvice,
  LorryPaymentStage,
  Payment,
  PaymentDirection,
  PaymentMode,
  Settings,
  UserRole,
} from '../types/database';

interface PaymentsPageProps {
  role: UserRole;
  settings: Settings | null;
  onNetworkError: (msg: string | null) => void;
}

interface PaymentModalState {
  direction: PaymentDirection;
  lorryStage: LorryPaymentStage | null;
  bill?: CommissionBill;
  advice?: LoadingAdvice;
  maxPending: number;
  payeeLabel: string;
  vehicleNo: string;
}

export const PaymentsPage: React.FC<PaymentsPageProps> = ({
  role,
  settings,
  onNetworkError,
}) => {
  const overdueDays = settings?.receipt_overdue_days ?? 5;
  const [tab, setTab] = useState<PaymentDirection>('to_lorry');
  const [showSettled, setShowSettled] = useState(false);
  const [vehicleFilter, setVehicleFilter] = useState('');
  const [search, setSearch] = useState('');
  const [historyFilter, setHistoryFilter] = useState<'all' | PaymentDirection>('all');

  const [bills, setBills] = useState<CommissionBill[]>([]);
  const [advices, setAdvices] = useState<LoadingAdvice[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);

  const [modal, setModal] = useState<PaymentModalState | null>(null);
  const [paymentDate, setPaymentDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [amount, setAmount] = useState('');
  const [mode, setMode] = useState<PaymentMode>('cash');
  const [refNo, setRefNo] = useState('');
  const [notes, setNotes] = useState('');

  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadData = async () => {
    try {
      const supabase = getSupabaseClient();
      const [cbRes, laRes, pRes] = await Promise.all([
        supabase
          .from('commission_bills')
          .select('*')
          .order('bill_no', { ascending: false }),
        supabase
          .from('loading_advices')
          .select('*')
          .order('advice_no', { ascending: false }),
        supabase
          .from('payments')
          .select('*')
          .order('payment_date', { ascending: false })
          .order('created_at', { ascending: false }),
      ]);

      if (cbRes.error) throw cbRes.error;
      if (laRes.error) throw laRes.error;
      if (pRes.error) throw pRes.error;

      onNetworkError(null);
      setBills((cbRes.data ?? []) as CommissionBill[]);
      setAdvices((laRes.data ?? []) as LoadingAdvice[]);
      setPayments((pRes.data ?? []) as Payment[]);
    } catch (err) {
      if (isNetworkError(err)) {
        onNetworkError('Unable to load payments — internet may be down');
      }
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const getBillStats = (bill: CommissionBill) => {
    const billPayments = payments.filter(
      (p) => p.direction === 'to_lorry' && p.commission_bill_id === bill.id
    );
    const advPaid = billPayments
      .filter((p) => p.lorry_payment_stage === 'total_advance')
      .reduce((s, p) => s + Number(p.amount), 0);
    const balPaid = billPayments
      .filter((p) => p.lorry_payment_stage === 'balance')
      .reduce((s, p) => s + Number(p.amount), 0);

    const advDue = round2(Number(bill.total_advance || 0));
    const advDiff = round2(advDue - advPaid);
    const advPending = advDiff > 0.01 ? advDiff : 0;

    const isForfeited = bill.receipt_status === 'forfeited_by_admin';
    const balDue = isForfeited ? 0 : round2(Number(bill.balance || 0));
    const balDiff = round2(balDue - balPaid);
    const balPending = balDiff > 0.01 ? balDiff : 0;

    return { advDue, advPaid, advPending, balDue, balPaid, balPending, isForfeited };
  };

  const getAdviceStats = (advice: LoadingAdvice) => {
    const advPayments = payments.filter(
      (p) =>
        p.direction === 'from_company' && p.loading_advice_id === advice.id
    );
    const paid = round2(
      advPayments.reduce((s, p) => s + Number(p.amount), 0)
    );
    const totalDue = round2(Number(advice.total || 0));
    const diff = round2(totalDue - paid);
    const pending = diff > 0.01 ? diff : 0;
    return { totalDue, paid, pending };
  };

  const kpis = useMemo(() => {
    let advPendingTotal = 0;
    let balPendingTotal = 0;
    for (const b of bills) {
      const s = getBillStats(b);
      advPendingTotal += s.advPending;
      balPendingTotal += s.balPending;
    }

    let companyPendingTotal = 0;
    for (const a of advices) {
      companyPendingTotal += getAdviceStats(a).pending;
    }

    const today = new Date().toISOString().slice(0, 10);
    const todayPayments = payments.filter((p) => p.payment_date === today);
    const todayTotal = todayPayments.reduce((s, p) => s + Number(p.amount), 0);

    return {
      advPendingTotal,
      balPendingTotal,
      companyPendingTotal,
      todayCount: todayPayments.length,
      todayTotal,
    };
  }, [bills, advices, payments]);

  const openPayModal = (state: PaymentModalState) => {
    setSavedMsg(null);
    setErrorMsg(null);
    setModal(state);
    setPaymentDate(new Date().toISOString().slice(0, 10));
    setAmount(String(state.maxPending));
    setMode('cash');
    setRefNo('');
    setNotes('');
  };

  const handleSubmitPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modal) return;
    setErrorMsg(null);
    setSavedMsg(null);

    if (!navigator.onLine) {
      setErrorMsg(
        'Internet is down! Payment NOT saved. Your typed details are kept.'
      );
      onNetworkError('No internet connection');
      return;
    }

    const numAmount = parseFloat(amount);
    if (!paymentDate || Number.isNaN(numAmount) || numAmount <= 0) {
      setErrorMsg('Please enter a valid amount greater than 0.');
      return;
    }

    setSaving(true);
    try {
      const supabase = getSupabaseClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      const payload = {
        payment_date: paymentDate,
        direction: modal.direction,
        lorry_payment_stage: modal.lorryStage,
        commission_bill_id: modal.bill?.id ?? null,
        loading_advice_id: modal.advice?.id ?? null,
        party_id: modal.advice?.party_id ?? null,
        party_or_payee_name: modal.payeeLabel,
        vehicle_no: modal.vehicleNo,
        amount: numAmount,
        payment_mode: mode,
        reference_no: refNo.trim(),
        notes: notes.trim(),
        created_by: user?.id ?? null,
      };

      const { data, error } = await supabase
        .from('payments')
        .insert(payload)
        .select()
        .single();

      if (error) throw error;
      if (!data) throw new Error('Supabase did not confirm payment save.');

      onNetworkError(null);
      setPayments((prev) => [data as Payment, ...prev]);
      setSavedMsg(
        `Confirmed: ₹${formatINR(numAmount)} recorded for ${modal.payeeLabel}.`
      );
      setModal(null);
      await loadData();
    } catch (err) {
      if (isNetworkError(err)) {
        onNetworkError('Save failed — internet connection lost');
      }
      setErrorMsg(
        err instanceof Error ? `NOT SAVED: ${err.message}` : 'NOT SAVED'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (p: Payment) => {
    if (role !== 'admin') return;
    if (!window.confirm(`Delete payment of ₹${formatINR(p.amount)}?`)) return;
    try {
      const supabase = getSupabaseClient();
      const { error } = await supabase.from('payments').delete().eq('id', p.id);
      if (error) throw error;
      await loadData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Delete failed');
    }
  };

  const vehicleOptions = useMemo(() => {
    const set = new Set<string>();
    bills.forEach((b) => b.truck_no && set.add(b.truck_no.toUpperCase()));
    advices.forEach((a) => a.vehicle_no && set.add(a.vehicle_no.toUpperCase()));
    return Array.from(set).sort();
  }, [bills, advices]);

  const q = search.trim().toLowerCase();

  const visibleBills = bills.filter((b) => {
    const s = getBillStats(b);
    const hasPending = s.advPending > 0 || s.balPending > 0;
    if (!showSettled && !hasPending) return false;
    if (vehicleFilter && b.truck_no.toUpperCase() !== vehicleFilter)
      return false;
    if (!q) return true;
    return (
      String(b.bill_no).includes(q) ||
      b.truck_no.toLowerCase().includes(q) ||
      b.from_location.toLowerCase().includes(q) ||
      b.to_location.toLowerCase().includes(q) ||
      b.driver_mobile.toLowerCase().includes(q)
    );
  });

  const visibleAdvices = advices.filter((a) => {
    const s = getAdviceStats(a);
    if (!showSettled && s.pending <= 0) return false;
    if (vehicleFilter && a.vehicle_no.toUpperCase() !== vehicleFilter)
      return false;
    if (!q) return true;
    return (
      String(a.advice_no).includes(q) ||
      a.ms_name.toLowerCase().includes(q) ||
      a.vehicle_no.toLowerCase().includes(q) ||
      a.from_location.toLowerCase().includes(q) ||
      a.to_location.toLowerCase().includes(q)
    );
  });

  const visibleHistory = payments.filter((p) => {
    if (historyFilter !== 'all' && p.direction !== historyFilter) return false;
    if (vehicleFilter && p.vehicle_no.toUpperCase() !== vehicleFilter)
      return false;
    if (!q) return true;
    return (
      p.party_or_payee_name.toLowerCase().includes(q) ||
      p.vehicle_no.toLowerCase().includes(q) ||
      p.reference_no.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
            1. Lorry Total Advance Pending
          </div>
          <div className="text-2xl font-extrabold text-amber-700 mt-1">
            ₹{formatINR(kpis.advPendingTotal)}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            Pay to driver/owner first
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
            2. Lorry Balance Pending
          </div>
          <div className="text-2xl font-extrabold text-red-700 mt-1">
            ₹{formatINR(kpis.balPendingTotal)}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            Pay after receipt arrives
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
            From Company Receivable
          </div>
          <div className="text-2xl font-extrabold text-navy-900 mt-1">
            ₹{formatINR(kpis.companyPendingTotal)}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            Pending from M/s parties
          </div>
        </div>

        <div className="bg-navy-50 border border-navy-200 text-navy-950 rounded-xl p-4 shadow-sm">
          <div className="text-xs font-bold uppercase tracking-wider text-navy-700">
            Today&apos;s Payments
          </div>
          <div className="text-2xl font-extrabold mt-1 text-navy-950">
            ₹{formatINR(kpis.todayTotal)}
          </div>
          <div className="text-xs text-slate-600 mt-1">
            {kpis.todayCount} transaction(s) today
          </div>
        </div>
      </div>

      {savedMsg && (
        <div className="bg-emerald-50 border-2 border-emerald-500 text-emerald-900 px-5 py-3.5 rounded-xl flex items-center gap-3 font-bold text-base">
          <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
          <span>{savedMsg}</span>
        </div>
      )}

      {errorMsg && !modal && (
        <div className="bg-red-50 border-2 border-red-500 text-red-900 px-5 py-3.5 rounded-xl flex items-center gap-3 font-bold text-base">
          <AlertCircle className="w-6 h-6 text-red-600 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Controls Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex rounded-xl bg-navy-100 p-1">
          <button
            type="button"
            onClick={() => setTab('to_lorry')}
            className={`px-5 py-2.5 rounded-lg font-bold text-base flex items-center gap-2 transition ${
              tab === 'to_lorry'
                ? 'bg-navy-900 text-white shadow'
                : 'text-navy-900 hover:bg-navy-200'
            }`}
          >
            <ArrowUpRight className="w-5 h-5" />
            Pay to Lorry
          </button>
          <button
            type="button"
            onClick={() => setTab('from_company')}
            className={`px-5 py-2.5 rounded-lg font-bold text-base flex items-center gap-2 transition ${
              tab === 'from_company'
                ? 'bg-navy-900 text-white shadow'
                : 'text-navy-900 hover:bg-navy-200'
            }`}
          >
            <ArrowDownLeft className="w-5 h-5" />
            Receive from Company
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3 flex-1 justify-end">
          <select
            value={vehicleFilter}
            onChange={(e) => setVehicleFilter(e.target.value)}
            className="border-2 border-slate-200 focus:border-navy-800 rounded-lg px-3 py-2 text-base bg-white font-semibold outline-none"
            title="Filter by Vehicle No"
          >
            <option value="">All Vehicles</option>
            {vehicleOptions.map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </select>

          <div className="relative min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search bill, memo, truck, party..."
              className="w-full border-2 border-slate-200 focus:border-navy-800 rounded-lg pl-9 pr-3 py-2 text-base outline-none"
            />
          </div>

          <label className="inline-flex items-center gap-2 text-sm font-bold text-navy-900 cursor-pointer select-none bg-slate-100 px-3 py-2.5 rounded-lg">
            <input
              type="checkbox"
              checked={showSettled}
              onChange={(e) => setShowSettled(e.target.checked)}
              className="w-4 h-4 accent-navy-900"
            />
            Show Fully Paid
          </label>
        </div>
      </div>

      {/* Main Ledger Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        {tab === 'to_lorry' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-base">
              <thead className="bg-navy-50 text-navy-900 border-b-2 border-navy-200 text-xs uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3.5">Bill &amp; Date</th>
                  <th className="px-4 py-3.5">Truck &amp; Route</th>
                  <th className="px-4 py-3.5">Stage 1: Total Advance</th>
                  <th className="px-4 py-3.5">Stage 2: Balance</th>
                  <th className="px-4 py-3.5">Receipt</th>
                  <th className="px-4 py-3.5 text-right">Quick Pay</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {visibleBills.map((b) => {
                  const s = getBillStats(b);
                  const overdue = isReceiptOverdue(
                    b.bill_date,
                    b.receipt_status,
                    overdueDays
                  );
                  return (
                    <tr key={b.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3.5">
                        <div className="font-extrabold text-red-700">
                          Bill #{b.bill_no}
                        </div>
                        <div className="text-sm text-slate-500">
                          {b.bill_date}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-mono font-bold uppercase text-navy-900">
                          {b.truck_no}
                        </div>
                        <div className="text-sm text-slate-600">
                          {b.from_location} → {b.to_location}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="text-sm text-slate-500">
                          Due: ₹{formatINR(s.advDue)} • Paid: ₹
                          {formatINR(s.advPaid)}
                        </div>
                        {s.advPending > 0 ? (
                          <div className="font-extrabold text-amber-700">
                            Pending: ₹{formatINR(s.advPending)}
                          </div>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                            <Check className="w-3.5 h-3.5" /> Advance Paid
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        {s.isForfeited ? (
                          <span className="text-xs font-bold text-red-700 bg-red-50 px-2 py-1 rounded">
                            Forfeited (5-day rule)
                          </span>
                        ) : (
                          <>
                            <div className="text-sm text-slate-500">
                              Due: ₹{formatINR(s.balDue)} • Paid: ₹
                              {formatINR(s.balPaid)}
                            </div>
                            {s.balPending > 0 ? (
                              <div className="font-extrabold text-red-700">
                                Pending: ₹{formatINR(s.balPending)}
                              </div>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                                <Check className="w-3.5 h-3.5" /> Balance Paid
                              </span>
                            )}
                          </>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        {overdue ? (
                          <span className="inline-flex items-center gap-1 bg-red-100 text-red-800 text-xs font-bold px-2.5 py-1 rounded-full">
                            <Clock className="w-3.5 h-3.5" /> Overdue (&gt;5d)
                          </span>
                        ) : (
                          <span className="text-xs font-bold uppercase px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
                            {b.receipt_status.replace(/_/g, ' ')}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex items-center gap-2">
                          {s.advPending > 0 && (
                            <button
                              onClick={() =>
                                openPayModal({
                                  direction: 'to_lorry',
                                  lorryStage: 'total_advance',
                                  bill: b,
                                  maxPending: s.advPending,
                                  payeeLabel: `Bill #${b.bill_no} (${b.truck_no})`,
                                  vehicleNo: b.truck_no,
                                })
                              }
                              className="bg-amber-600 hover:bg-amber-700 text-white px-3 py-1.5 rounded-lg text-sm font-bold shadow-sm"
                            >
                              Pay Advance
                            </button>
                          )}
                          {s.balPending > 0 && (
                            <button
                              onClick={() =>
                                openPayModal({
                                  direction: 'to_lorry',
                                  lorryStage: 'balance',
                                  bill: b,
                                  maxPending: s.balPending,
                                  payeeLabel: `Bill #${b.bill_no} (${b.truck_no})`,
                                  vehicleNo: b.truck_no,
                                })
                              }
                              className="bg-navy-900 hover:bg-navy-800 text-white px-3 py-1.5 rounded-lg text-sm font-bold shadow-sm"
                            >
                              Pay Balance
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {visibleBills.length === 0 && (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-10 text-center text-slate-500"
                    >
                      No pending lorry payments found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-base">
              <thead className="bg-navy-50 text-navy-900 border-b-2 border-navy-200 text-xs uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3.5">Memo &amp; Date</th>
                  <th className="px-4 py-3.5">M/s (Party)</th>
                  <th className="px-4 py-3.5">Vehicle &amp; Route</th>
                  <th className="px-4 py-3.5 text-right">Total Hire</th>
                  <th className="px-4 py-3.5 text-right">Received</th>
                  <th className="px-4 py-3.5 text-right">Pending</th>
                  <th className="px-4 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {visibleAdvices.map((a) => {
                  const s = getAdviceStats(a);
                  return (
                    <tr key={a.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3.5">
                        <div className="font-extrabold text-red-700">
                          Memo #{a.advice_no}
                        </div>
                        <div className="text-sm text-slate-500">
                          {a.advice_date}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 font-bold text-navy-900">
                        {a.ms_name}
                        {a.place ? (
                          <div className="text-sm font-normal text-slate-500">
                            {a.place}
                          </div>
                        ) : null}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-mono font-bold uppercase">
                          {a.vehicle_no}
                        </div>
                        <div className="text-sm text-slate-600">
                          {a.from_location} → {a.to_location}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-right font-semibold">
                        ₹{formatINR(s.totalDue)}
                      </td>
                      <td className="px-4 py-3.5 text-right text-emerald-700 font-bold">
                        ₹{formatINR(s.paid)}
                      </td>
                      <td className="px-4 py-3.5 text-right font-extrabold text-red-700">
                        ₹{formatINR(s.pending)}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        {s.pending > 0 ? (
                          <button
                            onClick={() =>
                              openPayModal({
                                direction: 'from_company',
                                lorryStage: null,
                                advice: a,
                                maxPending: s.pending,
                                payeeLabel: a.ms_name,
                                vehicleNo: a.vehicle_no,
                              })
                            }
                            className="bg-emerald-700 hover:bg-emerald-800 text-white px-3.5 py-1.5 rounded-lg text-sm font-bold shadow-sm"
                          >
                            Receive Payment
                          </button>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
                            <Check className="w-3.5 h-3.5" /> Received
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {visibleAdvices.length === 0 && (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-4 py-10 text-center text-slate-500"
                    >
                      No pending company receivables found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Payment History */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="bg-navy-50 text-navy-950 border-b border-navy-200 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-bold text-lg">Payment History</h2>
          <div className="inline-flex rounded-lg bg-white border border-slate-200 p-0.5 text-sm">
            {(['all', 'to_lorry', 'from_company'] as const).map((f) => (
              <button
                key={f}
                onClick={() => setHistoryFilter(f)}
                className={`px-3 py-1 rounded-md font-bold ${
                  historyFilter === f
                    ? 'bg-navy-900 text-white'
                    : 'text-slate-600 hover:text-navy-900'
                }`}
              >
                {f === 'all'
                  ? 'All'
                  : f === 'to_lorry'
                    ? 'To Lorry'
                    : 'From Company'}
              </button>
            ))}
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-base">
            <thead className="bg-slate-100 text-navy-900 text-xs uppercase tracking-wider">
              <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Payee / Party</th>
                <th className="px-4 py-3">Vehicle</th>
                <th className="px-4 py-3">Mode</th>
                <th className="px-4 py-3">Ref / Notes</th>
                <th className="px-4 py-3 text-right">Amount</th>
                {role === 'admin' && <th className="px-4 py-3 text-right">Del</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {visibleHistory.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 whitespace-nowrap">{p.payment_date}</td>
                  <td className="px-4 py-3">
                    {p.direction === 'to_lorry' ? (
                      <span className="inline-block bg-amber-100 text-amber-900 text-xs font-bold px-2.5 py-1 rounded-full">
                        Lorry •{' '}
                        {p.lorry_payment_stage === 'total_advance'
                          ? 'Total Advance'
                          : 'Balance'}
                      </span>
                    ) : (
                      <span className="inline-block bg-emerald-100 text-emerald-900 text-xs font-bold px-2.5 py-1 rounded-full">
                        From Company
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 font-semibold">
                    {p.party_or_payee_name}
                  </td>
                  <td className="px-4 py-3 font-mono uppercase">
                    {p.vehicle_no}
                  </td>
                  <td className="px-4 py-3 uppercase text-xs font-bold">
                    {p.payment_mode.replace('_', ' ')}
                  </td>
                  <td className="px-4 py-3 text-slate-600 text-sm">
                    {[p.reference_no, p.notes].filter(Boolean).join(' • ') || '-'}
                  </td>
                  <td className="px-4 py-3 text-right font-extrabold text-navy-900">
                    ₹{formatINR(p.amount)}
                  </td>
                  {role === 'admin' && (
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => handleDelete(p)}
                        className="text-red-700 hover:bg-red-50 p-1.5 rounded"
                        title="Delete (Admin only)"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
              {visibleHistory.length === 0 && (
                <tr>
                  <td
                    colSpan={role === 'admin' ? 8 : 7}
                    className="px-4 py-8 text-center text-slate-500"
                  >
                    No payment history yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Record Payment Modal */}
      {modal && (
        <div className="fixed inset-0 z-50 bg-navy-950/80 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full border border-navy-800 overflow-hidden">
            <div className="bg-navy-900 text-white px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <IndianRupee className="w-6 h-6 text-amber-300" />
                <div>
                  <h3 className="font-bold text-lg">
                    {modal.direction === 'to_lorry'
                      ? modal.lorryStage === 'total_advance'
                        ? 'Pay Lorry — Total Advance'
                        : 'Pay Lorry — Balance'
                      : 'Receive Payment from Company'}
                  </h3>
                  <p className="text-xs text-navy-200">{modal.payeeLabel}</p>
                </div>
              </div>
              <button
                onClick={() => setModal(null)}
                className="p-1 rounded-lg hover:bg-navy-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={handleSubmitPayment}
              onKeyDown={handleEnterToNextField}
              className="p-6 space-y-4"
            >
              <div className="bg-navy-50 border border-navy-200 rounded-lg p-3 flex justify-between items-center">
                <span className="text-sm font-bold text-navy-900">
                  Pending Amount:
                </span>
                <span className="text-lg font-extrabold text-red-700">
                  ₹{formatINR(modal.maxPending)}
                </span>
              </div>

              {errorMsg && (
                <div className="bg-red-50 border border-red-400 text-red-900 px-3 py-2.5 rounded-lg text-sm font-bold">
                  {errorMsg}
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-bold text-navy-900 mb-1">
                    Amount (Rs) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    autoFocus
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full border-2 border-slate-300 focus:border-navy-800 rounded-lg px-3 py-2 text-lg font-extrabold outline-none"
                  />
                  <div className="text-xs text-slate-500 mt-1">
                    Enter smaller amount for part payment
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-bold text-navy-900 mb-1">
                    Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={paymentDate}
                    onChange={(e) => setPaymentDate(e.target.value)}
                    className="w-full border-2 border-slate-300 focus:border-navy-800 rounded-lg px-3 py-2 text-base outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-bold text-navy-900 mb-1">
                    Payment Mode *
                  </label>
                  <select
                    value={mode}
                    onChange={(e) => setMode(e.target.value as PaymentMode)}
                    className="w-full border-2 border-slate-300 focus:border-navy-800 rounded-lg px-3 py-2 text-base bg-white outline-none"
                  >
                    <option value="cash">Cash</option>
                    <option value="upi">UPI</option>
                    <option value="bank_transfer">Bank Transfer</option>
                    <option value="cheque">Cheque</option>
                    <option value="other">Other</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-bold text-navy-900 mb-1">
                    Reference No
                  </label>
                  <input
                    type="text"
                    value={refNo}
                    onChange={(e) => setRefNo(e.target.value)}
                    placeholder="UTR / Cheque #"
                    className="w-full border-2 border-slate-300 focus:border-navy-800 rounded-lg px-3 py-2 text-base outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-bold text-navy-900 mb-1">
                  Notes
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional remark"
                  className="w-full border-2 border-slate-300 focus:border-navy-800 rounded-lg px-3 py-2 text-base outline-none"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModal(null)}
                  className="border-2 border-slate-300 text-slate-700 font-bold px-5 py-2.5 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="bg-navy-900 hover:bg-navy-800 disabled:opacity-60 text-white font-bold px-6 py-2.5 rounded-lg shadow"
                >
                  {saving ? 'Saving...' : 'Confirm & Save Payment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
