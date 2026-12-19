import React, { useState } from 'react';
import {
  Lock,
  Mail,
  AlertCircle,
  Eye,
  EyeOff,
  ShieldCheck,
  Printer,
  HardDriveDownload,
  Phone,
  MapPin,
} from 'lucide-react';
import { getSupabaseClient, isSupabaseConfigured } from '../lib/supabase';
import { handleEnterToNextField } from '../lib/enterNavigation';
import { BrandLogo } from '../components/BrandLogo';

interface LoginPageProps {
  onLoginSuccess: () => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onLoginSuccess }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fullName, setFullName] = useState('');
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);

    if (!isSupabaseConfigured) {
      setError(
        'Supabase URL and Anon Key are not configured in .env. Please configure them and restart.'
      );
      return;
    }

    if (!navigator.onLine) {
      setError('Internet connection is down. Connect to internet to sign in.');
      return;
    }

    setLoading(true);
    try {
      const supabase = getSupabaseClient();
      if (mode === 'login') {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInError) throw signInError;
        onLoginSuccess();
      } else {
        const { error: signUpError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: { full_name: fullName.trim() },
          },
        });
        if (signUpError) throw signUpError;
        setInfo(
          'Account created! If email confirmation is enabled in Supabase, confirm your email, then sign in.'
        );
        setMode('login');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-sky-50 via-slate-50 to-navy-100 flex items-center justify-center p-4 md:p-8">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-5xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 border border-slate-200">
        {/* Left Brand Panel (Light Sky-Navy) */}
        <div className="lg:col-span-5 bg-gradient-to-br from-navy-50 via-sky-50 to-blue-100/70 text-navy-950 p-8 md:p-10 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-slate-200">
          <div className="space-y-6">
            <div className="bg-white rounded-2xl p-4 border border-navy-100 shadow-sm flex flex-col items-center text-center">
              <BrandLogo className="w-56 h-32" />
              <div className="text-xs uppercase tracking-widest text-amber-700 font-extrabold mt-1">
                Proprietor: R. Logesh
              </div>
            </div>

            <div className="border-t border-navy-200 pt-5 space-y-2.5 text-sm text-slate-700">
              <div className="font-bold text-navy-900 text-base">
                Transport Contractors &amp; Commission Agent
              </div>
              <div className="flex items-start gap-2">
                <MapPin className="w-4 h-4 shrink-0 mt-0.5 text-navy-700" />
                <span>
                  No.25B-A4, Cherry Bakery Upstair, Brindavan Nagar, Gopi Garden
                  Circle, Bagalur Road, Hosur - 635109
                </span>
              </div>
              <div className="flex items-center gap-2 font-semibold text-navy-900">
                <Phone className="w-4 h-4 shrink-0 text-navy-700" />
                <span>97505 38838 • 93451 38838</span>
              </div>
            </div>

            <div className="space-y-3 pt-2">
              <div className="flex items-center gap-3 bg-white/80 border border-navy-100 rounded-xl p-3 shadow-sm">
                <ShieldCheck className="w-5 h-5 text-navy-700 shrink-0" />
                <div className="text-sm">
                  <div className="font-bold text-navy-950">
                    Confirmed Cloud Storage
                  </div>
                  <div className="text-slate-600 text-xs">
                    Database sequences &amp; strict role-based security
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-3 bg-white/80 border border-navy-100 rounded-xl p-3 shadow-sm">
                <Printer className="w-5 h-5 text-navy-700 shrink-0" />
                <div className="text-sm">
                  <div className="font-bold text-navy-950">
                    A5 Paper-Exact Printing
                  </div>
                  <div className="text-slate-600 text-xs">
                    Loading Advice &amp; Commission Bill with Tamil 5-day notice
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-3 bg-white/80 border border-navy-100 rounded-xl p-3 shadow-sm">
                <HardDriveDownload className="w-5 h-5 text-navy-700 shrink-0" />
                <div className="text-sm">
                  <div className="font-bold text-navy-950">
                    Weekly Verified Backups
                  </div>
                  <div className="text-slate-600 text-xs">
                    Auto-saved as JSON &amp; Excel to Documents\SriYogaBackups
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="text-xs text-slate-500 pt-6 border-t border-navy-200 mt-6 font-medium">
            Digital Ledger &amp; Commission Billing System
          </div>
        </div>

        {/* Right Sign-In Panel (White) */}
        <div className="lg:col-span-7 p-8 md:p-12 flex flex-col justify-center bg-white">
          <div className="max-w-md w-full mx-auto">
            <div className="mb-7">
              <span className="inline-block text-xs font-extrabold uppercase tracking-widest text-navy-700 bg-navy-50 border border-navy-200 px-3 py-1 rounded-full mb-3">
                {mode === 'login' ? 'Staff & Admin Portal' : 'Initial Setup'}
              </span>
              <h2 className="text-3xl font-extrabold text-navy-950">
                {mode === 'login' ? 'Sign In to Office' : 'Create Account'}
              </h2>
              <p className="text-slate-600 text-base mt-1">
                {mode === 'login'
                  ? 'Enter your Supabase credentials to open the ledger.'
                  : 'First account created automatically becomes Admin.'}
              </p>
            </div>

            <form
              onSubmit={handleSubmit}
              onKeyDown={handleEnterToNextField}
              className="space-y-5"
            >
              {error && (
                <div className="bg-red-50 border-2 border-red-300 text-red-800 px-4 py-3 rounded-xl text-sm font-semibold flex items-start gap-2.5">
                  <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-red-600" />
                  <span>{error}</span>
                </div>
              )}

              {info && (
                <div className="bg-emerald-50 border-2 border-emerald-300 text-emerald-900 px-4 py-3 rounded-xl text-sm font-semibold">
                  {info}
                </div>
              )}

              {mode === 'signup' && (
                <div>
                  <label className="block text-sm font-bold text-navy-900 mb-1.5">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    autoFocus
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. R. Logesh"
                    className="w-full border-2 border-slate-300 focus:border-navy-800 rounded-xl px-4 py-3 text-base outline-none transition"
                  />
                </div>
              )}

              <div>
                <label className="block text-sm font-bold text-navy-900 mb-1.5">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-5 h-5 text-slate-400 absolute left-3.5 top-3.5" />
                  <input
                    type="email"
                    required
                    autoFocus={mode === 'login'}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="logesh.sriyoga@gmail.com"
                    className="w-full border-2 border-slate-300 focus:border-navy-800 rounded-xl pl-11 pr-4 py-3 text-base outline-none transition"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-bold text-navy-900 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-5 h-5 text-slate-400 absolute left-3.5 top-3.5" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full border-2 border-slate-300 focus:border-navy-800 rounded-xl pl-11 pr-12 py-3 text-base outline-none transition"
                  />
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3.5 top-3 text-slate-400 hover:text-navy-900 p-0.5"
                    title={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? (
                      <EyeOff className="w-5 h-5" />
                    ) : (
                      <Eye className="w-5 h-5" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-navy-900 hover:bg-navy-800 disabled:opacity-60 text-white font-bold text-lg py-3.5 rounded-xl transition shadow-lg shadow-navy-900/20"
              >
                {loading
                  ? 'Signing In...'
                  : mode === 'login'
                    ? 'Sign In'
                    : 'Create Account'}
              </button>

              <div className="text-center pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setMode(mode === 'login' ? 'signup' : 'login');
                    setError(null);
                    setInfo(null);
                  }}
                  className="text-sm font-bold text-navy-700 hover:text-navy-950 hover:underline"
                >
                  {mode === 'login'
                    ? 'First time setup? Create an account'
                    : 'Already have an account? Sign in'}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
