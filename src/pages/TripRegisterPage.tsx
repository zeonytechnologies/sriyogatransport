import React, { useEffect, useMemo, useState } from 'react';
import { FileSpreadsheet, FileText, Search } from 'lucide-react';
import { getSupabaseClient, isNetworkError } from '../lib/supabase';
import { formatINR } from '../lib/calculations';
import {
  exportTripRegisterExcel,
  exportTripRegisterPDF,
  type TripRegisterRow,
} from '../lib/export';
import type { CommissionBill, LoadingAdvice } from '../types/database';

interface TripRegisterPageProps {
  onNetworkError: (msg: string | null) => void;
}

export const TripRegisterPage: React.FC<TripRegisterPageProps> = ({
  onNetworkError,
}) => {
  const [advices, setAdvices] = useState<LoadingAdvice[]>([]);
  const [bills, setBills] = useState<CommissionBill[]>([]);
  const [search, setSearch] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [vehicleTypeFilter, setVehicleTypeFilter] = useState('');
  const [exportStatus, setExportStatus] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      try {
        const supabase = getSupabaseClient();
        const [laRes, cbRes] = await Promise.all([
          supabase
            .from('loading_advices')
            .select('*')
            .order('advice_date', { ascending: false })
            .order('advice_no', { ascending: false }),
          supabase.from('commission_bills').select('*'),
        ]);
        if (laRes.error) throw laRes.error;
        if (cbRes.error) throw cbRes.error;
        onNetworkError(null);
        setAdvices((laRes.data ?? []) as LoadingAdvice[]);
        setBills((cbRes.data ?? []) as CommissionBill[]);
      } catch (err) {
        if (isNetworkError(err)) {
          onNetworkError('Unable to load trip register — internet may be down');
        }
      }
    };
    load();
  }, []);

  const rows: TripRegisterRow[] = useMemo(() => {
    const billByAdviceId = new Map<string, CommissionBill>();
    for (const b of bills) {
      if (b.loading_advice_id) {
        billByAdviceId.set(b.loading_advice_id, b);
      }
    }

    const mapped: TripRegisterRow[] = advices.map((a) => {
      const linkedBill = billByAdviceId.get(a.id);
      return {
        date: a.advice_date,
        vehicleType: a.weight_vehicle_type || linkedBill?.ton_vehicle_type || '',
        vehicleNo: a.vehicle_no,
        transportOffice: a.ms_name,
        fromTo: `${a.from_location} / ${a.to_location}`,
        loadingMemoNo: String(a.advice_no),
        billNo: linkedBill ? String(linkedBill.bill_no) : '-',
        mobile: a.phone || linkedBill?.driver_mobile || '',
        lorryHire: Number(a.total || a.hire_fixed || 0),
        remark: a.remark || linkedBill?.remark || '',
      };
    });

    // Also include standalone Commission Bills that have no loading_advice_id
    for (const b of bills) {
      if (!b.loading_advice_id) {
        mapped.push({
          date: b.bill_date,
          vehicleType: b.ton_vehicle_type || '',
          vehicleNo: b.truck_no,
          transportOffice: '-',
          fromTo: `${b.from_location} / ${b.to_location}`,
          loadingMemoNo: '-',
          billNo: String(b.bill_no),
          mobile: b.driver_mobile || '',
          lorryHire: Number(b.hire || 0),
          remark: b.remark || '',
        });
      }
    }

    return mapped.sort((x, y) => y.date.localeCompare(x.date));
  }, [advices, bills]);

  const vehicleTypes = useMemo(
    () =>
      Array.from(
        new Set(rows.map((r) => r.vehicleType).filter(Boolean))
      ).sort(),
    [rows]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (fromDate && r.date < fromDate) return false;
      if (toDate && r.date > toDate) return false;
      if (vehicleTypeFilter && r.vehicleType !== vehicleTypeFilter) return false;
      if (!q) return true;
      return (
        r.vehicleNo.toLowerCase().includes(q) ||
        r.transportOffice.toLowerCase().includes(q) ||
        r.fromTo.toLowerCase().includes(q) ||
        r.loadingMemoNo.toLowerCase().includes(q) ||
        r.billNo.toLowerCase().includes(q) ||
        r.mobile.toLowerCase().includes(q) ||
        r.remark.toLowerCase().includes(q)
      );
    });
  }, [rows, search, fromDate, toDate, vehicleTypeFilter]);

  const totalHire = filtered.reduce((s, r) => s + r.lorryHire, 0);

  const handleExportExcel = async () => {
    setExportStatus(null);
    const saved = await exportTripRegisterExcel(
      filtered,
      `TripRegister_${new Date().toISOString().slice(0, 10)}.xlsx`
    );
    if (saved) setExportStatus('Excel exported successfully!');
  };

  const handleExportPDF = async () => {
    setExportStatus(null);
    const subtitle = `Rows: ${filtered.length} | Total Hire: Rs ${formatINR(totalHire)}`;
    const saved = await exportTripRegisterPDF(
      filtered,
      `TripRegister_${new Date().toISOString().slice(0, 10)}.pdf`,
      subtitle
    );
    if (saved) setExportStatus('PDF exported successfully!');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-slate-600 text-base">
          Digital notebook register with search, filters, Excel &amp; PDF export.
        </p>

        <div className="flex items-center gap-3">
          <button
            onClick={handleExportExcel}
            className="bg-emerald-700 hover:bg-emerald-800 text-white px-4 py-2.5 rounded-lg font-bold flex items-center gap-2 text-base"
          >
            <FileSpreadsheet className="w-5 h-5" />
            Export Excel
          </button>
          <button
            onClick={handleExportPDF}
            className="bg-navy-900 hover:bg-navy-800 text-white px-4 py-2.5 rounded-lg font-bold flex items-center gap-2 text-base"
          >
            <FileText className="w-5 h-5" />
            Export PDF
          </button>
        </div>
      </div>

      {exportStatus && (
        <div className="bg-emerald-50 border border-emerald-400 text-emerald-900 px-4 py-2.5 rounded-lg font-semibold">
          {exportStatus}
        </div>
      )}

      {/* Filters */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm grid grid-cols-1 md:grid-cols-5 gap-3">
        <div className="md:col-span-2 relative">
          <Search className="w-5 h-5 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search vehicle, office, route, memo, bill, mobile..."
            className="w-full border-2 border-slate-300 rounded-lg pl-10 pr-3 py-2 text-base outline-none focus:border-navy-800"
          />
        </div>
        <input
          type="date"
          value={fromDate}
          onChange={(e) => setFromDate(e.target.value)}
          className="border-2 border-slate-300 rounded-lg px-3 py-2 text-base"
          title="From Date"
        />
        <input
          type="date"
          value={toDate}
          onChange={(e) => setToDate(e.target.value)}
          className="border-2 border-slate-300 rounded-lg px-3 py-2 text-base"
          title="To Date"
        />
        <select
          value={vehicleTypeFilter}
          onChange={(e) => setVehicleTypeFilter(e.target.value)}
          className="border-2 border-slate-300 rounded-lg px-3 py-2 text-base bg-white"
        >
          <option value="">All Vehicle Types</option>
          {vehicleTypes.map((vt) => (
            <option key={vt} value={vt}>
              {vt}
            </option>
          ))}
        </select>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-base">
            <thead className="bg-navy-50 text-navy-900 border-b-2 border-navy-200 text-sm uppercase">
              <tr>
                <th className="px-3 py-3">Date</th>
                <th className="px-3 py-3">Vehicle Type</th>
                <th className="px-3 py-3">Vehicle No</th>
                <th className="px-3 py-3">Transport Office</th>
                <th className="px-3 py-3">From / To</th>
                <th className="px-3 py-3">Memo No</th>
                <th className="px-3 py-3">Bill No</th>
                <th className="px-3 py-3">Mobile</th>
                <th className="px-3 py-3 text-right">Lorry Hire</th>
                <th className="px-3 py-3">Remark</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filtered.map((r, idx) => (
                <tr key={idx} className="hover:bg-slate-50">
                  <td className="px-3 py-2.5 whitespace-nowrap">{r.date}</td>
                  <td className="px-3 py-2.5">{r.vehicleType}</td>
                  <td className="px-3 py-2.5 font-mono uppercase font-semibold">
                    {r.vehicleNo}
                  </td>
                  <td className="px-3 py-2.5 font-semibold">
                    {r.transportOffice}
                  </td>
                  <td className="px-3 py-2.5">{r.fromTo}</td>
                  <td className="px-3 py-2.5 font-bold text-red-700">
                    {r.loadingMemoNo}
                  </td>
                  <td className="px-3 py-2.5 font-bold text-navy-900">
                    {r.billNo}
                  </td>
                  <td className="px-3 py-2.5">{r.mobile}</td>
                  <td className="px-3 py-2.5 text-right font-bold">
                    ₹{formatINR(r.lorryHire)}
                  </td>
                  <td className="px-3 py-2.5 text-slate-600">{r.remark}</td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td
                    colSpan={10}
                    className="px-4 py-8 text-center text-slate-500"
                  >
                    No trips match your filters.
                  </td>
                </tr>
              )}
            </tbody>
            {filtered.length > 0 && (
              <tfoot className="bg-navy-50 font-extrabold text-navy-900 border-t-2 border-navy-900">
                <tr>
                  <td colSpan={8} className="px-3 py-3 text-right">
                    Total ({filtered.length} trips):
                  </td>
                  <td className="px-3 py-3 text-right">
                    ₹{formatINR(totalHire)}
                  </td>
                  <td />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
    </div>
  );
};
