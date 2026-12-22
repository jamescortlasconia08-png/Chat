import { useState } from 'react';
import { ChevronDown, ChevronUp, Lock, ShieldCheck } from 'lucide-react';
import { Navigate, useNavigate } from 'react-router-dom';
import LoginForm from '../components/LoginForm.jsx';
import { FullPageLoader } from '../components/LoadingSkeleton.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export default function LoginPage() {
  const { user, profile, loading, isConfigured, authError } = useAuth();
  const navigate = useNavigate();
  const [setupOpen, setSetupOpen] = useState(false);

  if (loading) {
    return <FullPageLoader label="Checking session..." />;
  }

  if (user && profile) {
    return <Navigate to={profile.role === 'admin' ? '/admin' : '/chat'} replace />;
  }

  const handleLoginSuccess = (authenticatedProfile) => {
    const target = authenticatedProfile.role === 'admin' ? '/admin' : '/chat';
    navigate(target, { replace: true });
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 lg:grid lg:grid-cols-12">
      {/* Left Brand Column */}
      <div className="hidden flex-col justify-between border-r border-slate-200 bg-white p-12 lg:col-span-5 lg:flex">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-sm font-bold text-white">
            R
          </span>
          <span className="text-lg font-bold tracking-tight text-slate-900">Relay</span>
        </div>

        <div className="max-w-md space-y-6">
          <h1 className="text-3xl font-semibold tracking-tight text-slate-900 [text-wrap:balance]">
            Direct, private messaging built for teams.
          </h1>
          <p className="text-sm leading-relaxed text-slate-600">
            One-to-one communication between workspace administrators and registered members.
            Every account is provisioned by an admin and secured with row-level database policies.
          </p>

          <div className="space-y-3 pt-2 text-sm text-slate-600">
            <div className="flex items-center gap-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                <Lock className="h-4 w-4" aria-hidden="true" />
              </div>
              <span>Strictly isolated private conversations</span>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              </div>
              <span>Admin-managed accounts with role-based access</span>
            </div>
          </div>
        </div>

        <p className="text-xs text-slate-400">
          Relay Private Messaging
        </p>
      </div>

      {/* Right Login Panel */}
      <main className="flex flex-1 flex-col items-center justify-center px-6 py-12 lg:col-span-7">
        <div className="w-full max-w-sm">
          {/* Mobile Brand */}
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-sm font-bold text-white">
              R
            </span>
            <span className="text-lg font-bold tracking-tight text-slate-900">Relay</span>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-7 shadow-sm sm:p-8">
            <div className="mb-6">
              <h2 className="text-xl font-semibold tracking-tight text-slate-900">Sign in</h2>
              <p className="mt-1 text-sm text-slate-500">
                Use the credentials provided by your administrator.
              </p>
            </div>

            {authError ? (
              <div className="mb-5 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800">
                {authError}
              </div>
            ) : null}

            <LoginForm onSuccess={handleLoginSuccess} />

            <p className="mt-6 text-center text-xs text-slate-400">
              No public registration · Accounts are created by the Admin
            </p>
          </div>

          {!isConfigured ? (
            <div className="mt-5 overflow-hidden rounded-xl border border-amber-200 bg-amber-50">
              <button
                type="button"
                onClick={() => setSetupOpen((prev) => !prev)}
                className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-xs font-medium text-amber-900"
              >
                <span>Supabase connection required to sign in</span>
                {setupOpen ? (
                  <ChevronUp className="h-4 w-4 shrink-0" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
                )}
              </button>

              {setupOpen ? (
                <div className="space-y-2 border-t border-amber-200/70 px-4 py-3 text-xs leading-relaxed text-amber-900/90">
                  <p>
                    Set <code className="font-mono font-medium">VITE_SUPABASE_URL</code> and{' '}
                    <code className="font-mono font-medium">VITE_SUPABASE_ANON_KEY</code> in your{' '}
                    <code className="font-mono font-medium">.env</code> file, then restart the app.
                  </p>
                  <p>
                    Apply <code className="font-mono font-medium">supabase/schema.sql</code> in the
                    Supabase SQL Editor and deploy{' '}
                    <code className="font-mono font-medium">supabase/functions/create-user</code>{' '}
                    with your server-side service role secret.
                  </p>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      </main>
    </div>
  );
}
