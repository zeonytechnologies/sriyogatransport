import React, { useEffect, useState } from 'react';
import {
  UserPlus,
  Shield,
  CheckCircle2,
  AlertCircle,
  Search,
  UserCheck,
  UserX,
  Eye,
  EyeOff,
  Edit3,
  X,
} from 'lucide-react';
import {
  createEphemeralSupabaseClient,
  getSupabaseClient,
  isNetworkError,
} from '../lib/supabase';
import { handleEnterToNextField } from '../lib/enterNavigation';
import type { Profile, UserRole } from '../types/database';

interface UserManagementPageProps {
  role: UserRole;
  currentUserId: string | null;
  onNetworkError: (msg: string | null) => void;
}

export const UserManagementPage: React.FC<UserManagementPageProps> = ({
  role,
  currentUserId,
  onNetworkError,
}) => {
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [search, setSearch] = useState('');

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [newRole, setNewRole] = useState<UserRole>('staff');

  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const [editingUser, setEditingUser] = useState<Profile | null>(null);
  const [editName, setEditName] = useState('');
  const [editRole, setEditRole] = useState<UserRole>('staff');
  const [editActive, setEditActive] = useState(true);

  const loadProfiles = async () => {
    try {
      const supabase = getSupabaseClient();
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: true });
      if (error) throw error;
      onNetworkError(null);
      setProfiles((data ?? []) as Profile[]);
    } catch (e) {
      if (isNetworkError(e)) {
        onNetworkError('Unable to load users — internet may be down');
      }
    }
  };

  useEffect(() => {
    loadProfiles();
  }, []);

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (role !== 'admin') return;
    setMsg(null);
    setErr(null);

    if (!navigator.onLine) {
      setErr('Internet is down! Connect to internet before adding a user.');
      return;
    }

    setBusy(true);
    try {
      const ephemeral = createEphemeralSupabaseClient();
      const { data, error } = await ephemeral.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            full_name: fullName.trim(),
            role: newRole,
          },
        },
      });
      if (error) throw error;

      // Ensure profile role matches if trigger created it
      if (data.user) {
        const supabase = getSupabaseClient();
        await supabase
          .from('profiles')
          .update({ role: newRole, full_name: fullName.trim() })
          .eq('id', data.user.id);
      }

      setMsg(
        `User "${fullName.trim() || email.trim()}" created as ${newRole.toUpperCase()}!${
          !data.session
            ? ' (If email confirmation is ON in Supabase, confirm them in Supabase Dashboard → Authentication → Users.)'
            : ''
        }`
      );
      setFullName('');
      setEmail('');
      setPassword('');
      setNewRole('staff');
      await loadProfiles();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to create user.');
    } finally {
      setBusy(false);
    }
  };

  const openEditUser = (p: Profile) => {
    setEditingUser(p);
    setEditName(p.full_name);
    setEditRole(p.role);
    setEditActive(p.is_active);
  };

  const handleSaveEditUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser || role !== 'admin') return;
    setMsg(null);
    setErr(null);
    setBusy(true);
    try {
      const supabase = getSupabaseClient();
      const { error } = await supabase
        .from('profiles')
        .update({
          full_name: editName.trim(),
          role: editRole,
          is_active:
            editingUser.id === currentUserId ? true : editActive,
        })
        .eq('id', editingUser.id);
      if (error) throw error;
      setMsg(`Updated user "${editName.trim() || editingUser.email}"!`);
      setEditingUser(null);
      await loadProfiles();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to update user.');
    } finally {
      setBusy(false);
    }
  };

  const toggleRole = async (p: Profile) => {
    if (role !== 'admin') return;
    setMsg(null);
    setErr(null);
    const nextRole: UserRole = p.role === 'admin' ? 'staff' : 'admin';
    try {
      const supabase = getSupabaseClient();
      const { error } = await supabase
        .from('profiles')
        .update({ role: nextRole })
        .eq('id', p.id);
      if (error) throw error;
      setMsg(`Updated ${p.email} role to ${nextRole.toUpperCase()}.`);
      await loadProfiles();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to update role.');
    }
  };

  const toggleActive = async (p: Profile) => {
    if (role !== 'admin') return;
    if (p.id === currentUserId) {
      setErr('You cannot deactivate your own currently signed-in account.');
      return;
    }
    setMsg(null);
    setErr(null);
    try {
      const supabase = getSupabaseClient();
      const { error } = await supabase
        .from('profiles')
        .update({ is_active: !p.is_active })
        .eq('id', p.id);
      if (error) throw error;
      setMsg(
        `${p.email} is now ${!p.is_active ? 'ACTIVE' : 'DEACTIVATED'}.`
      );
      await loadProfiles();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to update status.');
    }
  };

  const q = search.trim().toLowerCase();
  const filtered = profiles.filter(
    (p) =>
      !q ||
      p.email.toLowerCase().includes(q) ||
      p.full_name.toLowerCase().includes(q) ||
      p.role.toLowerCase().includes(q)
  );

  if (role !== 'admin') {
    return (
      <div className="bg-amber-50 border border-amber-300 text-amber-900 p-6 rounded-xl font-bold">
        Only Admin users can add or manage user accounts.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <p className="text-slate-600 text-base">
        Create staff or admin logins, change roles, or deactivate accounts.
      </p>

      {msg && (
        <div className="bg-emerald-50 border-2 border-emerald-500 text-emerald-900 px-5 py-3.5 rounded-xl font-bold flex items-center gap-2.5">
          <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-600" />
          <span>{msg}</span>
        </div>
      )}
      {err && (
        <div className="bg-red-50 border-2 border-red-500 text-red-900 px-5 py-3.5 rounded-xl font-bold flex items-center gap-2.5">
          <AlertCircle className="w-5 h-5 shrink-0 text-red-600" />
          <span>{err}</span>
        </div>
      )}

      {/* Add New User Form */}
      <form
        onSubmit={handleAddUser}
        onKeyDown={handleEnterToNextField}
        className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-4"
      >
        <div className="flex items-center gap-2 font-extrabold text-lg text-navy-950">
          <UserPlus className="w-5 h-5 text-navy-700" />
          Add New User
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-sm font-bold text-navy-900 mb-1">
              Full Name *
            </label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g. Karthik (Staff)"
              className="w-full border-2 border-slate-300 focus:border-navy-800 rounded-lg px-3 py-2 text-base outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-bold text-navy-900 mb-1">
              Email Address *
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="staff@gmail.com"
              className="w-full border-2 border-slate-300 focus:border-navy-800 rounded-lg px-3 py-2 text-base outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-bold text-navy-900 mb-1">
              Password * (min 6)
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••"
                className="w-full border-2 border-slate-300 focus:border-navy-800 rounded-lg pl-3 pr-10 py-2 text-base outline-none"
              />
              <button
                type="button"
                tabIndex={-1}
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-2.5 top-2.5 text-slate-400 hover:text-navy-900"
              >
                {showPassword ? (
                  <EyeOff className="w-5 h-5" />
                ) : (
                  <Eye className="w-5 h-5" />
                )}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-sm font-bold text-navy-900 mb-1">
              Role *
            </label>
            <select
              value={newRole}
              onChange={(e) => setNewRole(e.target.value as UserRole)}
              className="w-full border-2 border-slate-300 focus:border-navy-800 rounded-lg px-3 py-2 text-base bg-white outline-none"
            >
              <option value="staff">Staff (Create / Edit / Print)</option>
              <option value="admin">Admin (Full Access + Delete)</option>
            </select>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={busy}
            className="bg-navy-900 hover:bg-navy-800 disabled:opacity-60 text-white font-bold px-6 py-2.5 rounded-lg text-base shadow"
          >
            {busy ? 'Creating User...' : 'Create User'}
          </button>
        </div>
      </form>

      {/* Manage Existing Users */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="bg-navy-50 text-navy-950 border-b border-navy-200 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 font-bold text-lg">
            <Shield className="w-5 h-5 text-navy-800" />
            Manage Users ({filtered.length})
          </div>
          <div className="relative min-w-[240px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, email, role..."
              className="w-full bg-white border border-slate-300 rounded-lg pl-9 pr-3 py-1.5 text-sm outline-none focus:border-navy-800"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-base">
            <thead className="bg-slate-50 text-navy-900 border-b border-slate-200 text-xs uppercase">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filtered.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-bold text-navy-950">
                    {p.full_name || '-'}
                    {p.id === currentUserId && (
                      <span className="ml-2 text-xs bg-navy-100 text-navy-800 px-2 py-0.5 rounded-full">
                        You
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">{p.email}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`text-xs font-extrabold uppercase px-2.5 py-1 rounded-full ${
                        p.role === 'admin'
                          ? 'bg-amber-100 text-amber-900'
                          : 'bg-navy-100 text-navy-900'
                      }`}
                    >
                      {p.role}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    {p.is_active ? (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
                        <UserCheck className="w-3.5 h-3.5" /> Active
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-red-700 bg-red-50 px-2.5 py-1 rounded-full">
                        <UserX className="w-3.5 h-3.5" /> Disabled
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        onClick={() => openEditUser(p)}
                        className="border border-slate-300 text-navy-900 hover:bg-slate-100 p-1.5 rounded-lg"
                        title="Edit User"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => toggleRole(p)}
                        className="border border-navy-800 text-navy-900 hover:bg-navy-50 px-3 py-1 rounded-lg text-sm font-bold"
                      >
                        Make {p.role === 'admin' ? 'Staff' : 'Admin'}
                      </button>
                      {p.id !== currentUserId && (
                        <button
                          onClick={() => toggleActive(p)}
                          className={`px-3 py-1 rounded-lg text-sm font-bold border ${
                            p.is_active
                              ? 'border-red-300 text-red-700 hover:bg-red-50'
                              : 'border-emerald-300 text-emerald-700 hover:bg-emerald-50'
                          }`}
                        >
                          {p.is_active ? 'Disable' : 'Activate'}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td
                    colSpan={5}
                    className="px-4 py-8 text-center text-slate-500"
                  >
                    No users found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit User Modal */}
      {editingUser && (
        <div className="fixed inset-0 z-50 bg-navy-950/70 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full border border-navy-200 overflow-hidden">
            <div className="bg-navy-900 text-white px-5 py-3.5 flex items-center justify-between">
              <h3 className="font-bold text-lg">Edit User</h3>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="p-1 rounded-lg hover:bg-navy-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form
              onSubmit={handleSaveEditUser}
              onKeyDown={handleEnterToNextField}
              className="p-5 space-y-4"
            >
              <div>
                <label className="block text-sm font-bold text-slate-500 mb-1">
                  Email
                </label>
                <input
                  type="text"
                  disabled
                  value={editingUser.email}
                  className="w-full bg-slate-100 border border-slate-200 rounded-lg px-3 py-2 text-base text-slate-600"
                />
              </div>
              <div>
                <label className="block text-sm font-bold text-navy-900 mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full border-2 border-slate-300 focus:border-navy-800 rounded-lg px-3 py-2 text-base outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-bold text-navy-900 mb-1">
                  Role *
                </label>
                <select
                  value={editRole}
                  onChange={(e) => setEditRole(e.target.value as UserRole)}
                  className="w-full border-2 border-slate-300 focus:border-navy-800 rounded-lg px-3 py-2 text-base bg-white outline-none"
                >
                  <option value="staff">Staff</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
              {editingUser.id !== currentUserId && (
                <label className="inline-flex items-center gap-2 text-sm font-bold text-navy-900 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editActive}
                    onChange={(e) => setEditActive(e.target.checked)}
                    className="w-4 h-4 accent-navy-900"
                  />
                  Account Active
                </label>
              )}
              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="border border-slate-300 text-slate-700 font-bold px-4 py-2 rounded-lg text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="bg-navy-900 hover:bg-navy-800 disabled:opacity-60 text-white font-bold px-5 py-2 rounded-lg text-sm shadow"
                >
                  {busy ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
