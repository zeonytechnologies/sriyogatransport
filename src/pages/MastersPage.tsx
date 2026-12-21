import React, { useEffect, useState } from 'react';
import {
  Trash2,
  CheckCircle2,
  AlertCircle,
  Edit3,
  RotateCcw,
} from 'lucide-react';
import { getSupabaseClient, isNetworkError } from '../lib/supabase';
import { handleEnterToNextField } from '../lib/enterNavigation';
import type { Driver, Party, UserRole, Vehicle } from '../types/database';

interface MastersPageProps {
  role: UserRole;
  onNetworkError: (msg: string | null) => void;
}

export const MastersPage: React.FC<MastersPageProps> = ({
  role,
  onNetworkError,
}) => {
  const [tab, setTab] = useState<'parties' | 'vehicles' | 'drivers'>('parties');
  const [parties, setParties] = useState<Party[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [drivers, setDrivers] = useState<Driver[]>([]);

  const [editingPartyId, setEditingPartyId] = useState<string | null>(null);
  const [editingVehicleId, setEditingVehicleId] = useState<string | null>(null);
  const [editingDriverId, setEditingDriverId] = useState<string | null>(null);

  const [partyForm, setPartyForm] = useState({
    name: '',
    place: '',
    phone: '',
    address: '',
  });
  const [vehicleForm, setVehicleForm] = useState({
    vehicle_no: '',
    vehicle_type: '',
    owner_name: '',
    owner_phone: '',
    engine_no: '',
    chassis_no: '',
  });
  const [driverForm, setDriverForm] = useState({
    name: '',
    place: '',
    dl_no: '',
    phone: '',
  });

  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const loadAll = async () => {
    try {
      const supabase = getSupabaseClient();
      const [p, v, d] = await Promise.all([
        supabase.from('parties').select('*').order('name'),
        supabase.from('vehicles').select('*').order('vehicle_no'),
        supabase.from('drivers').select('*').order('name'),
      ]);
      if (p.error) throw p.error;
      if (v.error) throw v.error;
      if (d.error) throw d.error;
      onNetworkError(null);
      setParties((p.data ?? []) as Party[]);
      setVehicles((v.data ?? []) as Vehicle[]);
      setDrivers((d.data ?? []) as Driver[]);
    } catch (e) {
      if (isNetworkError(e)) onNetworkError('Internet may be down');
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const saveParty = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setErr(null);
    try {
      const supabase = getSupabaseClient();
      const payload = {
        name: partyForm.name.trim(),
        place: partyForm.place.trim(),
        phone: partyForm.phone.trim(),
        address: partyForm.address.trim(),
      };
      if (editingPartyId) {
        const { error } = await supabase
          .from('parties')
          .update(payload)
          .eq('id', editingPartyId);
        if (error) throw error;
        setMsg('Party updated!');
        setEditingPartyId(null);
      } else {
        const { error } = await supabase.from('parties').insert(payload);
        if (error) throw error;
        setMsg('Party saved!');
      }
      setPartyForm({ name: '', place: '', phone: '', address: '' });
      loadAll();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Save failed');
    }
  };

  const saveVehicle = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setErr(null);
    try {
      const supabase = getSupabaseClient();
      const payload = {
        vehicle_no: vehicleForm.vehicle_no.trim().toUpperCase(),
        vehicle_type: vehicleForm.vehicle_type.trim(),
        owner_name: vehicleForm.owner_name.trim(),
        owner_phone: vehicleForm.owner_phone.trim(),
        engine_no: vehicleForm.engine_no.trim(),
        chassis_no: vehicleForm.chassis_no.trim(),
      };
      if (editingVehicleId) {
        const { error } = await supabase
          .from('vehicles')
          .update(payload)
          .eq('id', editingVehicleId);
        if (error) throw error;
        setMsg('Vehicle updated!');
        setEditingVehicleId(null);
      } else {
        const { error } = await supabase.from('vehicles').insert(payload);
        if (error) throw error;
        setMsg('Vehicle saved!');
      }
      setVehicleForm({
        vehicle_no: '',
        vehicle_type: '',
        owner_name: '',
        owner_phone: '',
        engine_no: '',
        chassis_no: '',
      });
      loadAll();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Save failed');
    }
  };

  const saveDriver = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setErr(null);
    try {
      const supabase = getSupabaseClient();
      const payload = {
        name: driverForm.name.trim(),
        place: driverForm.place.trim(),
        dl_no: driverForm.dl_no.trim(),
        phone: driverForm.phone.trim(),
      };
      if (editingDriverId) {
        const { error } = await supabase
          .from('drivers')
          .update(payload)
          .eq('id', editingDriverId);
        if (error) throw error;
        setMsg('Driver updated!');
        setEditingDriverId(null);
      } else {
        const { error } = await supabase.from('drivers').insert(payload);
        if (error) throw error;
        setMsg('Driver saved!');
      }
      setDriverForm({ name: '', place: '', dl_no: '', phone: '' });
      loadAll();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Save failed');
    }
  };

  const deleteRow = async (
    table: 'parties' | 'vehicles' | 'drivers',
    id: string
  ) => {
    if (role !== 'admin') return;
    if (!window.confirm('Delete this record?')) return;
    const supabase = getSupabaseClient();
    const { error } = await supabase.from(table).delete().eq('id', id);
    if (error) setErr(error.message);
    else loadAll();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-slate-600 text-base">
          Save &amp; edit frequent Parties, Vehicles, and Drivers for 1-click auto-fill.
        </p>
        <div className="inline-flex rounded-xl bg-navy-100 p-1">
          {(['parties', 'vehicles', 'drivers'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`px-5 py-2 rounded-lg font-bold capitalize text-base ${
                tab === t
                  ? 'bg-navy-900 text-white'
                  : 'text-navy-900 hover:bg-navy-200'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {msg && (
        <div className="bg-emerald-50 border border-emerald-400 text-emerald-900 px-4 py-3 rounded-lg font-bold flex items-center gap-2">
          <CheckCircle2 className="w-5 h-5" />
          {msg}
        </div>
      )}
      {err && (
        <div className="bg-red-50 border border-red-400 text-red-900 px-4 py-3 rounded-lg font-bold flex items-center gap-2">
          <AlertCircle className="w-5 h-5" />
          {err}
        </div>
      )}

      {tab === 'parties' && (
        <>
          <form
            onSubmit={saveParty}
            onKeyDown={handleEnterToNextField}
            className="bg-white p-5 rounded-xl border border-slate-200 grid grid-cols-1 md:grid-cols-5 gap-4"
          >
            <input
              required
              placeholder="Party / Transport Office Name *"
              value={partyForm.name}
              onChange={(e) =>
                setPartyForm({ ...partyForm, name: e.target.value })
              }
              className="border-2 border-slate-300 rounded-lg px-3 py-2 text-base"
            />
            <input
              placeholder="Place (e.g. Hosur)"
              value={partyForm.place}
              onChange={(e) =>
                setPartyForm({ ...partyForm, place: e.target.value })
              }
              className="border-2 border-slate-300 rounded-lg px-3 py-2 text-base"
            />
            <input
              placeholder="Phone"
              value={partyForm.phone}
              onChange={(e) =>
                setPartyForm({ ...partyForm, phone: e.target.value })
              }
              className="border-2 border-slate-300 rounded-lg px-3 py-2 text-base"
            />
            <input
              placeholder="Address"
              value={partyForm.address}
              onChange={(e) =>
                setPartyForm({ ...partyForm, address: e.target.value })
              }
              className="border-2 border-slate-300 rounded-lg px-3 py-2 text-base"
            />
            <div className="flex gap-2">
              <button
                type="submit"
                className="flex-1 bg-navy-900 hover:bg-navy-800 text-white font-bold rounded-lg px-4 py-2 text-base"
              >
                {editingPartyId ? 'Update Party' : 'Add Party'}
              </button>
              {editingPartyId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingPartyId(null);
                    setPartyForm({ name: '', place: '', phone: '', address: '' });
                  }}
                  className="border border-slate-300 px-3 rounded-lg text-slate-600 hover:bg-slate-100"
                  title="Cancel Edit"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              )}
            </div>
          </form>

          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <table className="w-full text-left text-base">
              <thead className="bg-navy-50 text-navy-900 border-b-2 border-navy-200 text-sm uppercase">
                <tr>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Place</th>
                  <th className="px-4 py-3">Phone</th>
                  <th className="px-4 py-3">Address</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {parties.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-semibold">{p.name}</td>
                    <td className="px-4 py-2.5">{p.place}</td>
                    <td className="px-4 py-2.5">{p.phone}</td>
                    <td className="px-4 py-2.5 text-sm text-slate-600">
                      {p.address}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          onClick={() => {
                            setEditingPartyId(p.id);
                            setPartyForm({
                              name: p.name,
                              place: p.place,
                              phone: p.phone,
                              address: p.address,
                            });
                          }}
                          className="border border-slate-300 hover:bg-slate-100 p-1.5 rounded text-navy-900"
                          title="Edit Party"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        {role === 'admin' && (
                          <button
                            onClick={() => deleteRow('parties', p.id)}
                            className="border border-red-200 hover:bg-red-50 p-1.5 rounded text-red-700"
                            title="Delete (Admin only)"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {tab === 'vehicles' && (
        <>
          <form
            onSubmit={saveVehicle}
            onKeyDown={handleEnterToNextField}
            className="bg-white p-5 rounded-xl border border-slate-200 grid grid-cols-1 md:grid-cols-3 gap-4"
          >
            <input
              required
              placeholder="Vehicle No * (e.g. TN 83 S 1014)"
              value={vehicleForm.vehicle_no}
              onChange={(e) =>
                setVehicleForm({
                  ...vehicleForm,
                  vehicle_no: e.target.value.toUpperCase(),
                })
              }
              className="border-2 border-slate-300 rounded-lg px-3 py-2 text-base uppercase font-mono"
            />
            <input
              placeholder="Type (e.g. Pickup)"
              value={vehicleForm.vehicle_type}
              onChange={(e) =>
                setVehicleForm({ ...vehicleForm, vehicle_type: e.target.value })
              }
              className="border-2 border-slate-300 rounded-lg px-3 py-2 text-base"
            />
            <input
              placeholder="Owner Name"
              value={vehicleForm.owner_name}
              onChange={(e) =>
                setVehicleForm({ ...vehicleForm, owner_name: e.target.value })
              }
              className="border-2 border-slate-300 rounded-lg px-3 py-2 text-base"
            />
            <input
              placeholder="Owner Phone"
              value={vehicleForm.owner_phone}
              onChange={(e) =>
                setVehicleForm({ ...vehicleForm, owner_phone: e.target.value })
              }
              className="border-2 border-slate-300 rounded-lg px-3 py-2 text-base"
            />
            <input
              placeholder="Engine No"
              value={vehicleForm.engine_no}
              onChange={(e) =>
                setVehicleForm({ ...vehicleForm, engine_no: e.target.value })
              }
              className="border-2 border-slate-300 rounded-lg px-3 py-2 text-base"
            />
            <div className="flex gap-2">
              <input
                placeholder="Chassis No"
                value={vehicleForm.chassis_no}
                onChange={(e) =>
                  setVehicleForm({ ...vehicleForm, chassis_no: e.target.value })
                }
                className="flex-1 border-2 border-slate-300 rounded-lg px-3 py-2 text-base"
              />
              <button
                type="submit"
                className="bg-navy-900 hover:bg-navy-800 text-white font-bold rounded-lg px-4 py-2 text-base"
              >
                {editingVehicleId ? 'Update' : 'Add Vehicle'}
              </button>
              {editingVehicleId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingVehicleId(null);
                    setVehicleForm({
                      vehicle_no: '',
                      vehicle_type: '',
                      owner_name: '',
                      owner_phone: '',
                      engine_no: '',
                      chassis_no: '',
                    });
                  }}
                  className="border border-slate-300 px-3 rounded-lg text-slate-600 hover:bg-slate-100"
                  title="Cancel Edit"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              )}
            </div>
          </form>

          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <table className="w-full text-left text-base">
              <thead className="bg-navy-50 text-navy-900 border-b-2 border-navy-200 text-sm uppercase">
                <tr>
                  <th className="px-4 py-3">Vehicle No</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Owner</th>
                  <th className="px-4 py-3">Phone</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {vehicles.map((v) => (
                  <tr key={v.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-mono font-bold">
                      {v.vehicle_no}
                    </td>
                    <td className="px-4 py-2.5">{v.vehicle_type}</td>
                    <td className="px-4 py-2.5">{v.owner_name}</td>
                    <td className="px-4 py-2.5">{v.owner_phone}</td>
                    <td className="px-4 py-2.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          onClick={() => {
                            setEditingVehicleId(v.id);
                            setVehicleForm({
                              vehicle_no: v.vehicle_no,
                              vehicle_type: v.vehicle_type,
                              owner_name: v.owner_name,
                              owner_phone: v.owner_phone,
                              engine_no: v.engine_no,
                              chassis_no: v.chassis_no,
                            });
                          }}
                          className="border border-slate-300 hover:bg-slate-100 p-1.5 rounded text-navy-900"
                          title="Edit Vehicle"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        {role === 'admin' && (
                          <button
                            onClick={() => deleteRow('vehicles', v.id)}
                            className="border border-red-200 hover:bg-red-50 p-1.5 rounded text-red-700"
                            title="Delete (Admin only)"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {tab === 'drivers' && (
        <>
          <form
            onSubmit={saveDriver}
            onKeyDown={handleEnterToNextField}
            className="bg-white p-5 rounded-xl border border-slate-200 grid grid-cols-1 md:grid-cols-5 gap-4"
          >
            <input
              required
              placeholder="Driver Name *"
              value={driverForm.name}
              onChange={(e) =>
                setDriverForm({ ...driverForm, name: e.target.value })
              }
              className="border-2 border-slate-300 rounded-lg px-3 py-2 text-base"
            />
            <input
              placeholder="Place"
              value={driverForm.place}
              onChange={(e) =>
                setDriverForm({ ...driverForm, place: e.target.value })
              }
              className="border-2 border-slate-300 rounded-lg px-3 py-2 text-base"
            />
            <input
              placeholder="DL No"
              value={driverForm.dl_no}
              onChange={(e) =>
                setDriverForm({ ...driverForm, dl_no: e.target.value })
              }
              className="border-2 border-slate-300 rounded-lg px-3 py-2 text-base"
            />
            <input
              placeholder="Phone"
              value={driverForm.phone}
              onChange={(e) =>
                setDriverForm({ ...driverForm, phone: e.target.value })
              }
              className="border-2 border-slate-300 rounded-lg px-3 py-2 text-base"
            />
            <div className="flex gap-2">
              <button
                type="submit"
                className="flex-1 bg-navy-900 hover:bg-navy-800 text-white font-bold rounded-lg px-4 py-2 text-base"
              >
                {editingDriverId ? 'Update Driver' : 'Add Driver'}
              </button>
              {editingDriverId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingDriverId(null);
                    setDriverForm({ name: '', place: '', dl_no: '', phone: '' });
                  }}
                  className="border border-slate-300 px-3 rounded-lg text-slate-600 hover:bg-slate-100"
                  title="Cancel Edit"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              )}
            </div>
          </form>

          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <table className="w-full text-left text-base">
              <thead className="bg-navy-50 text-navy-900 border-b-2 border-navy-200 text-sm uppercase">
                <tr>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Place</th>
                  <th className="px-4 py-3">DL No</th>
                  <th className="px-4 py-3">Phone</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {drivers.map((d) => (
                  <tr key={d.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-semibold">{d.name}</td>
                    <td className="px-4 py-2.5">{d.place}</td>
                    <td className="px-4 py-2.5">{d.dl_no}</td>
                    <td className="px-4 py-2.5">{d.phone}</td>
                    <td className="px-4 py-2.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          onClick={() => {
                            setEditingDriverId(d.id);
                            setDriverForm({
                              name: d.name,
                              place: d.place,
                              dl_no: d.dl_no,
                              phone: d.phone,
                            });
                          }}
                          className="border border-slate-300 hover:bg-slate-100 p-1.5 rounded text-navy-900"
                          title="Edit Driver"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        {role === 'admin' && (
                          <button
                            onClick={() => deleteRow('drivers', d.id)}
                            className="border border-red-200 hover:bg-red-50 p-1.5 rounded text-red-700"
                            title="Delete (Admin only)"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
};
