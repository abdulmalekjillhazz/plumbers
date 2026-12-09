"use client";

import { useState, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuthStore } from '../../store/authStore';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import Toast from '../../components/ui/Toast';
import Modal from '../../components/ui/Modal';
import BrandLogo from '../../components/BrandLogo';
import api, { getApiErrorMessage } from '../../lib/api';

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const login = useAuthStore((state) => state.login);
  const initiateGoogleOAuth = useAuthStore((state) => state.initiateGoogleOAuth);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [toast, setToast] = useState(() => {
    const error = searchParams.get('error');
    if (error === 'session_expired') {
      return { message: 'Your session has expired. Please sign in again.', type: 'info' };
    }
    if (error === 'google_failed') {
      const detail = searchParams.get('detail');
      return {
        message: detail
          ? `Google sign-in failed (${detail}). Please try again.`
          : 'Google sign-in could not be completed. Please try again.',
        type: 'error',
      };
    }
    if (error === 'invite_required') {
      return {
        message: 'No practice account found for this Google email. Please sign up with Google on Create Account first.',
        type: 'warning',
      };
    }
    if (error === 'no_code') {
      return {
        message: 'Google sign-in was canceled before completion. Please try again.',
        type: 'warning',
      };
    }
    if (error === 'google_state') {
      return {
        message: 'Google sign-in session expired or did not match this domain. Please try again.',
        type: 'error',
      };
    }
    if (error === 'google_unverified') {
      return {
        message: 'Your Google account email is not verified.',
        type: 'error',
      };
    }
    if (error === 'google_account_mismatch') {
      return {
        message: 'This email is linked to a different Google account ID.',
        type: 'error',
      };
    }
    return { message: '', type: 'info' };
  });

  // Forgot password modal state
  const [forgotModalOpen, setForgotModalOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotSubmitting, setForgotSubmitting] = useState(false);

  // Reset password state if arriving with ?resetToken=...
  const [resetToken] = useState(() => searchParams.get('resetToken') || '');
  const [newPassword, setNewPassword] = useState('');
  const [resetModalOpen, setResetModalOpen] = useState(() => Boolean(searchParams.get('resetToken')));
  const [resetSubmitting, setResetSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setToast({ message: 'Please enter your email and password.', type: 'error' });
      return;
    }

    try {
      setSubmitting(true);
      const loggedInUser = await login(email.trim().toLowerCase(), password);
      if (loggedInUser?.role === 'superadmin') {
        router.replace('/admin');
      } else if (loggedInUser?.role === 'customer') {
        router.replace('/chat');
      } else {
        router.replace('/dashboard');
      }
    } catch (err) {
      setToast({ message: getApiErrorMessage(err), type: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    try {
      setGoogleLoading(true);
      await initiateGoogleOAuth('login');
    } catch (err) {
      setToast({ message: getApiErrorMessage(err), type: 'error' });
      setGoogleLoading(false);
    }
  };

  const handleForgotPassword = async (e) => {
    e.preventDefault();
    if (!forgotEmail.trim()) return;

    try {
      setForgotSubmitting(true);
      const res = await api.post('/auth/forgot-password', { email: forgotEmail.trim() });
      setToast({ message: res.data.message, type: 'info' });
      setForgotModalOpen(false);
      setForgotEmail('');
    } catch (err) {
      setToast({ message: getApiErrorMessage(err), type: 'error' });
    } finally {
      setForgotSubmitting(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (!newPassword || newPassword.length < 8) {
      setToast({ message: 'New password must be at least 8 characters.', type: 'error' });
      return;
    }

    try {
      setResetSubmitting(true);
      const res = await api.post('/auth/reset-password', {
        token: resetToken,
        newPassword,
      });
      setToast({ message: res.data.message, type: 'success' });
      setResetModalOpen(false);
      setNewPassword('');
    } catch (err) {
      setToast({ message: getApiErrorMessage(err), type: 'error' });
    } finally {
      setResetSubmitting(false);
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
            Welcome back
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Sign in to pick up where you left off.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Email Address"
            name="email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="doctor@practice.com"
          />

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Password
              </label>
              <button
                type="button"
                onClick={() => setForgotModalOpen(true)}
                className="text-[11px] text-[#0FB5A6] hover:underline"
              >
                Forgot password?
              </button>
            </div>
            <Input
              name="password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••••••"
            />
          </div>

          <Button type="submit" size="lg" loading={submitting} className="w-full mt-2">
            Sign In →
          </Button>
        </form>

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
          onClick={handleGoogleLogin}
          className="w-full"
        >
          Sign in with Google
        </Button>

        <p className="text-center text-xs text-slate-500 dark:text-slate-400 mt-6">
          Don&apos;t have a practice account?{' '}
          <Link href="/register" className="font-bold text-[#0FB5A6] hover:underline">
            Create an account
          </Link>
        </p>

        <p className="text-center text-[11px] text-slate-400 mt-4">
          <Link href="/privacy" prefetch={true} className="hover:underline">Privacy Policy</Link>
          {' • '}
          <Link href="/terms" prefetch={true} className="hover:underline">Terms &amp; Conditions</Link>
          {' • '}
          <Link href="/#faq" className="hover:underline">FAQ</Link>
        </p>
      </div>

      {/* Forgot Password Modal */}
      <Modal
        isOpen={forgotModalOpen}
        onClose={() => setForgotModalOpen(false)}
        title="Reset Your Password"
        description="Enter your email address and we'll send you a secure link to reset your password."
      >
        <form onSubmit={handleForgotPassword} className="space-y-4">
          <Input
            label="Email Address"
            type="email"
            required
            value={forgotEmail}
            onChange={(e) => setForgotEmail(e.target.value)}
            placeholder="doctor@practice.com"
          />

          <div className="flex justify-end gap-2 pt-4 border-t border-slate-100 dark:border-slate-800">
            <Button variant="ghost" onClick={() => setForgotModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={forgotSubmitting}>
              Send Reset Link
            </Button>
          </div>
        </form>
      </Modal>

      {/* Set New Password Modal */}
      <Modal
        isOpen={resetModalOpen}
        onClose={() => setResetModalOpen(false)}
        title="Set New Password"
        description="Choose a new secure password for your account."
      >
        <form onSubmit={handleResetPassword} className="space-y-4">
          <Input
            label="New Password"
            type="password"
            required
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Minimum 8 characters"
          />

          <div className="flex justify-end gap-2 pt-4 border-t border-slate-100 dark:border-slate-800">
            <Button variant="ghost" onClick={() => setResetModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={resetSubmitting}>
              Update Password
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F7FAFD] dark:bg-[#0D1117]" />}>
      <LoginForm />
    </Suspense>
  );
}
