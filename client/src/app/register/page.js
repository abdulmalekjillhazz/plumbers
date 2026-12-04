"use client";

import { useState, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuthStore } from '../../store/authStore';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import Toast from '../../components/ui/Toast';
import { getApiErrorMessage } from '../../lib/api';

function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const register = useAuthStore((state) => state.register);
  const initiateGoogleOAuth = useAuthStore((state) => state.initiateGoogleOAuth);

  const [name, setName] = useState('');
  const [practiceName, setPracticeName] = useState('');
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
        practiceName.trim(),
        email.trim().toLowerCase(),
        password,
        invitationToken || undefined
      );

      // If owner, route to onboarding wizard; if invited staff, directly to dashboard
      if (user?.role === 'owner') {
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
      await initiateGoogleOAuth('signup');
    } catch (err) {
      setToast({ message: getApiErrorMessage(err), type: 'error' });
      setGoogleLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F7FAFD] dark:bg-[#0D1117] px-4 py-12">
      <Toast
        message={toast.message}
        type={toast.type}
        onClose={() => setToast({ message: '', type: 'info' })}
      />

      <div className="w-full max-w-md bg-white dark:bg-[#161B22] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-8 shadow-xl">
        <div className="text-center mb-8">
          <Link href="/" className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[#0FB5A6] text-white font-black text-xl shadow-lg shadow-[#0FB5A6]/20 mb-3">
            R
          </Link>
          <h1 className="text-xl font-black text-slate-900 dark:text-white">
            {invitationToken ? 'Accept Practice Invitation' : 'Create Practice Account'}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {invitationToken
              ? 'Complete your profile to join your practice team on ReviewPilot'
              : 'Start managing your patient reviews with AI-powered drafts'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Your Full Name"
            name="name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Dr. Emily Smith, DDS"
          />

          {!invitationToken && (
            <Input
              label="Practice Name"
              name="practiceName"
              value={practiceName}
              onChange={(e) => setPracticeName(e.target.value)}
              placeholder="e.g. Austin Premier Dental"
            />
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
