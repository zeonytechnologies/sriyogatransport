import React, { useEffect, useState } from 'react';
import {
  Printer,
  FilePlus2,
  Trash2,
  Edit3,
  CheckCircle2,
  AlertCircle,
  RotateCcw,
  Plus,
  X,
} from 'lucide-react';
import { getSupabaseClient, isNetworkError } from '../lib/supabase';
import { calculateLoadingAdvice, formatINR } from '../lib/calculations';
import { handleEnterToNextField } from '../lib/enterNavigation';
import type {
  Driver,
  LoadingAdvice,
  Party,
  Settings,
  UserRole,
  Vehicle,
} from '../types/database';

interface LoadingAdvicePageProps {
  role: UserRole;
  settings: Settings | null;
  onPrintAdvice: (advice: LoadingAdvice) => void;
  onCreateBillFromAdvice: (advice: LoadingAdvice) => void;
  onNetworkError: (msg: string | null) => void;
}

const emptyForm = () => ({
  advice_date: new Date().toISOString().slice(0, 10),
  party_id: '',
  ms_name: '',
  place: '',
  vehicle_id: '',
  vehicle_no: '',
  from_location: 'Hosur',
  to_location: '',
  hire_fixed: '',
  weight_vehicle_type: '',
  servicing: '',
  less_advance: '',
  driver_id: '',
  driver_name: '',
  driver_place: '',
  owner_name: '',
  dl_no: '',
  address: '',
  phone: '',
  engine_no: '',
  chassis_no: '',
  remark: '',
});

export const LoadingAdvicePage: React.FC<LoadingAdvicePageProps> = ({
  role,
  onPrintAdvice,
  onCreateBillFromAdvice,
  onNetworkError,
}) => {
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingNo, setEditingNo] = useState<number | null>(null);
  const [nextNo, setNextNo] = useState<number | null>(null);

  const [advices, setAdvices] = useState<LoadingAdvice[]>([]);
  const [parties, setParties] = useState<Party[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [drivers, setDrivers] = useState<Driver[]>([]);

  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [quickAdd, setQuickAdd] = useState<'party' | 'vehicle' | 'driver' | null>(null);
  const [qaSaving, setQaSaving] = useState(false);
  const [qaError, setQaError] = useState<string | null>(null);
  const [qaParty, setQaParty] = useState({ name: '', place: '', phone: '', address: '' });
  const [qaVehicle, setQaVehicle] = useState({
    vehicle_no: '',
    vehicle_type: '',
    owner_name: '',
    owner_phone: '',
    engine_no: '',
    chassis_no: '',
  });
  const [qaDriver, setQaDriver] = useState({
    name: '',
    place: '',
    dl_no: '',
    phone: '',
  });

  const calc = calculateLoadingAdvice({
    hireFixed: parseFloat(form.hire_fixed) || 0,
    servicing: parseFloat(form.servicing) || 0,
    lessAdvance: parseFloat(form.less_advance) || 0,
  });

  const loadData = async () => {
    try {
      const supabase = getSupabaseClient();
      const [laRes, pRes, vRes, dRes, seqRes] = await Promise.all([
        supabase
          .from('loading_advices')
          .select('*')
          .order('advice_no', { ascending: false })
          .limit(50),
        supabase.from('parties').select('*').order('name'),
        supabase.from('vehicles').select('*').order('vehicle_no'),
        supabase.from('drivers').select('*').order('name'),
        supabase.rpc('peek_next_numbers'),
      ]);

      if (laRes.error) throw laRes.error;
      onNetworkError(null);

      setAdvices((laRes.data ?? []) as LoadingAdvice[]);
      setParties((pRes.data ?? []) as Party[]);
      setVehicles((vRes.data ?? []) as Vehicle[]);
      setDrivers((dRes.data ?? []) as Driver[]);

      if (seqRes.data && Array.isArray(seqRes.data) && seqRes.data[0]) {
        setNextNo(Number(seqRes.data[0].next_advice_no));
      }
    } catch (err) {
      if (isNetworkError(err)) {
        onNetworkError('Unable to load data — internet may be down');
      }
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && !e.ctrlKey && !e.metaKey) {
        const k = e.key.toLowerCase();
        if (k === 'p') {
          e.preventDefault();
          setQaError(null);
          setQuickAdd('party');
        } else if (k === 'v') {
          e.preventDefault();
          setQaError(null);
          setQuickAdd('vehicle');
        } else if (k === 'd') {
          e.preventDefault();
          setQaError(null);
          setQuickAdd('driver');
        }
      } else if (e.key === 'Escape' && quickAdd) {
        setQuickAdd(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [quickAdd]);

  const handleQuickAddSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickAdd) return;
    setQaError(null);

    if (!navigator.onLine) {
      setQaError('Internet is down! Connect to internet to save.');
      return;
    }

    setQaSaving(true);
    try {
      const supabase = getSupabaseClient();
      if (quickAdd === 'party') {
        const { data, error } = await supabase
          .from('parties')
          .insert({
            name: qaParty.name.trim(),
            place: qaParty.place.trim(),
            phone: qaParty.phone.trim(),
            address: qaParty.address.trim(),
          })
          .select()
          .single();
        if (error) throw error;
        const created = data as Party;
        setParties((prev) =>
          [...prev, created].sort((a, b) => a.name.localeCompare(b.name))
        );
        setForm((f) => ({
          ...f,
          party_id: created.id,
          ms_name: created.name,
          place: created.place || f.place,
        }));
        setQaParty({ name: '', place: '', phone: '', address: '' });
      } else if (quickAdd === 'vehicle') {
        const { data, error } = await supabase
          .from('vehicles')
          .insert({
            vehicle_no: qaVehicle.vehicle_no.trim().toUpperCase(),
            vehicle_type: qaVehicle.vehicle_type.trim(),
            owner_name: qaVehicle.owner_name.trim(),
            owner_phone: qaVehicle.owner_phone.trim(),
            engine_no: qaVehicle.engine_no.trim(),
            chassis_no: qaVehicle.chassis_no.trim(),
          })
          .select()
          .single();
        if (error) throw error;
        const created = data as Vehicle;
        setVehicles((prev) =>
          [...prev, created].sort((a, b) =>
            a.vehicle_no.localeCompare(b.vehicle_no)
          )
        );
        setForm((f) => ({
          ...f,
          vehicle_id: created.id,
          vehicle_no: created.vehicle_no,
          weight_vehicle_type: created.vehicle_type || f.weight_vehicle_type,
          owner_name: created.owner_name || f.owner_name,
          phone: created.owner_phone || f.phone,
          engine_no: created.engine_no || f.engine_no,
          chassis_no: created.chassis_no || f.chassis_no,
        }));
        setQaVehicle({
          vehicle_no: '',
          vehicle_type: '',
          owner_name: '',
          owner_phone: '',
          engine_no: '',
          chassis_no: '',
        });
      } else if (quickAdd === 'driver') {
        const { data, error } = await supabase
          .from('drivers')
          .insert({
            name: qaDriver.name.trim(),
            place: qaDriver.place.trim(),
            dl_no: qaDriver.dl_no.trim(),
            phone: qaDriver.phone.trim(),
          })
          .select()
          .single();
        if (error) throw error;
        const created = data as Driver;
        setDrivers((prev) =>
          [...prev, created].sort((a, b) => a.name.localeCompare(b.name))
        );
        setForm((f) => ({
          ...f,
          driver_id: created.id,
          driver_name: created.name,
          driver_place: created.place || f.driver_place,
          dl_no: created.dl_no || f.dl_no,
          phone: created.phone || f.phone,
        }));
        setQaDriver({ name: '', place: '', dl_no: '', phone: '' });
      }
      setQuickAdd(null);
    } catch (err) {
      setQaError(err instanceof Error ? err.message : 'Failed to save.');
    } finally {
      setQaSaving(false);
    }
  };

  const handlePartySelect = (partyId: string) => {
    const p = parties.find((x) => x.id === partyId);
    if (!p) {
      setForm((f) => ({ ...f, party_id: '' }));
      return;
    }
    setForm((f) => ({
      ...f,
      party_id: p.id,
      ms_name: p.name,
      place: p.place || f.place,
    }));
  };

  const handleVehicleSelect = (vehicleId: string) => {
    const v = vehicles.find((x) => x.id === vehicleId);
    if (!v) {
      setForm((f) => ({ ...f, vehicle_id: '' }));
      return;
    }
    setForm((f) => ({
      ...f,
      vehicle_id: v.id,
      vehicle_no: v.vehicle_no,
      weight_vehicle_type: v.vehicle_type || f.weight_vehicle_type,
      owner_name: v.owner_name || f.owner_name,
      phone: v.owner_phone || f.phone,
      address: v.address || f.address,
      engine_no: v.engine_no || f.engine_no,
      chassis_no: v.chassis_no || f.chassis_no,
    }));
  };

  const handleDriverSelect = (driverId: string) => {
    const d = drivers.find((x) => x.id === driverId);
    if (!d) {
      setForm((f) => ({ ...f, driver_id: '' }));
      return;
    }
    setForm((f) => ({
      ...f,
      driver_id: d.id,
      driver_name: d.name,
      driver_place: d.place || f.driver_place,
      dl_no: d.dl_no || f.dl_no,
      phone: d.phone || f.phone,
      address: d.address || f.address,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavedMsg(null);
    setErrorMsg(null);

    if (!navigator.onLine) {
      setErrorMsg(
        'Internet is down! Your typed Loading Advice is kept safely in the form. Connect to internet and click Save again.'
      );
      onNetworkError('No internet connection');
      return;
    }

    const hireNum = parseFloat(form.hire_fixed);
    if (
      !form.advice_date ||
      !form.ms_name.trim() ||
      !form.vehicle_no.trim() ||
      !form.from_location.trim() ||
      !form.to_location.trim() ||
      Number.isNaN(hireNum)
    ) {
      setErrorMsg(
        'Please fill all required fields: Date, M/s, Vehicle No, From, To, and Hire Fixed.'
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
        advice_date: form.advice_date,
        party_id: form.party_id || null,
        ms_name: form.ms_name.trim(),
        place: form.place.trim(),
        vehicle_id: form.vehicle_id || null,
        vehicle_no: form.vehicle_no.trim().toUpperCase(),
        from_location: form.from_location.trim(),
        to_location: form.to_location.trim(),
        hire_fixed: hireNum,
        weight_vehicle_type: form.weight_vehicle_type.trim(),
        servicing: parseFloat(form.servicing) || 0,
        total: calc.total,
        less_advance: parseFloat(form.less_advance) || 0,
        balance_hire: calc.balanceHire,
        driver_id: form.driver_id || null,
        driver_name: form.driver_name.trim(),
        driver_place: form.driver_place.trim(),
        owner_name: form.owner_name.trim(),
        dl_no: form.dl_no.trim(),
        address: form.address.trim(),
        phone: form.phone.trim(),
        engine_no: form.engine_no.trim(),
        chassis_no: form.chassis_no.trim(),
        remark: form.remark.trim(),
        created_by: user?.id ?? null,
      };

      if (editingId) {
        const { data, error } = await supabase
          .from('loading_advices')
          .update(payload)
          .eq('id', editingId)
          .select()
          .single();

        if (error) throw error;
        if (!data) throw new Error('Supabase did not confirm update.');
        setSavedMsg(`Loading Advice #${data.advice_no} updated and confirmed!`);
      } else {
        const { data, error } = await supabase
          .from('loading_advices')
          .insert(payload)
          .select()
          .single();

        if (error) throw error;
        if (!data) throw new Error('Supabase did not confirm save.');
        setSavedMsg(`Loading Advice #${data.advice_no} saved and confirmed!`);
      }

      onNetworkError(null);
      setForm(emptyForm());
      setEditingId(null);
      setEditingNo(null);
      await loadData();
    } catch (err) {
      // Keep the typed form intact on any failure!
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

  const startEdit = (a: LoadingAdvice) => {
    setEditingId(a.id);
    setEditingNo(a.advice_no);
    setSavedMsg(null);
    setErrorMsg(null);
    setForm({
      advice_date: a.advice_date,
      party_id: a.party_id ?? '',
      ms_name: a.ms_name,
      place: a.place,
      vehicle_id: a.vehicle_id ?? '',
      vehicle_no: a.vehicle_no,
      from_location: a.from_location,
      to_location: a.to_location,
      hire_fixed: String(a.hire_fixed),
      weight_vehicle_type: a.weight_vehicle_type,
      servicing: a.servicing ? String(a.servicing) : '',
      less_advance: a.less_advance ? String(a.less_advance) : '',
      driver_id: a.driver_id ?? '',
      driver_name: a.driver_name,
      driver_place: a.driver_place,
      owner_name: a.owner_name,
      dl_no: a.dl_no,
      address: a.address,
      phone: a.phone,
      engine_no: a.engine_no,
      chassis_no: a.chassis_no,
      remark: a.remark,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (a: LoadingAdvice) => {
    if (role !== 'admin') return;
    if (!window.confirm(`Delete Loading Advice #${a.advice_no}?`)) return;
    try {
      const supabase = getSupabaseClient();
      const { error } = await supabase
        .from('loading_advices')
        .delete()
        .eq('id', a.id);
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
          Press <kbd className="px-1.5 py-0.5 bg-slate-200 rounded text-sm">Enter</kbd> to move to the next field. Only Date, M/s, Vehicle No, From, To, and Hire are required.
        </p>
        <div className="bg-navy-900 text-white px-4 py-2 rounded-lg font-bold text-lg shadow-sm">
          {editingNo
            ? `Editing No. ${editingNo}`
            : `Next No. ${nextNo ?? '...'}`}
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
        {/* Quick-fill master selectors */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-navy-50 p-4 rounded-lg border border-navy-100">
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-sm font-bold text-navy-900">
                Quick-fill Party (M/s)
              </label>
              <span className="text-[11px] font-semibold text-navy-600">
                Alt+P
              </span>
            </div>
            <div className="flex gap-1.5">
              <select
                value={form.party_id}
                onChange={(e) => handlePartySelect(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-base bg-white"
              >
                <option value="">-- Select Saved Party --</option>
                {parties.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} {p.place ? `(${p.place})` : ''}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => {
                  setQaError(null);
                  setQuickAdd('party');
                }}
                title="Add New Party (Alt+P)"
                className="shrink-0 bg-navy-900 hover:bg-navy-800 text-white px-2.5 rounded-lg flex items-center justify-center shadow-sm"
              >
                <Plus className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-sm font-bold text-navy-900">
                Quick-fill Vehicle
              </label>
              <span className="text-[11px] font-semibold text-navy-600">
                Alt+V
              </span>
            </div>
            <div className="flex gap-1.5">
              <select
                value={form.vehicle_id}
                onChange={(e) => handleVehicleSelect(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-base bg-white"
              >
                <option value="">-- Select Saved Vehicle --</option>
                {vehicles.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.vehicle_no} {v.vehicle_type ? `(${v.vehicle_type})` : ''}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => {
                  setQaError(null);
                  setQuickAdd('vehicle');
                }}
                title="Add New Vehicle (Alt+V)"
                className="shrink-0 bg-navy-900 hover:bg-navy-800 text-white px-2.5 rounded-lg flex items-center justify-center shadow-sm"
              >
                <Plus className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-sm font-bold text-navy-900">
                Quick-fill Driver
              </label>
              <span className="text-[11px] font-semibold text-navy-600">
                Alt+D
              </span>
            </div>
            <div className="flex gap-1.5">
              <select
                value={form.driver_id}
                onChange={(e) => handleDriverSelect(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-base bg-white"
              >
                <option value="">-- Select Saved Driver --</option>
                {drivers.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} {d.phone ? `(${d.phone})` : ''}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => {
                  setQaError(null);
                  setQuickAdd('driver');
                }}
                title="Add New Driver (Alt+D)"
                className="shrink-0 bg-navy-900 hover:bg-navy-800 text-white px-2.5 rounded-lg flex items-center justify-center shadow-sm"
              >
                <Plus className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-sm font-bold text-navy-900 mb-1">
              Date *
            </label>
            <input
              type="date"
              required
              value={form.advice_date}
              onChange={(e) => setForm({ ...form, advice_date: e.target.value })}
              className="w-full border-2 border-slate-300 focus:border-navy-800 rounded-lg px-3 py-2 text-base outline-none"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-sm font-bold text-navy-900 mb-1">
              M/s (Party / Transport Office) *
            </label>
            <input
              type="text"
              required
              value={form.ms_name}
              onChange={(e) => setForm({ ...form, ms_name: e.target.value })}
              placeholder="e.g. SVT - OTUS / JB TPT"
              className="w-full border-2 border-slate-300 focus:border-navy-800 rounded-lg px-3 py-2 text-base outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-bold text-navy-900 mb-1">
              Place
            </label>
            <input
              type="text"
              value={form.place}
              onChange={(e) => setForm({ ...form, place: e.target.value })}
              placeholder="e.g. Hosur"
              className="w-full border-2 border-slate-300 focus:border-navy-800 rounded-lg px-3 py-2 text-base outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-bold text-navy-900 mb-1">
              Vehicle No *
            </label>
            <input
              type="text"
              required
              value={form.vehicle_no}
              onChange={(e) =>
                setForm({ ...form, vehicle_no: e.target.value.toUpperCase() })
              }
              placeholder="TN 83 S 1014"
              className="w-full border-2 border-slate-300 focus:border-navy-800 rounded-lg px-3 py-2 text-base uppercase font-mono outline-none"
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
              placeholder="e.g. Coimbatore"
              className="w-full border-2 border-slate-300 focus:border-navy-800 rounded-lg px-3 py-2 text-base outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-bold text-navy-900 mb-1">
              Weight / Vehicle Type
            </label>
            <input
              type="text"
              value={form.weight_vehicle_type}
              onChange={(e) =>
                setForm({ ...form, weight_vehicle_type: e.target.value })
              }
              placeholder="e.g. Pickup / 10 Ton"
              className="w-full border-2 border-slate-300 focus:border-navy-800 rounded-lg px-3 py-2 text-base outline-none"
            />
          </div>
        </div>

        {/* Financial row */}
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4 bg-slate-50 p-4 rounded-lg border border-slate-200">
          <div>
            <label className="block text-sm font-bold text-navy-900 mb-1">
              Hire Fixed (Rs) *
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              required
              value={form.hire_fixed}
              onChange={(e) => setForm({ ...form, hire_fixed: e.target.value })}
              className="w-full border-2 border-slate-300 focus:border-navy-800 rounded-lg px-3 py-2 text-base font-bold outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-bold text-navy-900 mb-1">
              Servicing (Rs)
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={form.servicing}
              onChange={(e) => setForm({ ...form, servicing: e.target.value })}
              className="w-full border-2 border-slate-300 focus:border-navy-800 rounded-lg px-3 py-2 text-base outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-bold text-slate-600 mb-1">
              Total (Auto)
            </label>
            <input
              type="text"
              readOnly
              value={formatINR(calc.total)}
              className="w-full bg-navy-50 border-2 border-navy-200 rounded-lg px-3 py-2 text-base font-extrabold text-navy-900"
            />
          </div>
          <div>
            <label className="block text-sm font-bold text-navy-900 mb-1">
              Less Advance (Rs)
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={form.less_advance}
              onChange={(e) =>
                setForm({ ...form, less_advance: e.target.value })
              }
              className="w-full border-2 border-slate-300 focus:border-navy-800 rounded-lg px-3 py-2 text-base outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-bold text-slate-600 mb-1">
              Balance Hire (Auto)
            </label>
            <input
              type="text"
              readOnly
              value={formatINR(calc.balanceHire)}
              className="w-full bg-navy-50 border-2 border-navy-200 rounded-lg px-3 py-2 text-base font-extrabold text-navy-900"
            />
          </div>
        </div>

        {/* Driver & Vehicle Details */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-sm font-bold text-navy-900 mb-1">
              Driver Name
            </label>
            <input
              type="text"
              value={form.driver_name}
              onChange={(e) => setForm({ ...form, driver_name: e.target.value })}
              className="w-full border-2 border-slate-300 focus:border-navy-800 rounded-lg px-3 py-2 text-base outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-bold text-navy-900 mb-1">
              Driver Place (at)
            </label>
            <input
              type="text"
              value={form.driver_place}
              onChange={(e) =>
                setForm({ ...form, driver_place: e.target.value })
              }
              className="w-full border-2 border-slate-300 focus:border-navy-800 rounded-lg px-3 py-2 text-base outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-bold text-navy-900 mb-1">
              Owner Name
            </label>
            <input
              type="text"
              value={form.owner_name}
              onChange={(e) => setForm({ ...form, owner_name: e.target.value })}
              className="w-full border-2 border-slate-300 focus:border-navy-800 rounded-lg px-3 py-2 text-base outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-bold text-navy-900 mb-1">
              DL No
            </label>
            <input
              type="text"
              value={form.dl_no}
              onChange={(e) => setForm({ ...form, dl_no: e.target.value })}
              className="w-full border-2 border-slate-300 focus:border-navy-800 rounded-lg px-3 py-2 text-base outline-none"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-sm font-bold text-navy-900 mb-1">
              Address
            </label>
            <input
              type="text"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="w-full border-2 border-slate-300 focus:border-navy-800 rounded-lg px-3 py-2 text-base outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-bold text-navy-900 mb-1">
              Phone
            </label>
            <input
              type="text"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              placeholder="10-digit mobile"
              className="w-full border-2 border-slate-300 focus:border-navy-800 rounded-lg px-3 py-2 text-base outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-bold text-navy-900 mb-1">
              Remark (Trip Register)
            </label>
            <input
              type="text"
              value={form.remark}
              onChange={(e) => setForm({ ...form, remark: e.target.value })}
              placeholder="e.g. (Trip)"
              className="w-full border-2 border-slate-300 focus:border-navy-800 rounded-lg px-3 py-2 text-base outline-none"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-sm font-bold text-navy-900 mb-1">
              Engine No
            </label>
            <input
              type="text"
              value={form.engine_no}
              onChange={(e) => setForm({ ...form, engine_no: e.target.value })}
              className="w-full border-2 border-slate-300 focus:border-navy-800 rounded-lg px-3 py-2 text-base outline-none"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-sm font-bold text-navy-900 mb-1">
              Chassis No
            </label>
            <input
              type="text"
              value={form.chassis_no}
              onChange={(e) => setForm({ ...form, chassis_no: e.target.value })}
              className="w-full border-2 border-slate-300 focus:border-navy-800 rounded-lg px-3 py-2 text-base outline-none"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 pt-2">
          {editingId && (
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setEditingNo(null);
                setForm(emptyForm());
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
                ? 'Update Loading Advice'
                : 'Save Loading Advice'}
          </button>
        </div>
      </form>

      {/* Recent Loading Advices */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="bg-navy-50 text-navy-950 border-b border-navy-200 px-5 py-3 font-bold text-lg">
          Recent Loading Advices
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-base">
            <thead className="bg-slate-100 text-navy-900 text-sm uppercase">
              <tr>
                <th className="px-4 py-3">No</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">M/s</th>
                <th className="px-4 py-3">Vehicle No</th>
                <th className="px-4 py-3">From → To</th>
                <th className="px-4 py-3 text-right">Total</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {advices.map((a) => (
                <tr key={a.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-bold text-red-700">
                    #{a.advice_no}
                  </td>
                  <td className="px-4 py-3">{a.advice_date}</td>
                  <td className="px-4 py-3 font-semibold">{a.ms_name}</td>
                  <td className="px-4 py-3 font-mono uppercase">
                    {a.vehicle_no}
                  </td>
                  <td className="px-4 py-3">
                    {a.from_location} → {a.to_location}
                  </td>
                  <td className="px-4 py-3 text-right font-bold">
                    ₹{formatINR(a.total)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        onClick={() => onCreateBillFromAdvice(a)}
                        title="Create Commission Bill from this Loading Advice"
                        className="bg-emerald-700 hover:bg-emerald-800 text-white px-2.5 py-1.5 rounded text-sm font-semibold flex items-center gap-1"
                      >
                        <FilePlus2 className="w-4 h-4" />
                        Bill
                      </button>
                      <button
                        onClick={() => onPrintAdvice(a)}
                        title="Print A5"
                        className="bg-navy-800 hover:bg-navy-900 text-white px-2.5 py-1.5 rounded text-sm font-semibold flex items-center gap-1"
                      >
                        <Printer className="w-4 h-4" />
                        A5
                      </button>
                      <button
                        onClick={() => startEdit(a)}
                        title="Edit"
                        className="border border-slate-300 hover:bg-slate-100 p-1.5 rounded text-navy-900"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      {role === 'admin' && (
                        <button
                          onClick={() => handleDelete(a)}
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
              {advices.length === 0 && (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-8 text-center text-slate-500"
                  >
                    No loading advices yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Quick Add Party / Vehicle / Driver Modal */}
      {quickAdd && (
        <div className="fixed inset-0 z-50 bg-navy-950/70 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full border border-navy-200 overflow-hidden">
            <div className="bg-navy-900 text-white px-5 py-3.5 flex items-center justify-between">
              <h3 className="font-bold text-lg capitalize">
                Add New {quickAdd}
              </h3>
              <button
                type="button"
                onClick={() => setQuickAdd(null)}
                className="p-1 rounded-lg hover:bg-navy-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={handleQuickAddSave}
              onKeyDown={handleEnterToNextField}
              className="p-5 space-y-3.5"
            >
              {qaError && (
                <div className="bg-red-50 border border-red-300 text-red-900 px-3 py-2 rounded-lg text-sm font-bold">
                  {qaError}
                </div>
              )}

              {quickAdd === 'party' && (
                <>
                  <div>
                    <label className="block text-sm font-bold text-navy-900 mb-1">
                      Party / Transport Office Name *
                    </label>
                    <input
                      type="text"
                      required
                      autoFocus
                      value={qaParty.name}
                      onChange={(e) =>
                        setQaParty({ ...qaParty, name: e.target.value })
                      }
                      placeholder="e.g. SVT - OTUS"
                      className="w-full border-2 border-slate-300 focus:border-navy-800 rounded-lg px-3 py-2 text-base outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-navy-900 mb-1">
                      Place
                    </label>
                    <input
                      type="text"
                      value={qaParty.place}
                      onChange={(e) =>
                        setQaParty({ ...qaParty, place: e.target.value })
                      }
                      placeholder="e.g. Hosur"
                      className="w-full border-2 border-slate-300 focus:border-navy-800 rounded-lg px-3 py-2 text-base outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-navy-900 mb-1">
                      Phone
                    </label>
                    <input
                      type="text"
                      value={qaParty.phone}
                      onChange={(e) =>
                        setQaParty({ ...qaParty, phone: e.target.value })
                      }
                      className="w-full border-2 border-slate-300 focus:border-navy-800 rounded-lg px-3 py-2 text-base outline-none"
                    />
                  </div>
                </>
              )}

              {quickAdd === 'vehicle' && (
                <>
                  <div>
                    <label className="block text-sm font-bold text-navy-900 mb-1">
                      Vehicle No *
                    </label>
                    <input
                      type="text"
                      required
                      autoFocus
                      value={qaVehicle.vehicle_no}
                      onChange={(e) =>
                        setQaVehicle({
                          ...qaVehicle,
                          vehicle_no: e.target.value.toUpperCase(),
                        })
                      }
                      placeholder="e.g. TN 83 S 1014"
                      className="w-full border-2 border-slate-300 focus:border-navy-800 rounded-lg px-3 py-2 text-base uppercase font-mono outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-sm font-bold text-navy-900 mb-1">
                        Vehicle Type
                      </label>
                      <input
                        type="text"
                        value={qaVehicle.vehicle_type}
                        onChange={(e) =>
                          setQaVehicle({
                            ...qaVehicle,
                            vehicle_type: e.target.value,
                          })
                        }
                        placeholder="Pickup / Lorry"
                        className="w-full border-2 border-slate-300 focus:border-navy-800 rounded-lg px-3 py-2 text-base outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-bold text-navy-900 mb-1">
                        Owner Phone
                      </label>
                      <input
                        type="text"
                        value={qaVehicle.owner_phone}
                        onChange={(e) =>
                          setQaVehicle({
                            ...qaVehicle,
                            owner_phone: e.target.value,
                          })
                        }
                        className="w-full border-2 border-slate-300 focus:border-navy-800 rounded-lg px-3 py-2 text-base outline-none"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-navy-900 mb-1">
                      Owner Name
                    </label>
                    <input
                      type="text"
                      value={qaVehicle.owner_name}
                      onChange={(e) =>
                        setQaVehicle({
                          ...qaVehicle,
                          owner_name: e.target.value,
                        })
                      }
                      className="w-full border-2 border-slate-300 focus:border-navy-800 rounded-lg px-3 py-2 text-base outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-sm font-bold text-navy-900 mb-1">
                        Engine No
                      </label>
                      <input
                        type="text"
                        value={qaVehicle.engine_no}
                        onChange={(e) =>
                          setQaVehicle({
                            ...qaVehicle,
                            engine_no: e.target.value,
                          })
                        }
                        className="w-full border-2 border-slate-300 focus:border-navy-800 rounded-lg px-3 py-2 text-base outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-bold text-navy-900 mb-1">
                        Chassis No
                      </label>
                      <input
                        type="text"
                        value={qaVehicle.chassis_no}
                        onChange={(e) =>
                          setQaVehicle({
                            ...qaVehicle,
                            chassis_no: e.target.value,
                          })
                        }
                        className="w-full border-2 border-slate-300 focus:border-navy-800 rounded-lg px-3 py-2 text-base outline-none"
                      />
                    </div>
                  </div>
                </>
              )}

              {quickAdd === 'driver' && (
                <>
                  <div>
                    <label className="block text-sm font-bold text-navy-900 mb-1">
                      Driver Name *
                    </label>
                    <input
                      type="text"
                      required
                      autoFocus
                      value={qaDriver.name}
                      onChange={(e) =>
                        setQaDriver({ ...qaDriver, name: e.target.value })
                      }
                      className="w-full border-2 border-slate-300 focus:border-navy-800 rounded-lg px-3 py-2 text-base outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-navy-900 mb-1">
                      Place (at)
                    </label>
                    <input
                      type="text"
                      value={qaDriver.place}
                      onChange={(e) =>
                        setQaDriver({ ...qaDriver, place: e.target.value })
                      }
                      className="w-full border-2 border-slate-300 focus:border-navy-800 rounded-lg px-3 py-2 text-base outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-sm font-bold text-navy-900 mb-1">
                        DL No
                      </label>
                      <input
                        type="text"
                        value={qaDriver.dl_no}
                        onChange={(e) =>
                          setQaDriver({ ...qaDriver, dl_no: e.target.value })
                        }
                        className="w-full border-2 border-slate-300 focus:border-navy-800 rounded-lg px-3 py-2 text-base outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-bold text-navy-900 mb-1">
                        Phone
                      </label>
                      <input
                        type="text"
                        value={qaDriver.phone}
                        onChange={(e) =>
                          setQaDriver({ ...qaDriver, phone: e.target.value })
                        }
                        className="w-full border-2 border-slate-300 focus:border-navy-800 rounded-lg px-3 py-2 text-base outline-none"
                      />
                    </div>
                  </div>
                </>
              )}

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setQuickAdd(null)}
                  className="border border-slate-300 text-slate-700 font-bold px-4 py-2 rounded-lg text-sm"
                >
                  Cancel (Esc)
                </button>
                <button
                  type="submit"
                  disabled={qaSaving}
                  className="bg-navy-900 hover:bg-navy-800 disabled:opacity-60 text-white font-bold px-5 py-2 rounded-lg text-sm shadow"
                >
                  {qaSaving ? 'Saving...' : 'Save & Auto-Fill'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
