import React, { useEffect, useState } from 'react';
import {
  Printer,
  Trash2,
  Edit3,
  CheckCircle2,
  AlertCircle,
  RotateCcw,
} from 'lucide-react';
import { getSupabaseClient, isNetworkError } from '../lib/supabase';
import { calculateCommissionBill, formatINR } from '../lib/calculations';
import { handleEnterToNextField } from '../lib/enterNavigation';
import type {
  CommissionBill,
  LoadingAdvice,
  Settings,
  UserRole,
} from '../types/database';

interface CommissionBillPageProps {
  role: UserRole;
  settings: Settings | null;
  prefillAdvice: LoadingAdvice | null;
  onClearPrefill: () => void;
  onPrintBill: (bill: CommissionBill) => void;
  onNetworkError: (msg: string | null) => void;
}

const emptyBillForm = (defaultPct: number) => ({
  bill_date: new Date().toISOString().slice(0, 10),
  loading_advice_id: '',
  from_location: 'Hosur',
  to_location: '',
  truck_no: '',
  ton_vehicle_type: '',
  delivery: '',
  hire: '',
  advance: '',
  driver_mobile: '',
  commission_pct: String(defaultPct),
  loading_expense: '',
  entry_receipt_no: '',
  entry_receipt_amount: '',
  remark: '',
});

export const CommissionBillPage: React.FC<CommissionBillPageProps> = ({
  role,
  settings,
  prefillAdvice,
  onClearPrefill,
  onPrintBill,
  onNetworkError,
}) => {
  const defaultPct = settings?.default_commission_pct ?? 6;
  const [form, setForm] = useState(() => emptyBillForm(defaultPct));
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingNo, setEditingNo] = useState<number | null>(null);
  const [nextNo, setNextNo] = useState<number | null>(null);

  const [bills, setBills] = useState<CommissionBill[]>([]);
  const [advices, setAdvices] = useState<LoadingAdvice[]>([]);
  const [usedAdviceIds, setUsedAdviceIds] = useState<Set<string>>(new Set());

  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const calc = calculateCommissionBill({
    hire: parseFloat(form.hire) || 0,
    advance: parseFloat(form.advance) || 0,
    commissionPct: parseFloat(form.commission_pct) || 0,
    loadingExpense: parseFloat(form.loading_expense) || 0,
    entryReceiptAmount: parseFloat(form.entry_receipt_amount) || 0,
  });

  const loadData = async () => {
    try {
      const supabase = getSupabaseClient();
      const [cbRes, usedRes, laRes, seqRes] = await Promise.all([
        supabase
          .from('commission_bills')
          .select('*')
          .order('bill_no', { ascending: false })
          .limit(50),
        supabase
          .from('commission_bills')
          .select('loading_advice_id')
          .not('loading_advice_id', 'is', null),
        supabase
          .from('loading_advices')
          .select('*')
          .order('advice_no', { ascending: false })
          .limit(200),
        supabase.rpc('peek_next_numbers'),
      ]);

      if (cbRes.error) throw cbRes.error;
      onNetworkError(null);

      setBills((cbRes.data ?? []) as CommissionBill[]);
      setAdvices((laRes.data ?? []) as LoadingAdvice[]);
      setUsedAdviceIds(
        new Set(
          (usedRes.data ?? [])
            .map((r) => r.loading_advice_id as string | null)
            .filter((id): id is string => Boolean(id))
        )
      );

      if (seqRes.data && Array.isArray(seqRes.data) && seqRes.data[0]) {
        setNextNo(Number(seqRes.data[0].next_bill_no));
      }
    } catch (err) {
      if (isNetworkError(err)) {
        onNetworkError('Unable to load commission bills — internet may be down');
      }
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    if (prefillAdvice) {
      applyAdvice(prefillAdvice);
      onClearPrefill();
    }
  }, [prefillAdvice]);

  const applyAdvice = (a: LoadingAdvice) => {
    setForm((f) => ({
      ...f,
      loading_advice_id: a.id,
      bill_date: a.advice_date || f.bill_date,
      from_location: a.from_location || f.from_location,
      to_location: a.to_location || f.to_location,
      truck_no: a.vehicle_no || f.truck_no,
      ton_vehicle_type: a.weight_vehicle_type || f.ton_vehicle_type,
      hire: String(a.total || a.hire_fixed || ''),
      advance: a.less_advance ? String(a.less_advance) : f.advance,
      driver_mobile: a.phone || f.driver_mobile,
      remark: a.remark || f.remark,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavedMsg(null);
    setErrorMsg(null);

    if (!navigator.onLine) {
      setErrorMsg(
        'Internet is down! Your typed Commission Bill is kept safely in the form. Connect to internet and click Save again.'
      );
      onNetworkError('No internet connection');
      return;
    }

    const hireNum = parseFloat(form.hire);
    if (
      !form.bill_date ||
      !form.from_location.trim() ||
      !form.to_location.trim() ||
      !form.truck_no.trim() ||
      Number.isNaN(hireNum)
    ) {
      setErrorMsg(
        'Please fill Date, From, To, Truck No, and Hire.'
      );
      return;
    }

    setSaving(true);
    try {
      const supabase = getSupabaseClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      const payload = {
        bill_date: form.bill_date,
        loading_advice_id: form.loading_advice_id || null,
        from_location: form.from_location.trim(),
        to_location: form.to_location.trim(),
        truck_no: form.truck_no.trim().toUpperCase(),
        ton_vehicle_type: form.ton_vehicle_type.trim(),
        delivery: form.delivery.trim(),
        hire: hireNum,
        advance: parseFloat(form.advance) || 0,
        balance: calc.balance,
        driver_mobile: form.driver_mobile.trim(),
        commission_pct: parseFloat(form.commission_pct) || 0,
        commission_amount: calc.commission,
        loading_expense: parseFloat(form.loading_expense) || 0,
        total_commission: calc.total,
        entry_receipt_no: form.entry_receipt_no.trim(),
        entry_receipt_amount: parseFloat(form.entry_receipt_amount) || 0,
        deduction: calc.deduction,
        total_advance: calc.totalAdvance,
        remark: form.remark.trim(),
        created_by: user?.id ?? null,
      };

      if (editingId) {
        const { data, error } = await supabase
          .from('commission_bills')
          .update(payload)
          .eq('id', editingId)
          .select()
          .single();

        if (error) throw error;
        if (!data) throw new Error('Supabase did not confirm update.');
        setSavedMsg(`Commission Bill #${data.bill_no} updated and confirmed!`);
      } else {
        const { data, error } = await supabase
          .from('commission_bills')
          .insert(payload)
          .select()
          .single();

        if (error) throw error;
        if (!data) throw new Error('Supabase did not confirm save.');
        setSavedMsg(`Commission Bill #${data.bill_no} saved and confirmed!`);
      }

      onNetworkError(null);
      setForm(emptyBillForm(defaultPct));
      setEditingId(null);
      setEditingNo(null);
      await loadData();
    } catch (err) {
      if (isNetworkError(err)) {
        onNetworkError('Save failed — internet connection lost');
      }
      setErrorMsg(
        err instanceof Error
          ? `NOT SAVED: ${err.message}. Your typed form data is preserved.`
          : 'NOT SAVED: Unexpected error. Your typed form data is preserved.'
      );
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (b: CommissionBill) => {
    setEditingId(b.id);
    setEditingNo(b.bill_no);
    setSavedMsg(null);
    setErrorMsg(null);
    setForm({
      bill_date: b.bill_date,
      loading_advice_id: b.loading_advice_id ?? '',
      from_location: b.from_location,
      to_location: b.to_location,
      truck_no: b.truck_no,
      ton_vehicle_type: b.ton_vehicle_type,
      delivery: b.delivery,
      hire: String(b.hire),
      advance: String(b.advance),
      driver_mobile: b.driver_mobile,
      commission_pct: String(b.commission_pct),
      loading_expense: b.loading_expense ? String(b.loading_expense) : '',
      entry_receipt_no: b.entry_receipt_no,
      entry_receipt_amount: b.entry_receipt_amount
        ? String(b.entry_receipt_amount)
        : '',
      remark: b.remark,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (b: CommissionBill) => {
    if (role !== 'admin') return;
    if (!window.confirm(`Delete Commission Bill #${b.bill_no}?`)) return;
    try {
      const supabase = getSupabaseClient();
      const { error } = await supabase
        .from('commission_bills')
        .delete()
        .eq('id', b.id);
      if (error) throw error;
      await loadData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Delete failed');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <p className="text-slate-600 text-base">
          Auto-calculates Balance, Commission, Total, Deduction, and Total Advance.
        </p>
        <div className="bg-navy-900 text-white px-4 py-2 rounded-lg font-bold text-lg shadow-sm">
          {editingNo
            ? `Editing Bill #${editingNo}`
            : `Next Bill #${nextNo ?? '...'}`}
        </div>
      </div>

      {savedMsg && (
        <div className="bg-emerald-50 border-2 border-emerald-500 text-emerald-900 px-5 py-3.5 rounded-xl flex items-center gap-3 font-bold text-base">
          <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
          <span>{savedMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="bg-red-50 border-2 border-red-500 text-red-900 px-5 py-3.5 rounded-xl flex items-center gap-3 font-bold text-base">
          <AlertCircle className="w-6 h-6 text-red-600 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        onKeyDown={handleEnterToNextField}
        className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-5"
      >
        <div className="bg-navy-50 p-4 rounded-lg border border-navy-100">
          <label className="block text-sm font-bold text-navy-900 mb-1">
            Auto-fill from Loading Advice (Optional)
          </label>
          <select
            value={form.loading_advice_id}
            onChange={(e) => {
              const found = advices.find((a) => a.id === e.target.value);
              if (found) {
                applyAdvice(found);
              } else {
                setForm({ ...form, loading_advice_id: '' });
              }
            }}
            className="w-full border border-slate-300 rounded-lg px-3 py-2 text-base bg-white"
          >
            <option value="">-- Select Loading Advice to Auto-fill --</option>
            {advices
              .filter(
                (a) =>
                  !usedAdviceIds.has(a.id) ||
                  (editingId !== null && a.id === form.loading_advice_id)
              )
              .map((a) => (
                <option key={a.id} value={a.id}>
                  Memo #{a.advice_no} | {a.advice_date} | {a.vehicle_no} |{' '}
                  {a.ms_name} ({a.from_location} → {a.to_location}) ₹
                  {formatINR(a.total)}
                </option>
              ))}
          </select>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-sm font-bold text-navy-900 mb-1">
              Date *
            </label>
            <input
              type="date"
              required
              value={form.bill_date}
              onChange={(e) => setForm({ ...form, bill_date: e.target.value })}
              className="w-full border-2 border-slate-300 focus:border-navy-800 rounded-lg px-3 py-2 text-base outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-bold text-navy-900 mb-1">
              From *
            </label>
            <input
              type="text"
              required
              value={form.from_location}
              onChange={(e) =>
                setForm({ ...form, from_location: e.target.value })
              }
              className="w-full border-2 border-slate-300 focus:border-navy-800 rounded-lg px-3 py-2 text-base outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-bold text-navy-900 mb-1">
              To *
            </label>
            <input
              type="text"
              required
              value={form.to_location}
              onChange={(e) => setForm({ ...form, to_location: e.target.value })}
              placeholder="e.g. Kannur"
              className="w-full border-2 border-slate-300 focus:border-navy-800 rounded-lg px-3 py-2 text-base outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-bold text-navy-900 mb-1">
              Truck No *
            </label>
            <input
              type="text"
              required
              value={form.truck_no}
              onChange={(e) =>
                setForm({ ...form, truck_no: e.target.value.toUpperCase() })
              }
              placeholder="TN 38 DL 3651"
              className="w-full border-2 border-slate-300 focus:border-navy-800 rounded-lg px-3 py-2 text-base uppercase font-mono outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-bold text-navy-900 mb-1">
              Ton / Vehicle Type
            </label>
            <input
              type="text"
              value={form.ton_vehicle_type}
              onChange={(e) =>
                setForm({ ...form, ton_vehicle_type: e.target.value })
              }
              placeholder="e.g. Pickup"
              className="w-full border-2 border-slate-300 focus:border-navy-800 rounded-lg px-3 py-2 text-base outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-bold text-navy-900 mb-1">
              Delivery
            </label>
            <input
              type="text"
              value={form.delivery}
              onChange={(e) => setForm({ ...form, delivery: e.target.value })}
              placeholder="e.g. Single"
              className="w-full border-2 border-slate-300 focus:border-navy-800 rounded-lg px-3 py-2 text-base outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-bold text-navy-900 mb-1">
              Driver Mobile
            </label>
            <input
              type="text"
              value={form.driver_mobile}
              onChange={(e) =>
                setForm({ ...form, driver_mobile: e.target.value })
              }
              placeholder="9025856657"
              className="w-full border-2 border-slate-300 focus:border-navy-800 rounded-lg px-3 py-2 text-base outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-bold text-navy-900 mb-1">
              Remark
            </label>
            <input
              type="text"
              value={form.remark}
              onChange={(e) => setForm({ ...form, remark: e.target.value })}
              className="w-full border-2 border-slate-300 focus:border-navy-800 rounded-lg px-3 py-2 text-base outline-none"
            />
          </div>
        </div>

        {/* Calculation Inputs & Live Preview */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 bg-slate-50 p-5 rounded-xl border border-slate-200">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-bold text-navy-900 mb-1">
                Hire (Rs) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={form.hire}
                onChange={(e) => setForm({ ...form, hire: e.target.value })}
                className="w-full border-2 border-slate-300 focus:border-navy-800 rounded-lg px-3 py-2 text-base font-bold outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-bold text-navy-900 mb-1">
                Advance (Rs)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={form.advance}
                onChange={(e) => setForm({ ...form, advance: e.target.value })}
                className="w-full border-2 border-slate-300 focus:border-navy-800 rounded-lg px-3 py-2 text-base font-bold outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-bold text-navy-900 mb-1">
                Commission %
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={form.commission_pct}
                onChange={(e) =>
                  setForm({ ...form, commission_pct: e.target.value })
                }
                className="w-full border-2 border-slate-300 focus:border-navy-800 rounded-lg px-3 py-2 text-base outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-bold text-navy-900 mb-1">
                Loading Expense (Rs)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={form.loading_expense}
                onChange={(e) =>
                  setForm({ ...form, loading_expense: e.target.value })
                }
                className="w-full border-2 border-slate-300 focus:border-navy-800 rounded-lg px-3 py-2 text-base outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-bold text-navy-900 mb-1">
                Entry Receipt No
              </label>
              <input
                type="text"
                value={form.entry_receipt_no}
                onChange={(e) =>
                  setForm({ ...form, entry_receipt_no: e.target.value })
                }
                placeholder="e.g. 476"
                className="w-full border-2 border-slate-300 focus:border-navy-800 rounded-lg px-3 py-2 text-base outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-bold text-navy-900 mb-1">
                Entry Receipt Amount (Rs)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={form.entry_receipt_amount}
                onChange={(e) =>
                  setForm({ ...form, entry_receipt_amount: e.target.value })
                }
                className="w-full border-2 border-slate-300 focus:border-navy-800 rounded-lg px-3 py-2 text-base outline-none"
              />
            </div>
          </div>

          <div className="bg-white border-2 border-navy-900 rounded-xl p-4 space-y-2 text-base">
            <div className="font-extrabold text-navy-900 border-b pb-1.5 mb-2">
              Live Calculation Summary
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">Balance (Hire - Advance):</span>
              <span className="font-bold">₹{formatINR(calc.balance)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">
                Commission ({form.commission_pct || 0}%):
              </span>
              <span className="font-bold">₹{formatINR(calc.commission)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">
                Total (Commission + Loading):
              </span>
              <span className="font-bold">₹{formatINR(calc.total)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">
                Deduction (Total - Entry Receipt):
              </span>
              <span className="font-bold text-red-700">
                ₹{formatINR(calc.deduction)}
              </span>
            </div>
            <div className="flex justify-between border-t-2 border-navy-900 pt-2 text-lg font-extrabold text-navy-900">
              <span>Total Advance (Advance - Deduction):</span>
              <span>₹{formatINR(calc.totalAdvance)}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 pt-2">
          {editingId && (
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setEditingNo(null);
                setForm(emptyBillForm(defaultPct));
              }}
              className="border-2 border-slate-300 text-slate-700 hover:bg-slate-100 font-bold px-5 py-2.5 rounded-lg flex items-center gap-2 text-base"
            >
              <RotateCcw className="w-4 h-4" />
              Cancel Edit
            </button>
          )}
          <button
            type="submit"
            disabled={saving}
            className="bg-navy-900 hover:bg-navy-800 disabled:opacity-60 text-white font-bold px-7 py-3 rounded-lg text-lg shadow"
          >
            {saving
              ? 'Saving to Supabase...'
              : editingId
                ? 'Update Commission Bill'
                : 'Save Commission Bill'}
          </button>
        </div>
      </form>

      {/* Recent Commission Bills */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="bg-navy-50 text-navy-950 border-b border-navy-200 px-5 py-3 font-bold text-lg">
          Recent Commission Bills
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-base">
            <thead className="bg-slate-100 text-navy-900 text-sm uppercase">
              <tr>
                <th className="px-4 py-3">Bill No</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Truck No</th>
                <th className="px-4 py-3">From → To</th>
                <th className="px-4 py-3 text-right">Hire</th>
                <th className="px-4 py-3 text-right">Total Adv</th>
                <th className="px-4 py-3 text-right">Balance</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {bills.map((b) => (
                <tr key={b.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-bold text-red-700">
                    #{b.bill_no}
                  </td>
                  <td className="px-4 py-3">{b.bill_date}</td>
                  <td className="px-4 py-3 font-mono uppercase">{b.truck_no}</td>
                  <td className="px-4 py-3">
                    {b.from_location} → {b.to_location}
                  </td>
                  <td className="px-4 py-3 text-right font-semibold">
                    ₹{formatINR(b.hire)}
                  </td>
                  <td className="px-4 py-3 text-right font-bold text-navy-900">
                    ₹{formatINR(b.total_advance)}
                  </td>
                  <td className="px-4 py-3 text-right font-bold">
                    ₹{formatINR(b.balance)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        onClick={() => onPrintBill(b)}
                        title="Print A5"
                        className="bg-navy-800 hover:bg-navy-900 text-white px-2.5 py-1.5 rounded text-sm font-semibold flex items-center gap-1"
                      >
                        <Printer className="w-4 h-4" />
                        A5
                      </button>
                      <button
                        onClick={() => startEdit(b)}
                        title="Edit"
                        className="border border-slate-300 hover:bg-slate-100 p-1.5 rounded text-navy-900"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      {role === 'admin' && (
                        <button
                          onClick={() => handleDelete(b)}
                          title="Delete (Admin only)"
                          className="border border-red-200 hover:bg-red-50 p-1.5 rounded text-red-700"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {bills.length === 0 && (
                <tr>
                  <td
                    colSpan={8}
                    className="px-4 py-8 text-center text-slate-500"
                  >
                    No commission bills yet.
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
