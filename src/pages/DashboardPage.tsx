import React, { useEffect, useState } from 'react';
import {
  Truck,
  IndianRupee,
  AlertTriangle,
  HardDrive,
  Clock,
  RefreshCw,
} from 'lucide-react';
import { getSupabaseClient, isNetworkError } from '../lib/supabase';
import { formatINR, isReceiptOverdue } from '../lib/calculations';
import type { CommissionBill, LoadingAdvice, Payment, Settings } from '../types/database';

interface DashboardPageProps {
  settings: Settings | null;
  lastBackupAt: string | null;
  onNavigate: (page: string) => void;
  onNetworkError: (msg: string | null) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  settings,
  lastBackupAt,
  onNavigate,
  onNetworkError,
}) => {
  const [loading, setLoading] = useState(true);
  const [todayTrips, setTodayTrips] = useState(0);
  const [commissionToday, setCommissionToday] = useState(0);
  const [commissionMonth, setCommissionMonth] = useState(0);
  const [pendingToLorry, setPendingToLorry] = useState(0);
  const [pendingFromCompany, setPendingFromCompany] = useState(0);
  const [overdueReceipts, setOverdueReceipts] = useState(0);
  const [recentAdvices, setRecentAdvices] = useState<LoadingAdvice[]>([]);

  const loadDashboard = async () => {
    setLoading(true);
    try {
      const supabase = getSupabaseClient();
      const today = new Date().toISOString().slice(0, 10);
      const monthStart = `${today.slice(0, 7)}-01`;
      const overdueDays = settings?.receipt_overdue_days ?? 5;

      const [laRes, cbRes, payRes] = await Promise.all([
        supabase
          .from('loading_advices')
          .select('*')
          .order('advice_no', { ascending: false }),
        supabase
          .from('commission_bills')
          .select('*')
          .order('bill_no', { ascending: false }),
        supabase.from('payments').select('*'),
      ]);

      if (laRes.error) throw laRes.error;
      if (cbRes.error) throw cbRes.error;
      if (payRes.error) throw payRes.error;

      onNetworkError(null);

      const advices = (laRes.data ?? []) as LoadingAdvice[];
      const bills = (cbRes.data ?? []) as CommissionBill[];
      const payments = (payRes.data ?? []) as Payment[];

      setRecentAdvices(advices.slice(0, 6));
      setTodayTrips(advices.filter((a) => a.advice_date === today).length);

      setCommissionToday(
        bills
          .filter((b) => b.bill_date === today)
          .reduce((sum, b) => sum + Number(b.total_commission || 0), 0)
      );

      setCommissionMonth(
        bills
          .filter((b) => b.bill_date >= monthStart)
          .reduce((sum, b) => sum + Number(b.total_commission || 0), 0)
      );

      // Pending to lorry: sum of (total_advance + balance) - payments to_lorry
      const lorryPaidByBill = new Map<string, number>();
      const companyPaidByAdvice = new Map<string, number>();

      for (const p of payments) {
        if (p.direction === 'to_lorry' && p.commission_bill_id) {
          lorryPaidByBill.set(
            p.commission_bill_id,
            (lorryPaidByBill.get(p.commission_bill_id) ?? 0) + Number(p.amount)
          );
        }
        if (p.direction === 'from_company' && p.loading_advice_id) {
          companyPaidByAdvice.set(
            p.loading_advice_id,
            (companyPaidByAdvice.get(p.loading_advice_id) ?? 0) + Number(p.amount)
          );
        }
      }

      let lorryPendingTotal = 0;
      let overdueCount = 0;
      for (const b of bills) {
        const due =
          Number(b.total_advance || 0) +
          (b.receipt_status === 'forfeited_by_admin' ? 0 : Number(b.balance || 0));
        const paid = lorryPaidByBill.get(b.id) ?? 0;
        if (due > paid) {
          lorryPendingTotal += due - paid;
        }
        if (isReceiptOverdue(b.bill_date, b.receipt_status, overdueDays)) {
          overdueCount++;
        }
      }

      let companyPendingTotal = 0;
      for (const a of advices) {
        const due = Number(a.total || 0);
        const paid = companyPaidByAdvice.get(a.id) ?? 0;
        if (due > paid) {
          companyPendingTotal += due - paid;
        }
      }

      setPendingToLorry(lorryPendingTotal);
      setPendingFromCompany(companyPendingTotal);
      setOverdueReceipts(overdueCount);
    } catch (err) {
      if (isNetworkError(err)) {
        onNetworkError('Unable to reach Supabase server');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <p className="text-slate-600 text-base font-medium">
          Daily overview for Sri Yoga Transport, Hosur
        </p>
        <button
          onClick={loadDashboard}
          disabled={loading}
          className="bg-navy-900 hover:bg-navy-800 text-white px-4 py-2 rounded-lg font-bold flex items-center gap-2 text-sm shadow-sm"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh Data
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-sm font-bold uppercase">
            <span>Today&apos;s Trips</span>
            <Truck className="w-6 h-6 text-navy-800" />
          </div>
          <div className="text-3xl font-extrabold text-navy-900 mt-2">
            {todayTrips}
          </div>
          <button
            onClick={() => onNavigate('loading-advice')}
            className="text-sm font-bold text-navy-700 hover:underline mt-3 inline-block"
          >
            + New Loading Advice
          </button>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-sm font-bold uppercase">
            <span>Commission Today / Month</span>
            <IndianRupee className="w-6 h-6 text-emerald-700" />
          </div>
          <div className="text-3xl font-extrabold text-navy-900 mt-2">
            ₹{formatINR(commissionToday)}
          </div>
          <div className="text-base text-slate-600 mt-2 font-semibold">
            This Month: ₹{formatINR(commissionMonth)}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-sm font-bold uppercase">
            <span>Pending Balances</span>
            <Clock className="w-6 h-6 text-amber-600" />
          </div>
          <div className="mt-2 space-y-1">
            <div className="flex justify-between text-base">
              <span className="text-slate-600">To Lorry:</span>
              <span className="font-extrabold text-red-700">
                ₹{formatINR(pendingToLorry)}
              </span>
            </div>
            <div className="flex justify-between text-base">
              <span className="text-slate-600">From Company:</span>
              <span className="font-extrabold text-navy-900">
                ₹{formatINR(pendingFromCompany)}
              </span>
            </div>
          </div>
          <button
            onClick={() => onNavigate('payments')}
            className="text-sm font-bold text-navy-700 hover:underline mt-2 inline-block"
          >
            View Payments →
          </button>
        </div>

        <div
          onClick={() => onNavigate('receipts')}
          className={`cursor-pointer rounded-xl border p-5 shadow-sm transition ${
            overdueReceipts > 0
              ? 'bg-amber-50 border-amber-300'
              : 'bg-white border-slate-200'
          }`}
        >
          <div className="flex items-center justify-between text-slate-600 text-sm font-bold uppercase">
            <span>Overdue Receipts (&gt;5 Days)</span>
            <AlertTriangle
              className={`w-6 h-6 ${
                overdueReceipts > 0 ? 'text-amber-600' : 'text-slate-400'
              }`}
            />
          </div>
          <div className="text-3xl font-extrabold text-navy-900 mt-2">
            {overdueReceipts}
          </div>
          <div className="text-sm text-slate-600 mt-2">
            {overdueReceipts > 0
              ? 'Click to review & decide balances'
              : 'All receipts up to date'}
          </div>
        </div>

        <div
          onClick={() => onNavigate('settings')}
          className="cursor-pointer bg-white rounded-xl border border-slate-200 p-5 shadow-sm md:col-span-2"
        >
          <div className="flex items-center justify-between text-slate-500 text-sm font-bold uppercase">
            <span>Last Laptop Backup</span>
            <HardDrive className="w-6 h-6 text-navy-800" />
          </div>
          <div className="text-xl font-bold text-navy-900 mt-2">
            {lastBackupAt
              ? new Date(lastBackupAt).toLocaleString('en-IN')
              : 'No backup taken on this laptop yet'}
          </div>
          <div className="text-sm text-slate-600 mt-2">
            Saved to Documents\SriYogaBackups\ as JSON + Excel
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="bg-navy-50 text-navy-950 border-b border-navy-200 px-5 py-3.5 flex items-center justify-between">
          <h2 className="text-lg font-bold">Recent Loading Advices</h2>
          <button
            onClick={() => onNavigate('trip-register')}
            className="text-sm font-bold text-navy-700 hover:text-navy-950 underline"
          >
            Open Trip Register
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-base">
            <thead className="bg-slate-100 text-navy-900 text-sm uppercase">
              <tr>
                <th className="px-4 py-3">Memo No</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">M/s (Party)</th>
                <th className="px-4 py-3">Vehicle No</th>
                <th className="px-4 py-3">From → To</th>
                <th className="px-4 py-3 text-right">Hire</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {recentAdvices.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    No loading advices recorded yet.
                  </td>
                </tr>
              ) : (
                recentAdvices.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-bold text-red-700">
                      #{a.advice_no}
                    </td>
                    <td className="px-4 py-3">{a.advice_date}</td>
                    <td className="px-4 py-3 font-semibold">{a.ms_name}</td>
                    <td className="px-4 py-3 uppercase font-mono">
                      {a.vehicle_no}
                    </td>
                    <td className="px-4 py-3">
                      {a.from_location} → {a.to_location}
                    </td>
                    <td className="px-4 py-3 text-right font-bold">
                      ₹{formatINR(a.total)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
