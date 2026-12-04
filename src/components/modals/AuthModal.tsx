import React, { useState } from 'react';
import { LogIn, UserPlus, KeyRound, X, AlertCircle, CheckCircle2, Mail } from 'lucide-react';
import { isSupabaseConfigured, supabase } from '../../utils/supabaseClient';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
}

type AuthMode = 'signin' | 'signup' | 'reset';

export const AuthModal: React.FC<AuthModalProps> = ({ open, onClose }) => {
  const [mode, setMode] = useState<AuthMode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [institution, setInstitution] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  if (!open) return null;

  const redirectTo = window.location.origin + window.location.pathname;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setError(null);
    setInfo(null);
    setLoading(true);

    try {
      if (mode === 'signin') {
        const { error: err } = await supabase.auth.signInWithPassword({ email, password });
        if (err) throw err;
        onClose();
      } else if (mode === 'signup') {
        const { data, error: err } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: redirectTo,
            data: {
              full_name: fullName.trim() || undefined,
              institution: institution.trim() || undefined,
            },
          },
        });
        if (err) throw err;
        if (data.session) {
          onClose();
        } else {
          setInfo('Registration successful! Please check your email inbox to confirm your account.');
        }
      } else {
        const { error: err } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });
        if (err) throw err;
        setInfo('Password reset link sent! Please check your email.');
      }
    } catch (err: any) {
      setError(err?.message || String(err));
    } finally {
      setLoading(false);
    }
  };

  const handleOAuth = async (provider: 'google' | 'github') => {
    if (!supabase) return;
    setError(null);
    const { error: err } = await supabase.auth.signInWithOAuth({
      provider,
      options: { redirectTo },
    });
    if (err) setError(err.message);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div
        className="w-full max-w-md rounded-xl border shadow-2xl p-5 space-y-4 text-xs"
        style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-color)' }}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {mode === 'signin' && <LogIn className="w-5 h-5 text-blue-600" />}
            {mode === 'signup' && <UserPlus className="w-5 h-5 text-blue-600" />}
            {mode === 'reset' && <KeyRound className="w-5 h-5 text-blue-600" />}
            <div>
              <h2 className="font-bold text-sm">
                {mode === 'signin'
                  ? 'Sign In to Gamma QA Cloud'
                  : mode === 'signup'
                  ? 'Create QA Account'
                  : 'Reset Password'}
              </h2>
              <p className="opacity-70 text-[11px]">Sync your Gamma QA records across devices</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded hover:bg-slate-500/10">
            <X className="w-4 h-4" />
          </button>
        </div>

        {!isSupabaseConfigured ? (
          <div
            className="p-3.5 rounded-lg border space-y-2 text-xs leading-relaxed"
            style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}
          >
            <div className="font-bold text-amber-600 flex items-center gap-1.5">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>Supabase is not configured yet</span>
            </div>
            <p className="opacity-85">
              To enable public registration &amp; cloud QA history:
            </p>
            <ol className="list-decimal list-inside space-y-1 opacity-85">
              <li>Create a free project at <strong>supabase.com</strong>.</li>
              <li>
                Add <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> to{' '}
                <code>.env.local</code> (local) or GitHub Repository Secrets (GitHub Pages).
              </li>
              <li>
                Run <code>supabase_schema.sql</code> in Supabase SQL Editor to enable Cloud QA History.
              </li>
            </ol>
          </div>
        ) : (
          <>
            {/* Mode switcher */}
            <div
              className="grid grid-cols-2 gap-1 p-1 rounded-lg border"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}
            >
              <button
                type="button"
                onClick={() => {
                  setMode('signin');
                  setError(null);
                  setInfo(null);
                }}
                className={`py-1.5 rounded-md font-semibold transition ${
                  mode === 'signin' ? 'bg-blue-600 text-white' : 'opacity-75 hover:opacity-100'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('signup');
                  setError(null);
                  setInfo(null);
                }}
                className={`py-1.5 rounded-md font-semibold transition ${
                  mode === 'signup' ? 'bg-blue-600 text-white' : 'opacity-75 hover:opacity-100'
                }`}
              >
                Register
              </button>
            </div>

            {error && (
              <div className="p-2.5 rounded-lg bg-rose-500/10 text-rose-600 flex items-start gap-1.5">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {info && (
              <div className="p-2.5 rounded-lg bg-emerald-500/10 text-emerald-600 flex items-start gap-1.5">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{info}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-2.5">
              {mode === 'signup' && (
                <>
                  <div>
                    <label className="block opacity-75 mb-1 font-medium">Full Name</label>
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g. Dr. Nguyen Van A"
                      className="w-full px-2.5 py-1.5 rounded border"
                      style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}
                    />
                  </div>
                  <div>
                    <label className="block opacity-75 mb-1 font-medium">Hospital / Department</label>
                    <input
                      type="text"
                      value={institution}
                      onChange={(e) => setInstitution(e.target.value)}
                      placeholder="e.g. Radiation Oncology Dept"
                      className="w-full px-2.5 py-1.5 rounded border"
                      style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}
                    />
                  </div>
                </>
              )}

              <div>
                <label className="block opacity-75 mb-1 font-medium">Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="physicist@hospital.org"
                  className="w-full px-2.5 py-1.5 rounded border"
                  style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}
                />
              </div>

              {mode !== 'reset' && (
                <div>
                  <label className="block opacity-75 mb-1 font-medium">Password</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 6 characters"
                    className="w-full px-2.5 py-1.5 rounded border"
                    style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2 rounded-lg bg-blue-600 text-white font-semibold hover:bg-blue-700 disabled:opacity-50"
              >
                {loading
                  ? 'Please wait…'
                  : mode === 'signin'
                  ? 'Sign In'
                  : mode === 'signup'
                  ? 'Create Account'
                  : 'Send Reset Email'}
              </button>
            </form>

            {mode === 'signin' && (
              <div className="text-right">
                <button
                  type="button"
                  onClick={() => {
                    setMode('reset');
                    setError(null);
                    setInfo(null);
                  }}
                  className="text-[11px] text-blue-600 hover:underline"
                >
                  Forgot password?
                </button>
              </div>
            )}

            {mode !== 'reset' && (
              <div className="pt-2 border-t space-y-2" style={{ borderColor: 'var(--border-color)' }}>
                <div className="text-center text-[11px] opacity-60">Or continue with</div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleOAuth('google')}
                    className="inline-flex items-center justify-center gap-1.5 py-1.5 rounded-lg border font-medium hover:opacity-80"
                    style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}
                  >
                    <Mail className="w-3.5 h-3.5 text-rose-500" /> Google
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOAuth('github')}
                    className="inline-flex items-center justify-center gap-1.5 py-1.5 rounded-lg border font-medium hover:opacity-80"
                    style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-color)' }}
                  >
                    GitHub
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
