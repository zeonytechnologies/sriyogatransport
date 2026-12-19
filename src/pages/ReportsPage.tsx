import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Truck,
  IndianRupee,
  FileSpreadsheet,
  FileText,
  Filter,
  RotateCcw,
  Search,
  RefreshCw,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { getSupabaseClient, isNetworkError } from '../lib/supabase';
import { formatINR } from '../lib/calculations';
import {
  DonutChart,
  HorizontalBarChart,
  TrendBarChart,
  type TrendPoint,
} from '../components/AnalyticsCharts';
import type {
  CommissionBill,
  LoadingAdvice,
  Payment,
  PaymentDirection,
  PaymentMode,
} from '../types/database';

interface ReportsPageProps {
  onNetworkError: (msg: string | null) => void;
}

type ReportTab = 'company' | 'vehicle' | 'payments';

export const ReportsPage: React.FC<ReportsPageProps> = ({ onNetworkError }) => {
  const [tab, setTab] = useState<ReportTab>('company');
  const [advices, setAdvices] = useState<LoadingAdvice[]>([]);
  const [bills, setBills] = useState<CommissionBill[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);

  // Global filters
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [companyFilter, setCompanyFilter] = useState('');
  const [vehicleFilter, setVehicleFilter] = useState('');
  const [search, setSearch] = useState('');

  // Payment-tab specific filters
  const [payDirection, setPayDirection] = useState<'all' | PaymentDirection>('all');
  const [payMode, setPayMode] = useState<'all' | PaymentMode>('all');

  const [exportMsg, setExportMsg] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date>(new Date());
  const [refreshing, setRefreshing] = useState(false);

  const loadData = async () => {
    setRefreshing(true);
    try {
      const supabase = getSupabaseClient();
      const [laRes, cbRes, pRes] = await Promise.all([
        supabase
          .from('loading_advices')
          .select('*')
          .order('advice_date', { ascending: false }),
        supabase
          .from('commission_bills')
          .select('*')
          .order('bill_date', { ascending: false }),
        supabase
          .from('payments')
          .select('*')
          .order('payment_date', { ascending: false }),
      ]);

      if (laRes.error) throw laRes.error;
      if (cbRes.error) throw cbRes.error;
      if (pRes.error) throw pRes.error;

      onNetworkError(null);
      setAdvices((laRes.data ?? []) as LoadingAdvice[]);
      setBills((cbRes.data ?? []) as CommissionBill[]);
      setPayments((pRes.data ?? []) as Payment[]);
      setLastUpdated(new Date());
    } catch (err) {
      if (isNetworkError(err)) {
        onNetworkError('Unable to load reports — internet may be down');
      }
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadData();

    const supabase = getSupabaseClient();
    const channel = supabase
      .channel('reports-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'loading_advices' },
        () => loadData()
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'commission_bills' },
        () => loadData()
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'payments' },
        () => loadData()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const applyDatePreset = (preset: 'today' | 'week' | 'month' | 'all') => {
    const now = new Date();
    const todayStr = now.toISOString().slice(0, 10);
    if (preset === 'all') {
      setFromDate('');
      setToDate('');
    } else if (preset === 'today') {
      setFromDate(todayStr);
      setToDate(todayStr);
    } else if (preset === 'week') {
      const weekAgo = new Date(now);
      weekAgo.setDate(now.getDate() - 6);
      setFromDate(weekAgo.toISOString().slice(0, 10));
      setToDate(todayStr);
    } else if (preset === 'month') {
      setFromDate(`${todayStr.slice(0, 7)}-01`);
      setToDate(todayStr);
    }
  };

  const resetFilters = () => {
    setFromDate('');
    setToDate('');
    setCompanyFilter('');
    setVehicleFilter('');
    setSearch('');
    setPayDirection('all');
    setPayMode('all');
  };

  const companyOptions = useMemo(
    () =>
      Array.from(new Set(advices.map((a) => a.ms_name).filter(Boolean))).sort(),
    [advices]
  );

  const vehicleOptions = useMemo(() => {
    const set = new Set<string>();
    advices.forEach((a) => a.vehicle_no && set.add(a.vehicle_no.toUpperCase()));
    bills.forEach((b) => b.truck_no && set.add(b.truck_no.toUpperCase()));
    return Array.from(set).sort();
  }, [advices, bills]);

  const q = search.trim().toLowerCase();

  // Filtered datasets
  const filteredAdvices = useMemo(() => {
    return advices.filter((a) => {
      if (fromDate && a.advice_date < fromDate) return false;
      if (toDate && a.advice_date > toDate) return false;
      if (companyFilter && a.ms_name !== companyFilter) return false;
      if (vehicleFilter && a.vehicle_no.toUpperCase() !== vehicleFilter)
        return false;
      if (q) {
        const match =
          a.ms_name.toLowerCase().includes(q) ||
          a.vehicle_no.toLowerCase().includes(q) ||
          a.from_location.toLowerCase().includes(q) ||
          a.to_location.toLowerCase().includes(q) ||
          String(a.advice_no).includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [advices, fromDate, toDate, companyFilter, vehicleFilter, q]);

  const adviceById = useMemo(() => {
    const map = new Map<string, LoadingAdvice>();
    advices.forEach((a) => map.set(a.id, a));
    return map;
  }, [advices]);

  const filteredBills = useMemo(() => {
    return bills.filter((b) => {
      if (fromDate && b.bill_date < fromDate) return false;
      if (toDate && b.bill_date > toDate) return false;
      if (vehicleFilter && b.truck_no.toUpperCase() !== vehicleFilter)
        return false;
      if (companyFilter) {
        const linked = b.loading_advice_id
          ? adviceById.get(b.loading_advice_id)
          : null;
        if (!linked || linked.ms_name !== companyFilter) return false;
      }
      if (q) {
        const match =
          b.truck_no.toLowerCase().includes(q) ||
          b.from_location.toLowerCase().includes(q) ||
          b.to_location.toLowerCase().includes(q) ||
          String(b.bill_no).includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [bills, fromDate, toDate, vehicleFilter, companyFilter, adviceById, q]);

  const filteredPayments = useMemo(() => {
    return payments.filter((p) => {
      if (fromDate && p.payment_date < fromDate) return false;
      if (toDate && p.payment_date > toDate) return false;
      if (vehicleFilter && p.vehicle_no.toUpperCase() !== vehicleFilter)
        return false;
      if (companyFilter) {
        const linked = p.loading_advice_id
          ? adviceById.get(p.loading_advice_id)
          : null;
        const matchesCompany =
          linked?.ms_name === companyFilter ||
          p.party_or_payee_name === companyFilter;
        if (!matchesCompany) return false;
      }
      if (payDirection !== 'all' && p.direction !== payDirection) return false;
      if (payMode !== 'all' && p.payment_mode !== payMode) return false;
      if (q) {
        const match =
          p.party_or_payee_name.toLowerCase().includes(q) ||
          p.vehicle_no.toLowerCase().includes(q) ||
          p.reference_no.toLowerCase().includes(q) ||
          p.notes.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [
    payments,
    fromDate,
    toDate,
    vehicleFilter,
    companyFilter,
    adviceById,
    payDirection,
    payMode,
    q,
  ]);

  // Company-wise aggregation
  const companyRows = useMemo(() => {
    const paidByAdvice = new Map<string, number>();
    payments.forEach((p) => {
      if (p.direction === 'from_company' && p.loading_advice_id) {
        paidByAdvice.set(
          p.loading_advice_id,
          (paidByAdvice.get(p.loading_advice_id) ?? 0) + Number(p.amount)
        );
      }
    });

    const map = new Map<
      string,
      {
        company: string;
        trips: number;
        totalHire: number;
        received: number;
        pending: number;
      }
    >();

    for (const a of filteredAdvices) {
      const key = a.ms_name || 'Unknown';
      const cur = map.get(key) ?? {
        company: key,
        trips: 0,
        totalHire: 0,
        received: 0,
        pending: 0,
      };
      const hire = Number(a.total || 0);
      const rec = paidByAdvice.get(a.id) ?? 0;
      cur.trips += 1;
      cur.totalHire += hire;
      cur.received += rec;
      cur.pending += Math.max(0, hire - rec);
      map.set(key, cur);
    }

    return Array.from(map.values()).sort((x, y) => y.totalHire - x.totalHire);
  }, [filteredAdvices, payments]);

  // Vehicle-wise aggregation
  const vehicleRows = useMemo(() => {
    const paidByBill = new Map<string, number>();
    payments.forEach((p) => {
      if (p.direction === 'to_lorry' && p.commission_bill_id) {
        paidByBill.set(
          p.commission_bill_id,
          (paidByBill.get(p.commission_bill_id) ?? 0) + Number(p.amount)
        );
      }
    });

    const map = new Map<
      string,
      {
        vehicleNo: string;
        trips: number;
        totalHire: number;
        commission: number;
        paidToLorry: number;
        pendingToLorry: number;
      }
    >();

    for (const a of filteredAdvices) {
      const key = a.vehicle_no.toUpperCase();
      const cur = map.get(key) ?? {
        vehicleNo: key,
        trips: 0,
        totalHire: 0,
        commission: 0,
        paidToLorry: 0,
        pendingToLorry: 0,
      };
      cur.trips += 1;
      cur.totalHire += Number(a.total || 0);
      map.set(key, cur);
    }

    for (const b of filteredBills) {
      const key = b.truck_no.toUpperCase();
      const cur = map.get(key) ?? {
        vehicleNo: key,
        trips: 0,
        totalHire: 0,
        commission: 0,
        paidToLorry: 0,
        pendingToLorry: 0,
      };
      const due =
        Number(b.total_advance || 0) +
        (b.receipt_status === 'forfeited_by_admin'
          ? 0
          : Number(b.balance || 0));
      const paid = paidByBill.get(b.id) ?? 0;
      cur.commission += Number(b.total_commission || 0);
      cur.paidToLorry += paid;
      cur.pendingToLorry += Math.max(0, due - paid);
      map.set(key, cur);
    }

    return Array.from(map.values()).sort((x, y) => y.totalHire - x.totalHire);
  }, [filteredAdvices, filteredBills, payments]);

  // Daily trend aggregation (Hire + Commission per day)
  const trendPoints: TrendPoint[] = useMemo(() => {
    const map = new Map<string, TrendPoint>();
    for (const a of filteredAdvices) {
      const cur = map.get(a.advice_date) ?? {
        date: a.advice_date,
        hire: 0,
        commission: 0,
        trips: 0,
      };
      cur.hire += Number(a.total || 0);
      cur.trips += 1;
      map.set(a.advice_date, cur);
    }
    for (const b of filteredBills) {
      const cur = map.get(b.bill_date) ?? {
        date: b.bill_date,
        hire: 0,
        commission: 0,
        trips: 0,
      };
      cur.commission += Number(b.total_commission || 0);
      map.set(b.bill_date, cur);
    }
    return Array.from(map.values()).sort((x, y) => x.date.localeCompare(y.date));
  }, [filteredAdvices, filteredBills]);

  // Overall KPIs
  const summary = useMemo(() => {
    const totalTrips = filteredAdvices.length;
    const totalHire = filteredAdvices.reduce(
      (s, a) => s + Number(a.total || 0),
      0
    );
    const totalCommission = filteredBills.reduce(
      (s, b) => s + Number(b.total_commission || 0),
      0
    );
    const totalPaidLorry = filteredPayments
      .filter((p) => p.direction === 'to_lorry')
      .reduce((s, p) => s + Number(p.amount), 0);
    const totalPendingLorry = vehicleRows.reduce(
      (s, v) => s + v.pendingToLorry,
      0
    );
    const totalRecCompany = filteredPayments
      .filter((p) => p.direction === 'from_company')
      .reduce((s, p) => s + Number(p.amount), 0);
    const totalPendingCompany = companyRows.reduce(
      (s, c) => s + c.pending,
      0
    );
    const cashTotal = filteredPayments
      .filter((p) => p.payment_mode === 'cash')
      .reduce((s, p) => s + Number(p.amount), 0);
    const digitalTotal = filteredPayments
      .filter((p) => p.payment_mode !== 'cash')
      .reduce((s, p) => s + Number(p.amount), 0);

    return {
      totalTrips,
      totalHire,
      totalCommission,
      totalPaidLorry,
      totalPendingLorry,
      totalRecCompany,
      totalPendingCompany,
      cashTotal,
      digitalTotal,
    };
  }, [filteredAdvices, filteredBills, filteredPayments, vehicleRows, companyRows]);

  const saveWorkbook = async (rows: Record<string, unknown>[], name: string) => {
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows.length > 0 ? rows : [{}]);
    XLSX.utils.book_append_sheet(wb, ws, 'Report');
    const bytes = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
    if (window.electronAPI) {
      const res = await window.electronAPI.saveBytes({
        defaultName: name,
        filters: [{ name: 'Excel Workbook', extensions: ['xlsx'] }],
        bytes: Array.from(new Uint8Array(bytes)),
      });
      if (res.saved) setExportMsg(`Exported ${name}`);
    } else {
      XLSX.writeFile(wb, name);
      setExportMsg(`Exported ${name}`);
    }
  };

  const handleExportExcel = async () => {
    setExportMsg(null);
    const today = new Date().toISOString().slice(0, 10);
    if (tab === 'company') {
      await saveWorkbook(
        companyRows.map((r) => ({
          'Company (M/s)': r.company,
          Trips: r.trips,
          'Total Hire': r.totalHire,
          Received: r.received,
          'Pending Receivable': r.pending,
        })),
        `CompanyReport_${today}.xlsx`
      );
    } else if (tab === 'vehicle') {
      await saveWorkbook(
        vehicleRows.map((r) => ({
          'Vehicle No': r.vehicleNo,
          Trips: r.trips,
          'Total Hire': r.totalHire,
          Commission: r.commission,
          'Paid to Lorry': r.paidToLorry,
          'Pending to Lorry': r.pendingToLorry,
        })),
        `VehicleReport_${today}.xlsx`
      );
    } else {
      await saveWorkbook(
        filteredPayments.map((p) => ({
          Date: p.payment_date,
          Direction:
            p.direction === 'to_lorry' ? 'To Lorry' : 'From Company',
          Stage: p.lorry_payment_stage || '-',
          'Payee / Party': p.party_or_payee_name,
          'Vehicle No': p.vehicle_no,
          Mode: p.payment_mode.toUpperCase(),
          Reference: p.reference_no,
          Amount: p.amount,
          Notes: p.notes,
        })),
        `PaymentReport_${today}.xlsx`
      );
    }
  };

  const handleExportPDF = async () => {
    setExportMsg(null);
    const today = new Date().toISOString().slice(0, 10);
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    doc.setFontSize(14);
    doc.text(`SRI YOGA TRANSPORT — ${tab.toUpperCase()} REPORT`, 14, 14);
    doc.setFontSize(9);
    doc.text(
      `Period: ${fromDate || 'All'} to ${toDate || 'All'} | Company: ${
        companyFilter || 'All'
      } | Vehicle: ${vehicleFilter || 'All'}`,
      14,
      20
    );

    if (tab === 'company') {
      autoTable(doc, {
        startY: 24,
        head: [['Company (M/s)', 'Trips', 'Total Hire', 'Received', 'Pending']],
        body: companyRows.map((r) => [
          r.company,
          r.trips,
          formatINR(r.totalHire),
          formatINR(r.received),
          formatINR(r.pending),
        ]),
        headStyles: { fillColor: [13, 27, 56] },
      });
    } else if (tab === 'vehicle') {
      autoTable(doc, {
        startY: 24,
        head: [
          ['Vehicle No', 'Trips', 'Total Hire', 'Commission', 'Paid', 'Pending'],
        ],
        body: vehicleRows.map((r) => [
          r.vehicleNo,
          r.trips,
          formatINR(r.totalHire),
          formatINR(r.commission),
          formatINR(r.paidToLorry),
          formatINR(r.pendingToLorry),
        ]),
        headStyles: { fillColor: [13, 27, 56] },
      });
    } else {
      autoTable(doc, {
        startY: 24,
        head: [
          ['Date', 'Direction', 'Payee / Party', 'Vehicle', 'Mode', 'Ref', 'Amount'],
        ],
        body: filteredPayments.map((p) => [
          p.payment_date,
          p.direction === 'to_lorry' ? 'To Lorry' : 'From Company',
          p.party_or_payee_name,
          p.vehicle_no,
          p.payment_mode.toUpperCase(),
          p.reference_no,
          formatINR(p.amount),
        ]),
        headStyles: { fillColor: [13, 27, 56] },
      });
    }

    const fileName = `${tab}_report_${today}.pdf`;
    const buf = doc.output('arraybuffer');
    if (window.electronAPI) {
      const res = await window.electronAPI.saveBytes({
        defaultName: fileName,
        filters: [{ name: 'PDF Document', extensions: ['pdf'] }],
        bytes: Array.from(new Uint8Array(buf)),
      });
      if (res.saved) setExportMsg(`Exported ${fileName}`);
    } else {
      doc.save(fileName);
      setExportMsg(`Exported ${fileName}`);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Filter Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 font-bold text-navy-900">
              <Filter className="w-4 h-4" />
              <span>Analytics Filters</span>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 px-2.5 py-0.5 rounded-full">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              Live ({lastUpdated.toLocaleTimeString('en-IN')})
            </span>
            <button
              type="button"
              onClick={loadData}
              disabled={refreshing}
              className="text-xs font-bold text-navy-700 hover:text-navy-950 flex items-center gap-1"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`}
              />
              Refresh
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                ['today', 'Today'],
                ['week', 'Last 7 Days'],
                ['month', 'This Month'],
                ['all', 'All Time'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => applyDatePreset(id)}
                className="px-3 py-1 rounded-lg bg-navy-50 hover:bg-navy-100 text-navy-900 text-xs font-bold border border-navy-200"
              >
                {label}
              </button>
            ))}
            <button
              type="button"
              onClick={resetFilters}
              className="px-3 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-500 mb-1">
              From Date
            </label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="w-full border-2 border-slate-200 rounded-lg px-3 py-1.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 mb-1">
              To Date
            </label>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="w-full border-2 border-slate-200 rounded-lg px-3 py-1.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 mb-1">
              Company (M/s)
            </label>
            <select
              value={companyFilter}
              onChange={(e) => setCompanyFilter(e.target.value)}
              className="w-full border-2 border-slate-200 rounded-lg px-3 py-1.5 text-sm bg-white"
            >
              <option value="">All Companies</option>
              {companyOptions.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 mb-1">
              Vehicle No
            </label>
            <select
              value={vehicleFilter}
              onChange={(e) => setVehicleFilter(e.target.value)}
              className="w-full border-2 border-slate-200 rounded-lg px-3 py-1.5 text-sm bg-white"
            >
              <option value="">All Vehicles</option>
              {vehicleOptions.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-500 mb-1">
              Search
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-2.5 top-2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Route, memo, ref..."
                className="w-full border-2 border-slate-200 rounded-lg pl-8 pr-3 py-1.5 text-sm"
              />
            </div>
          </div>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase text-slate-500">
              Total Trips
            </span>
            <Truck className="w-5 h-5 text-navy-700" />
          </div>
          <div className="text-2xl font-extrabold text-navy-950 mt-1">
            {summary.totalTrips}
          </div>
          <div className="text-xs text-slate-600 font-semibold mt-1">
            Total Hire: ₹{formatINR(summary.totalHire)}
          </div>
        </div>

        <div className="bg-emerald-50/70 rounded-xl border border-emerald-200 p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase text-emerald-800">
              Commission Earned
            </span>
            <IndianRupee className="w-5 h-5 text-emerald-700" />
          </div>
          <div className="text-2xl font-extrabold text-emerald-700 mt-1">
            ₹{formatINR(summary.totalCommission)}
          </div>
          <div className="text-xs text-emerald-800 mt-1">
            From {filteredBills.length} bill(s)
          </div>
        </div>

        <div className="bg-amber-50/70 rounded-xl border border-amber-200 p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase text-amber-800">
              Paid to Lorry
            </span>
            <Truck className="w-5 h-5 text-amber-700" />
          </div>
          <div className="text-2xl font-extrabold text-amber-700 mt-1">
            ₹{formatINR(summary.totalPaidLorry)}
          </div>
          <div className="text-xs text-red-700 font-bold mt-1">
            Pending: ₹{formatINR(summary.totalPendingLorry)}
          </div>
        </div>

        <div className="bg-sky-50/70 rounded-xl border border-sky-200 p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase text-navy-800">
              From Companies
            </span>
            <Building2 className="w-5 h-5 text-navy-700" />
          </div>
          <div className="text-2xl font-extrabold text-navy-900 mt-1">
            ₹{formatINR(summary.totalRecCompany)}
          </div>
          <div className="text-xs text-red-700 font-bold mt-1">
            Pending: ₹{formatINR(summary.totalPendingCompany)}
          </div>
        </div>

        <div className="bg-navy-50 rounded-xl border border-navy-200 p-4 shadow-sm">
          <div className="text-xs font-bold uppercase text-navy-700">
            Cash vs UPI/Bank
          </div>
          <div className="text-sm font-extrabold text-navy-950 mt-1.5">
            Cash: ₹{formatINR(summary.cashTotal)}
          </div>
          <div className="text-sm font-extrabold text-sky-700">
            UPI/Bank: ₹{formatINR(summary.digitalTotal)}
          </div>
        </div>
      </div>

      {/* Visual Pie / Donut Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <DonutChart
          title="Company Collections"
          subtitle="Received vs Pending from M/s parties"
          centerLabel="Collected"
          centerValue={`${
            summary.totalRecCompany + summary.totalPendingCompany > 0
              ? Math.round(
                  (summary.totalRecCompany /
                    (summary.totalRecCompany + summary.totalPendingCompany)) *
                    100
                )
              : 0
          }%`}
          slices={[
            {
              label: 'Received',
              value: summary.totalRecCompany,
              color: '#16a34a',
            },
            {
              label: 'Pending',
              value: summary.totalPendingCompany,
              color: '#dc2626',
            },
          ]}
        />

        <DonutChart
          title="Lorry Settlements"
          subtitle="Paid vs Pending to lorry owners"
          centerLabel="Paid"
          centerValue={`${
            summary.totalPaidLorry + summary.totalPendingLorry > 0
              ? Math.round(
                  (summary.totalPaidLorry /
                    (summary.totalPaidLorry + summary.totalPendingLorry)) *
                    100
                )
              : 0
          }%`}
          slices={[
            {
              label: 'Paid to Lorry',
              value: summary.totalPaidLorry,
              color: '#d97706',
            },
            {
              label: 'Pending to Lorry',
              value: summary.totalPendingLorry,
              color: '#dc2626',
            },
          ]}
        />

        <DonutChart
          title="Payment Mode Split"
          subtitle="Cash vs UPI / Bank Transfer"
          centerLabel="Total"
          centerValue={`₹${formatINR(summary.cashTotal + summary.digitalTotal)}`}
          slices={[
            {
              label: 'Cash',
              value: summary.cashTotal,
              color: '#16284c',
            },
            {
              label: 'UPI / Bank',
              value: summary.digitalTotal,
              color: '#0284c7',
            },
          ]}
        />
      </div>

      {/* Daily Trend Column Chart */}
      <TrendBarChart
        title="Daily Lorry Hire & Commission Trend"
        subtitle="Hover over any day to inspect trips, lorry hire, and commission"
        points={trendPoints}
      />

      {/* Visual Bar Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <HorizontalBarChart
          title="Top Companies (Received vs Pending)"
          subtitle="Click any company bar to filter"
          primaryColor="#16a34a"
          primaryLabel="Received"
          secondaryColor="#dc2626"
          secondaryLabel="Pending"
          onSelectLabel={(label) => setCompanyFilter(label)}
          items={companyRows.map((c) => ({
            label: c.company,
            primaryValue: c.received,
            secondaryValue: c.pending,
            badge: `${c.trips} trip${c.trips === 1 ? '' : 's'}`,
          }))}
        />

        <HorizontalBarChart
          title="Top Vehicles (Paid vs Pending to Lorry)"
          subtitle="Click any vehicle bar to filter"
          primaryColor="#203866"
          primaryLabel="Paid to Lorry"
          secondaryColor="#d97706"
          secondaryLabel="Pending to Lorry"
          onSelectLabel={(label) => setVehicleFilter(label)}
          items={vehicleRows.map((v) => ({
            label: v.vehicleNo,
            primaryValue: v.paidToLorry,
            secondaryValue: v.pendingToLorry,
            badge: `${v.trips} trip${v.trips === 1 ? '' : 's'}`,
          }))}
        />
      </div>

      {/* Tabs + Export Buttons */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex rounded-xl bg-navy-100 p-1">
          <button
            onClick={() => setTab('company')}
            className={`px-4 py-2 rounded-lg font-bold text-sm flex items-center gap-2 ${
              tab === 'company'
                ? 'bg-navy-900 text-white shadow'
                : 'text-navy-900 hover:bg-navy-200'
            }`}
          >
            <Building2 className="w-4 h-4" />
            Company-wise
          </button>
          <button
            onClick={() => setTab('vehicle')}
            className={`px-4 py-2 rounded-lg font-bold text-sm flex items-center gap-2 ${
              tab === 'vehicle'
                ? 'bg-navy-900 text-white shadow'
                : 'text-navy-900 hover:bg-navy-200'
            }`}
          >
            <Truck className="w-4 h-4" />
            Vehicle-wise
          </button>
          <button
            onClick={() => setTab('payments')}
            className={`px-4 py-2 rounded-lg font-bold text-sm flex items-center gap-2 ${
              tab === 'payments'
                ? 'bg-navy-900 text-white shadow'
                : 'text-navy-900 hover:bg-navy-200'
            }`}
          >
            <IndianRupee className="w-4 h-4" />
            Payment Report
          </button>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={handleExportExcel}
            className="bg-emerald-700 hover:bg-emerald-800 text-white px-4 py-2 rounded-lg font-bold text-sm flex items-center gap-1.5"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Export Excel
          </button>
          <button
            onClick={handleExportPDF}
            className="bg-navy-900 hover:bg-navy-800 text-white px-4 py-2 rounded-lg font-bold text-sm flex items-center gap-1.5"
          >
            <FileText className="w-4 h-4" />
            Export PDF
          </button>
        </div>
      </div>

      {exportMsg && (
        <div className="bg-emerald-50 border border-emerald-400 text-emerald-900 px-4 py-2.5 rounded-lg font-bold text-sm">
          {exportMsg}
        </div>
      )}

      {/* Report Tables */}
      {tab === 'company' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <table className="w-full text-left text-base">
            <thead className="bg-navy-50 text-navy-900 border-b-2 border-navy-200 text-xs uppercase">
              <tr>
                <th className="px-4 py-3">Company / Transport Office (M/s)</th>
                <th className="px-4 py-3 text-right">Trips</th>
                <th className="px-4 py-3 text-right">Total Hire</th>
                <th className="px-4 py-3 text-right">Received</th>
                <th className="px-4 py-3 text-right">Pending</th>
                <th className="px-4 py-3">Collection %</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {companyRows.map((r) => {
                const pct =
                  r.totalHire > 0
                    ? Math.min(100, Math.round((r.received / r.totalHire) * 100))
                    : 0;
                return (
                  <tr
                    key={r.company}
                    onClick={() => setCompanyFilter(r.company)}
                    className="hover:bg-navy-50/50 cursor-pointer"
                    title="Click to filter by this company"
                  >
                    <td className="px-4 py-3 font-bold text-navy-950">
                      {r.company}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold">
                      {r.trips}
                    </td>
                    <td className="px-4 py-3 text-right font-bold">
                      ₹{formatINR(r.totalHire)}
                    </td>
                    <td className="px-4 py-3 text-right text-emerald-700 font-bold">
                      ₹{formatINR(r.received)}
                    </td>
                    <td className="px-4 py-3 text-right text-red-700 font-extrabold">
                      ₹{formatINR(r.pending)}
                    </td>
                    <td className="px-4 py-3 w-40">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 bg-slate-200 h-2 rounded-full overflow-hidden">
                          <div
                            className="bg-emerald-600 h-full"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="text-xs font-bold text-slate-600 w-9 text-right">
                          {pct}%
                        </span>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {companyRows.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-8 text-center text-slate-500"
                  >
                    No company records match your filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'vehicle' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <table className="w-full text-left text-base">
            <thead className="bg-navy-50 text-navy-900 border-b-2 border-navy-200 text-xs uppercase">
              <tr>
                <th className="px-4 py-3">Vehicle No</th>
                <th className="px-4 py-3 text-right">Trips</th>
                <th className="px-4 py-3 text-right">Total Hire</th>
                <th className="px-4 py-3 text-right">Commission</th>
                <th className="px-4 py-3 text-right">Paid to Lorry</th>
                <th className="px-4 py-3 text-right">Pending to Lorry</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {vehicleRows.map((r) => (
                <tr
                  key={r.vehicleNo}
                  onClick={() => setVehicleFilter(r.vehicleNo)}
                  className="hover:bg-navy-50/50 cursor-pointer"
                  title="Click to filter by this vehicle"
                >
                  <td className="px-4 py-3 font-mono font-bold text-navy-950">
                    {r.vehicleNo}
                  </td>
                  <td className="px-4 py-3 text-right font-semibold">
                    {r.trips}
                  </td>
                  <td className="px-4 py-3 text-right font-bold">
                    ₹{formatINR(r.totalHire)}
                  </td>
                  <td className="px-4 py-3 text-right text-emerald-700 font-bold">
                    ₹{formatINR(r.commission)}
                  </td>
                  <td className="px-4 py-3 text-right font-semibold">
                    ₹{formatINR(r.paidToLorry)}
                  </td>
                  <td className="px-4 py-3 text-right text-red-700 font-extrabold">
                    ₹{formatINR(r.pendingToLorry)}
                  </td>
                </tr>
              ))}
              {vehicleRows.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-8 text-center text-slate-500"
                  >
                    No vehicle records match your filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'payments' && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-3 bg-white p-3.5 rounded-xl border border-slate-200">
            <select
              value={payDirection}
              onChange={(e) =>
                setPayDirection(e.target.value as 'all' | PaymentDirection)
              }
              className="border-2 border-slate-200 rounded-lg px-3 py-1.5 text-sm font-bold bg-white"
            >
              <option value="all">All Directions</option>
              <option value="to_lorry">To Lorry Only</option>
              <option value="from_company">From Company Only</option>
            </select>

            <select
              value={payMode}
              onChange={(e) =>
                setPayMode(e.target.value as 'all' | PaymentMode)
              }
              className="border-2 border-slate-200 rounded-lg px-3 py-1.5 text-sm font-bold bg-white"
            >
              <option value="all">All Payment Modes</option>
              <option value="cash">Cash</option>
              <option value="upi">UPI</option>
              <option value="bank_transfer">Bank Transfer</option>
              <option value="cheque">Cheque</option>
              <option value="other">Other</option>
            </select>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <table className="w-full text-left text-base">
              <thead className="bg-navy-50 text-navy-900 border-b-2 border-navy-200 text-xs uppercase">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Payee / Company</th>
                  <th className="px-4 py-3">Vehicle</th>
                  <th className="px-4 py-3">Mode</th>
                  <th className="px-4 py-3">Ref</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredPayments.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 whitespace-nowrap">
                      {p.payment_date}
                    </td>
                    <td className="px-4 py-2.5 text-xs font-bold">
                      {p.direction === 'to_lorry'
                        ? `Lorry (${
                            p.lorry_payment_stage === 'total_advance'
                              ? 'Advance'
                              : 'Balance'
                          })`
                        : 'From Company'}
                    </td>
                    <td className="px-4 py-2.5 font-semibold">
                      {p.party_or_payee_name}
                    </td>
                    <td className="px-4 py-2.5 font-mono uppercase">
                      {p.vehicle_no}
                    </td>
                    <td className="px-4 py-2.5 uppercase text-xs font-bold">
                      {p.payment_mode.replace('_', ' ')}
                    </td>
                    <td className="px-4 py-2.5 text-sm text-slate-600">
                      {p.reference_no || '-'}
                    </td>
                    <td className="px-4 py-2.5 text-right font-extrabold text-navy-950">
                      ₹{formatINR(p.amount)}
                    </td>
                  </tr>
                ))}
                {filteredPayments.length === 0 && (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-4 py-8 text-center text-slate-500"
                    >
                      No payments match your filters.
                    </td>
                  </tr>
                )}
              </tbody>
              {filteredPayments.length > 0 && (
                <tfoot className="bg-navy-50 font-extrabold text-navy-950 border-t-2 border-navy-200">
                  <tr>
                    <td colSpan={6} className="px-4 py-3 text-right">
                      Total ({filteredPayments.length} payments):
                    </td>
                    <td className="px-4 py-3 text-right">
                      ₹
                      {formatINR(
                        filteredPayments.reduce(
                          (s, p) => s + Number(p.amount),
                          0
                        )
                      )}
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
