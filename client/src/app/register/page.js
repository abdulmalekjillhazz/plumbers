"use client";

import { useState, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuthStore } from '../../store/authStore';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import Toast from '../../components/ui/Toast';
import BrandLogo from '../../components/BrandLogo';
import { getApiErrorMessage } from '../../lib/api';

function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const register = useAuthStore((state) => state.register);
  const initiateGoogleOAuth = useAuthStore((state) => state.initiateGoogleOAuth);

  const [name, setName] = useState('');
  const [accountType, setAccountType] = useState(() => searchParams.get('account') === 'provider' ? 'provider' : 'customer');
  const [practiceName, setPracticeName] = useState('');
  const [category, setCategory] = useState('General Services');
  const [email, setEmail] = useState(() => searchParams.get('email') || '');
  const [password, setPassword] = useState('');
  const [invitationToken, setInvitationToken] = useState(() => searchParams.get('invitation') || '');

  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [toast, setToast] = useState({ message: '', type: 'info' });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !password) {
      setToast({ message: 'Please complete all required fields.', type: 'error' });
      return;
    }

    if (password.length < 8) {
      setToast({ message: 'Password must be at least 8 characters long.', type: 'error' });
      return;
    }

    try {
      setSubmitting(true);
      const user = await register(
        name.trim(),
        accountType === 'provider' ? practiceName.trim() : '',
        email.trim().toLowerCase(),
        password,
        invitationToken || undefined,
        invitationToken ? 'provider' : accountType,
        accountType === 'provider' ? category.trim() : ''
      );

      // Route customer to AI & live chat portal, owner to onboarding, staff to dashboard
      if (user?.role === 'customer') {
        router.replace('/chat');
      } else if (user?.role === 'owner') {
        router.replace('/dashboard/onboarding');
      } else {
        router.replace('/dashboard');
      }
    } catch (err) {
      setToast({ message: getApiErrorMessage(err), type: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignup = async () => {
    try {
      setGoogleLoading(true);
      await initiateGoogleOAuth('signup', accountType);
    } catch (err) {
      setToast({ message: getApiErrorMessage(err), type: 'error' });
      setGoogleLoading(false);
    }
  };

  return (
    <div className="practice-auth min-h-screen flex items-center justify-center bg-[#F7FAFD] dark:bg-[#0D1117] px-4 py-12">
      <Toast
        message={toast.message}
        type={toast.type}
        onClose={() => setToast({ message: '', type: 'info' })}
      />

      <div className="auth-form-panel w-full max-w-md bg-white dark:bg-[#161B22] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-8 shadow-xl">
        <div className="text-center mb-8">
          <Link href="/" className="inline-flex items-center justify-center mb-3">
            <BrandLogo size={36} /><span className="ml-2 font-semibold tracking-tight">ReviewGrin</span>
          </Link>
          <h1 className="text-xl font-black text-slate-900 dark:text-white">
            {invitationToken ? 'Accept Team Invitation' : 'Create your account'}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {invitationToken
              ? 'Complete your profile to join your provider team'
              : 'Choose how you’ll use ReviewGrin.'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {!invitationToken && (
            <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-slate-100 dark:bg-slate-800/80">
              <button
                type="button"
                aria-pressed={accountType === 'customer'}
                onClick={() => setAccountType('customer')}
                className={`py-2 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  accountType === 'customer'
                    ? 'bg-white dark:bg-[#161B22] text-[#0FB5A6] shadow-sm'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                Find a service
              </button>
              <button
                type="button"
                aria-pressed={accountType === 'provider'}
                onClick={() => setAccountType('provider')}
                className={`py-2 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  accountType === 'provider'
                    ? 'bg-white dark:bg-[#161B22] text-[#0FB5A6] shadow-sm'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                Manage my practice
              </button>
            </div>
          )}

          <Input
            label="Your Full Name"
            name="name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={accountType === 'customer' ? 'e.g. Rahim Uddin' : 'e.g. BrightFix Coordinator'}
          />

          {!invitationToken && accountType === 'provider' && (
            <>
              <Input
                label="Business / Provider Name"
                name="practiceName"
                required
                value={practiceName}
                onChange={(e) => setPracticeName(e.target.value)}
                placeholder="e.g. Dhaka Dental & Wellness / QuickFix Pro"
              />
              <Input
                label="Primary Service Category"
                name="category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="e.g. Home Repair, IT & Design, Healthcare"
              />
            </>
          )}

          <Input
            label="Email Address"
            name="email"
            type="email"
            required
            disabled={Boolean(invitationToken && searchParams.get('email'))}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="doctor@practice.com"
          />

          <Input
            label="Password"
            name="password"
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 8 characters"
            hint="Minimum 8 characters with at least one number and uppercase letter."
          />

          <Button type="submit" size="lg" loading={submitting} className="w-full mt-2">
            {invitationToken ? 'Accept Invitation & Create Account' : 'Get Started →'}
          </Button>
        </form>

        {!invitationToken && (
          <>
            <div className="relative my-6">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-slate-200 dark:border-slate-800" />
              </div>
              <div className="relative flex justify-center text-xs">
                <span className="bg-white dark:bg-[#161B22] px-2 text-slate-400">
                  Or continue with
                </span>
              </div>
            </div>

            <Button
              type="button"
              variant="secondary"
              loading={googleLoading}
              onClick={handleGoogleSignup}
              className="w-full"
            >
              Sign up with Google
            </Button>
          </>
        )}

        <p className="text-center text-xs text-slate-500 dark:text-slate-400 mt-6">
          Already have an account?{' '}
          <Link href="/login" className="font-bold text-[#0FB5A6] hover:underline">
            Sign in
          </Link>
        </p>

        <p className="text-center text-[11px] text-slate-400 mt-4">
          By continuing, you agree to our{' '}
          <Link href="/terms" prefetch={true} className="hover:underline">Terms &amp; Conditions</Link>
          {' and '}
          <Link href="/privacy" prefetch={true} className="hover:underline">Privacy Policy</Link>.
        </p>
      </div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F7FAFD] dark:bg-[#0D1117]" />}>
      <RegisterForm />
    </Suspense>
  );
}
