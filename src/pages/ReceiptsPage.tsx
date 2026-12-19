import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import { getSupabaseClient, isNetworkError } from '../lib/supabase';
import { daysSinceDate, formatINR, isReceiptOverdue } from '../lib/calculations';
import type { CommissionBill, ReceiptStatus, Settings, UserRole } from '../types/database';

interface ReceiptsPageProps {
  role: UserRole;
  settings: Settings | null;
  onNetworkError: (msg: string | null) => void;
}

export const ReceiptsPage: React.FC<ReceiptsPageProps> = ({
  role,
  settings,
  onNetworkError,
}) => {
  const overdueDays = settings?.receipt_overdue_days ?? 5;
  const [bills, setBills] = useState<CommissionBill[]>([]);
  const [filter, setFilter] = useState<'all' | 'overdue' | 'pending' | 'resolved'>('all');
  const [msg, setMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadBills = async () => {
    try {
      const supabase = getSupabaseClient();
      const { data, error } = await supabase
        .from('commission_bills')
        .select('*')
        .order('bill_no', { ascending: false });
      if (error) throw error;
      onNetworkError(null);
      setBills((data ?? []) as CommissionBill[]);
    } catch (err) {
      if (isNetworkError(err)) {
        onNetworkError('Unable to load receipts — internet may be down');
      }
    }
  };

  useEffect(() => {
    loadBills();
  }, []);

  const updateReceiptStatus = async (
    bill: CommissionBill,
    status: ReceiptStatus,
    adminNote?: string
  ) => {
    setMsg(null);
    setErrorMsg(null);

    if (
      (status === 'waived_by_admin' || status === 'forfeited_by_admin') &&
      role !== 'admin'
    ) {
      setErrorMsg('Only Admin can decide on overdue receipt balances.');
      return;
    }

    try {
      const supabase = getSupabaseClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      const today = new Date().toISOString().slice(0, 10);
      const updates: Record<string, unknown> = {
        receipt_status: status,
      };

      if (status === 'received') {
        updates.receipt_received_date = today;
      } else {
        updates.receipt_decided_by = user?.id ?? null;
        updates.receipt_decided_at = new Date().toISOString();
        if (adminNote !== undefined) {
          updates.receipt_admin_note = adminNote;
        }
      }

      const { error } = await supabase
        .from('commission_bills')
        .update(updates)
        .eq('id', bill.id);
      if (error) throw error;

      setMsg(`Bill #${bill.bill_no} receipt status updated to "${status}".`);
      await loadBills();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Update failed');
    }
  };

  const filtered = bills.filter((b) => {
    const overdue = isReceiptOverdue(b.bill_date, b.receipt_status, overdueDays);
    if (filter === 'overdue') return overdue;
    if (filter === 'pending') return b.receipt_status === 'pending';
    if (filter === 'resolved') return b.receipt_status !== 'pending';
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-slate-600 text-base">
          Bills pending receipt after {overdueDays} days are flagged. Admin decides whether to pay or forfeit the balance.
        </p>

        <div className="inline-flex rounded-xl bg-navy-100 p-1">
          {(['all', 'overdue', 'pending', 'resolved'] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-4 py-2 rounded-lg font-bold capitalize text-sm ${
                filter === f
                  ? 'bg-navy-900 text-white'
                  : 'text-navy-900 hover:bg-navy-200'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {msg && (
        <div className="bg-emerald-50 border-2 border-emerald-500 text-emerald-900 px-5 py-3 rounded-xl font-bold">
          {msg}
        </div>
      )}

      {errorMsg && (
        <div className="bg-red-50 border-2 border-red-500 text-red-900 px-5 py-3 rounded-xl font-bold">
          {errorMsg}
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-base">
            <thead className="bg-navy-50 text-navy-900 border-b-2 border-navy-200 text-sm uppercase">
              <tr>
                <th className="px-4 py-3">Bill No</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Truck No</th>
                <th className="px-4 py-3">Route</th>
                <th className="px-4 py-3 text-right">Balance</th>
                <th className="px-4 py-3">Days</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filtered.map((b) => {
                const days = daysSinceDate(b.bill_date);
                const overdue = isReceiptOverdue(
                  b.bill_date,
                  b.receipt_status,
                  overdueDays
                );
                return (
                  <tr
                    key={b.id}
                    className={overdue ? 'bg-red-50' : 'hover:bg-slate-50'}
                  >
                    <td className="px-4 py-3 font-bold text-red-700">
                      #{b.bill_no}
                    </td>
                    <td className="px-4 py-3">{b.bill_date}</td>
                    <td className="px-4 py-3 font-mono">{b.truck_no}</td>
                    <td className="px-4 py-3">
                      {b.from_location} → {b.to_location}
                    </td>
                    <td className="px-4 py-3 text-right font-bold">
                      ₹{formatINR(b.balance)}
                    </td>
                    <td className="px-4 py-3">
                      {overdue ? (
                        <span className="inline-flex items-center gap-1 bg-red-700 text-white text-xs font-bold px-2.5 py-1 rounded-full">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          {days}d OVERDUE
                        </span>
                      ) : (
                        <span className="text-slate-600 font-semibold">
                          {days}d
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 font-bold capitalize">
                      {b.receipt_status.replace(/_/g, ' ')}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        {b.receipt_status === 'pending' && (
                          <button
                            onClick={() => updateReceiptStatus(b, 'received')}
                            className="bg-emerald-700 hover:bg-emerald-800 text-white px-3 py-1.5 rounded text-sm font-bold flex items-center gap-1"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            Received
                          </button>
                        )}
                        {role === 'admin' && b.receipt_status === 'pending' && (
                          <>
                            <button
                              onClick={() => {
                                const note = window.prompt(
                                  'Admin note for allowing balance:'
                                );
                                if (note !== null) {
                                  updateReceiptStatus(b, 'waived_by_admin', note);
                                }
                              }}
                              className="bg-navy-800 hover:bg-navy-900 text-white px-2.5 py-1.5 rounded text-sm font-bold flex items-center gap-1"
                              title="Admin: Allow balance despite delay"
                            >
                              <ShieldAlert className="w-4 h-4" />
                              Allow
                            </button>
                            <button
                              onClick={() => {
                                const note = window.prompt(
                                  'Admin note for forfeiting balance (5-day rule):'
                                );
                                if (note !== null) {
                                  updateReceiptStatus(
                                    b,
                                    'forfeited_by_admin',
                                    note
                                  );
                                }
                              }}
                              className="bg-red-700 hover:bg-red-800 text-white px-2.5 py-1.5 rounded text-sm font-bold flex items-center gap-1"
                              title="Admin: Forfeit balance per 5-day rule"
                            >
                              <XCircle className="w-4 h-4" />
                              Forfeit
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td
                    colSpan={8}
                    className="px-4 py-8 text-center text-slate-500"
                  >
                    No matching bills found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
