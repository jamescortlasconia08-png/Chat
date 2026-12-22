import { useEffect, useRef, useState } from 'react';
import { AlertCircle, Eye, EyeOff, Loader2, X } from 'lucide-react';
import { toast } from 'sonner';
import { EMAIL_REGEX, USERNAME_REGEX } from '../lib/formatters.js';
import { supabase } from '../lib/supabase.js';

const INITIAL_FORM = {
  fullName: '',
  email: '',
  username: '',
  password: '',
  confirmPassword: '',
};

async function extractFunctionErrorMessage(error) {
  if (!error) return 'Unable to create user account.';

  // FunctionsHttpError exposes a Response object on error.context
  if (error.context && typeof error.context.json === 'function') {
    try {
      const body = await error.context.json();
      if (body?.error) return body.error;
    } catch {
      // fall through to generic message
    }
  }

  if (typeof error.message === 'string' && error.message.trim()) {
    if (error.message.includes('Failed to send a request to the Edge Function')) {
      return 'Could not reach the create-user Edge Function. Make sure it is deployed in your Supabase project.';
    }
    return error.message;
  }

  return 'Unable to create user account.';
}

export default function CreateUserModal({ open, onClose, onUserCreated }) {
  const [form, setForm] = useState(INITIAL_FORM);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const firstInputRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;

    setForm(INITIAL_FORM);
    setErrors({});
    setSubmitError('');
    setShowPassword(false);
    setShowConfirmPassword(false);

    const timer = setTimeout(() => {
      firstInputRef.current?.focus();
    }, 30);

    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !submitting) {
        onClose();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose, submitting]);

  if (!open) return null;

  const updateField = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: '' }));
    }
    if (submitError) setSubmitError('');
  };

  const validate = () => {
    const next = {};
    const fullName = form.fullName.trim();
    const email = form.email.trim().toLowerCase();
    const username = form.username.trim().toLowerCase();

    if (fullName.length < 2) {
      next.fullName = 'Full name must be at least 2 characters.';
    }

    if (!EMAIL_REGEX.test(email)) {
      next.email = 'Enter a valid email address.';
    }

    if (username && !USERNAME_REGEX.test(username)) {
      next.username = 'Use 3–32 lowercase letters, numbers, dots, underscores, or hyphens.';
    }

    if (form.password.length < 8) {
      next.password = 'Password must be at least 8 characters.';
    }

    if (form.confirmPassword !== form.password) {
      next.confirmPassword = 'Passwords do not match.';
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!validate()) return;
    if (!supabase) {
      setSubmitError('Supabase client is not configured.');
      return;
    }

    setSubmitting(true);
    setSubmitError('');

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        throw new Error('Your session has expired. Please sign in again.');
      }

      const payload = {
        fullName: form.fullName.trim(),
        email: form.email.trim().toLowerCase(),
        username: form.username.trim().toLowerCase() || undefined,
        password: form.password,
      };

      const { data, error } = await supabase.functions.invoke('create-user', {
        body: payload,
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });

      if (error) {
        const message = await extractFunctionErrorMessage(error);
        throw new Error(message);
      }

      if (data?.error) {
        throw new Error(data.error);
      }

      toast.success(`Account created for ${data?.user?.full_name || payload.fullName}.`);
      onUserCreated?.(data?.user, data?.conversation);
      onClose();
    } catch (err) {
      const message = err?.message || 'Unable to create user account.';
      setSubmitError(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-user-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 py-5">
          <div>
            <h2 id="create-user-title" className="text-base font-semibold text-slate-900">
              Create user account
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              New accounts receive standard user access and a private chat with you.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close modal"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 px-6 py-5" noValidate>
          {submitError ? (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{submitError}</span>
            </div>
          ) : null}

          <div className="space-y-1">
            <label htmlFor="create-full-name" className="block text-sm font-medium text-slate-700">
              Full Name
            </label>
            <input
              ref={firstInputRef}
              id="create-full-name"
              type="text"
              value={form.fullName}
              onChange={(e) => updateField('fullName', e.target.value)}
              disabled={submitting}
              placeholder="Alex Rivera"
              className={`block w-full rounded-lg border bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                errors.fullName
                  ? 'border-red-300 focus:border-red-500 focus:ring-red-500/15'
                  : 'border-slate-300 focus:border-indigo-600 focus:ring-indigo-600/15'
              }`}
            />
            {errors.fullName ? <p className="text-xs text-red-600">{errors.fullName}</p> : null}
          </div>

          <div className="space-y-1">
            <label htmlFor="create-email" className="block text-sm font-medium text-slate-700">
              Email Address
            </label>
            <input
              id="create-email"
              type="email"
              value={form.email}
              onChange={(e) => updateField('email', e.target.value)}
              disabled={submitting}
              placeholder="alex@company.com"
              className={`block w-full rounded-lg border bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                errors.email
                  ? 'border-red-300 focus:border-red-500 focus:ring-red-500/15'
                  : 'border-slate-300 focus:border-indigo-600 focus:ring-indigo-600/15'
              }`}
            />
            {errors.email ? <p className="text-xs text-red-600">{errors.email}</p> : null}
          </div>

          <div className="space-y-1">
            <label htmlFor="create-username" className="block text-sm font-medium text-slate-700">
              Username <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <input
              id="create-username"
              type="text"
              value={form.username}
              onChange={(e) => updateField('username', e.target.value)}
              disabled={submitting}
              placeholder="alex.rivera"
              className={`block w-full rounded-lg border bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                errors.username
                  ? 'border-red-300 focus:border-red-500 focus:ring-red-500/15'
                  : 'border-slate-300 focus:border-indigo-600 focus:ring-indigo-600/15'
              }`}
            />
            {errors.username ? <p className="text-xs text-red-600">{errors.username}</p> : null}
          </div>

          <div className="space-y-1">
            <label htmlFor="create-password" className="block text-sm font-medium text-slate-700">
              Password
            </label>
            <div className="relative">
              <input
                id="create-password"
                type={showPassword ? 'text' : 'password'}
                value={form.password}
                onChange={(e) => updateField('password', e.target.value)}
                disabled={submitting}
                placeholder="Minimum 8 characters"
                className={`block w-full rounded-lg border bg-white py-2 pl-3.5 pr-10 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                  errors.password
                    ? 'border-red-300 focus:border-red-500 focus:ring-red-500/15'
                    : 'border-slate-300 focus:border-indigo-600 focus:ring-indigo-600/15'
                }`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-slate-400 hover:text-slate-600"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {errors.password ? <p className="text-xs text-red-600">{errors.password}</p> : null}
          </div>

          <div className="space-y-1">
            <label
              htmlFor="create-confirm-password"
              className="block text-sm font-medium text-slate-700"
            >
              Confirm Password
            </label>
            <div className="relative">
              <input
                id="create-confirm-password"
                type={showConfirmPassword ? 'text' : 'password'}
                value={form.confirmPassword}
                onChange={(e) => updateField('confirmPassword', e.target.value)}
                disabled={submitting}
                placeholder="Re-enter password"
                className={`block w-full rounded-lg border bg-white py-2 pl-3.5 pr-10 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                  errors.confirmPassword
                    ? 'border-red-300 focus:border-red-500 focus:ring-red-500/15'
                    : 'border-slate-300 focus:border-indigo-600 focus:ring-indigo-600/15'
                }`}
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((prev) => !prev)}
                aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-slate-400 hover:text-slate-600"
              >
                {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {errors.confirmPassword ? (
              <p className="text-xs text-red-600">{errors.confirmPassword}</p>
            ) : null}
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-70"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Creating...</span>
                </>
              ) : (
                <span>Create User</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
