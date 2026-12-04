"use client";

import { useEffect, useState, Suspense, useCallback } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useAuthStore } from '../../../store/authStore';
import api, { getApiErrorMessage } from '../../../lib/api';
import Button from '../../../components/ui/Button';
import Input from '../../../components/ui/Input';
import Select from '../../../components/ui/Select';
import Badge from '../../../components/ui/Badge';
import Toast from '../../../components/ui/Toast';
import Modal from '../../../components/ui/Modal';

function SettingsContent() {
  const { user, organization, fetchMe } = useAuthStore();
  const searchParams = useSearchParams();

  // Business Profile State
  const [profile, setProfile] = useState({
    name: '',
    industry: 'Dental Practice',
    phone: '',
    email: '',
    address: '',
    city: '',
    state: '',
    zipCode: '',
    website: '',
    googlePlaceId: '',
  });

  // Google Connection State
  const [googleStatus, setGoogleStatus] = useState({
    connected: false,
    accountName: null,
    locationName: null,
    lastSyncedAt: null,
    lastSyncStatus: 'idle',
    lastSyncError: null,
  });

  // Location selector modal state
  const [locationModalOpen, setLocationModalOpen] = useState(false);
  const [googleAccounts, setGoogleAccounts] = useState([]);
  const [selectedAccount, setSelectedAccount] = useState('');
  const [googleLocations, setGoogleLocations] = useState([]);
  const [selectedLocation, setSelectedLocation] = useState('');
  const [loadingLocations, setLoadingLocations] = useState(false);

  // AI Voice Preference
  const [aiTone, setAiTone] = useState('Warm');
  const [customTonePrompt, setCustomTonePrompt] = useState('');

  // Notification Preferences
  const [notifications, setNotifications] = useState({
    newReviewEmail: true,
    negativeReviewAlert: true,
    weeklyDigest: false,
  });

  // Subscription State
  const [subscription, setSubscription] = useState(null);
  const [limits, setLimits] = useState(null);

  // Loading & Feedback
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [syncingGoogle, setSyncingGoogle] = useState(false);
  const [toast, setToast] = useState({ message: '', type: 'info' });

  const loadSettings = useCallback(async () => {
    try {
      const [businessRes, googleRes, billingRes] = await Promise.all([
        api.get('/business'),
        api.get('/google/status'),
        api.get('/billing/subscription'),
      ]);

      const org = businessRes.data.data.organization;
      if (org) {
        setProfile({
          name: org.name || '',
          industry: org.industry || 'Dental Practice',
          phone: org.phone || '',
          email: org.email || user?.email || '',
          address: org.address || '',
          city: org.city || '',
          state: org.state || '',
          zipCode: org.zipCode || '',
          website: org.website || '',
          googlePlaceId: org.googlePlaceId || '',
        });
        if (org.aiTone) setAiTone(org.aiTone);
        if (org.customTonePrompt) setCustomTonePrompt(org.customTonePrompt);
        if (org.notificationPreferences) setNotifications(org.notificationPreferences);
      }

      setGoogleStatus(googleRes.data.data);
      if (billingRes.data.data) {
        setSubscription(billingRes.data.data.subscription);
        setLimits(billingRes.data.data.limits);
      }

      // Check query params
      const googleParam = searchParams.get('google');
      if (googleParam === 'connected') {
        setToast({ message: 'Google Business Profile connected successfully!', type: 'success' });
      } else if (googleParam === 'denied') {
        setToast({ message: 'Google connection was cancelled or access denied.', type: 'error' });
      }

      const billingParam = searchParams.get('billing');
      if (billingParam === 'success') {
        setToast({ message: 'Subscription updated successfully!', type: 'success' });
      }
    } catch (err) {
      console.error('Failed to load settings:', err);
      setToast({ message: getApiErrorMessage(err), type: 'error' });
    } finally {
      setLoading(false);
    }
  }, [searchParams, user]);

  useEffect(() => {
    // This callback only updates React state after its API requests settle.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadSettings();
  }, [loadSettings]);

  // Save Business Profile & Preferences
  const handleSaveProfile = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      await api.patch('/business', {
        ...profile,
        aiTone,
        customTonePrompt,
        notificationPreferences: notifications,
      });
      await fetchMe();
      setToast({ message: 'Settings saved successfully!', type: 'success' });
    } catch (err) {
      setToast({ message: getApiErrorMessage(err), type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  // Connect Google
  const handleConnectGoogle = async () => {
    try {
      const res = await api.get('/google/auth-url');
      if (res.data?.data?.url) {
        window.location.href = res.data.data.url;
      }
    } catch (err) {
      setToast({ message: getApiErrorMessage(err), type: 'error' });
    }
  };

  // Disconnect Google
  const handleDisconnectGoogle = async () => {
    if (!confirm('Are you sure you want to disconnect Google Business Profile?')) return;
    try {
      await api.post('/google/disconnect');
      setToast({ message: 'Google Business Profile disconnected.', type: 'info' });
      loadSettings();
    } catch (err) {
      setToast({ message: getApiErrorMessage(err), type: 'error' });
    }
  };

  // Open location selector modal
  const handleOpenLocationModal = async () => {
    try {
      setLocationModalOpen(true);
      setLoadingLocations(true);
      const accRes = await api.get('/google/accounts');
      const accounts = accRes.data.data.accounts || [];
      setGoogleAccounts(accounts);
      const defaultAcc = accounts[0]?.name || '';
      setSelectedAccount(defaultAcc);

      if (defaultAcc) {
        const locRes = await api.get('/google/locations', {
          params: { accountName: defaultAcc },
        });
        setGoogleLocations(locRes.data.data.locations || []);
      }
    } catch (err) {
      setToast({ message: getApiErrorMessage(err), type: 'error' });
    } finally {
      setLoadingLocations(false);
    }
  };

  // Confirm selected location
  const handleSaveLocationSelection = async () => {
    const locObj = googleLocations.find((l) => l.name === selectedLocation);
    if (!locObj) return;

    try {
      setSaving(true);
      await api.post('/google/locations/select', {
        googleAccountResourceName: selectedAccount,
        googleLocationResourceName: locObj.name,
        name: locObj.title,
        address: locObj.storefrontAddress?.addressLines?.join(', ') || '',
        city: locObj.storefrontAddress?.locality || '',
        state: locObj.storefrontAddress?.administrativeArea || '',
        zipCode: locObj.storefrontAddress?.postalCode || '',
        googlePlaceId: locObj.metadata?.placeId || undefined,
        mapsUri: locObj.metadata?.mapsUri || undefined,
      });

      setToast({ message: 'Practice location updated.', type: 'success' });
      setLocationModalOpen(false);
      loadSettings();
    } catch (err) {
      setToast({ message: getApiErrorMessage(err), type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  // Manual Review Sync
  const handleSyncReviews = async () => {
    try {
      setSyncingGoogle(true);
      const res = await api.post('/google/sync');
      setToast({ message: res.data.message || 'Reviews synchronized.', type: 'success' });
      loadSettings();
    } catch (err) {
      setToast({ message: getApiErrorMessage(err), type: 'error' });
    } finally {
      setSyncingGoogle(false);
    }
  };

  // Start Stripe Checkout for Plan Upgrade
  const handleUpgradePlan = async (targetPlan) => {
    try {
      setSaving(true);
      const res = await api.post('/billing/checkout', { plan: targetPlan });
      if (res.data?.data?.url) {
        window.location.href = res.data.data.url;
      }
    } catch (err) {
      setToast({ message: getApiErrorMessage(err), type: 'error' });
      setSaving(false);
    }
  };

  // Open Stripe Billing Portal
  const handleOpenBillingPortal = async () => {
    try {
      setSaving(true);
      const res = await api.post('/billing/portal');
      if (res.data?.data?.url) {
        window.location.href = res.data.data.url;
      }
    } catch (err) {
      setToast({ message: getApiErrorMessage(err), type: 'error' });
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F7FAFD] dark:bg-[#0D1117]">
        <div className="h-8 w-8 border-3 border-[#0FB5A6]/20 border-t-[#0FB5A6] rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7FAFD] dark:bg-[#0D1117] text-slate-800 dark:text-slate-100">
      <Toast
        message={toast.message}
        type={toast.type}
        onClose={() => setToast({ message: '', type: 'info' })}
      />

      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-[#161B22]/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between h-16">
          <div className="flex items-center gap-6">
            <Link href="/dashboard" className="flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-xl bg-[#0FB5A6] flex items-center justify-center font-bold text-white shadow-md shadow-[#0FB5A6]/20">
                R
              </div>
              <span className="font-extrabold text-base tracking-tight text-slate-900 dark:text-white">
                ReviewPilot
              </span>
            </Link>

            <nav className="hidden md:flex items-center gap-1 text-xs font-semibold">
              <Link href="/dashboard" className="px-3 py-1.5 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800">
                Overview
              </Link>
              <Link href="/dashboard/reviews" className="px-3 py-1.5 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800">
                Reviews
              </Link>
              <Link href="/dashboard/review-requests" className="px-3 py-1.5 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800">
                Requests
              </Link>
              <Link href="/dashboard/analytics" className="px-3 py-1.5 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800">
                Analytics
              </Link>
              <Link href="/dashboard/team" className="px-3 py-1.5 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800">
                Team
              </Link>
              <Link href="/dashboard/settings" className="px-3 py-1.5 rounded-xl bg-[#0FB5A6]/10 text-[#0FB5A6] dark:bg-[#0FB5A6]/20">
                Settings
              </Link>
            </nav>
          </div>

          <Link href="/dashboard">
            <Button size="sm" variant="secondary">
              ← Dashboard
            </Button>
          </Link>
        </div>
      </header>

      {/* Main Settings Body */}
      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        <div>
          <h1 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
            Practice Settings
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Manage your Google connection, practice information, AI tone, notifications, and subscription plan.
          </p>
        </div>

        {/* 1. GOOGLE INTEGRATION SECTION */}
        <section className="bg-white dark:bg-[#161B22] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-6 sm:p-8 shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <span>Google Business Profile Connection</span>
                <Badge variant={googleStatus.connected ? 'success' : 'neutral'}>
                  {googleStatus.connected ? 'Connected' : 'Not Connected'}
                </Badge>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Authenticates with Google OAuth to synchronize reviews and publish responses.
              </p>
            </div>

            <div className="flex items-center gap-2">
              {googleStatus.connected ? (
                <>
                  <Button
                    size="sm"
                    variant="secondary"
                    loading={syncingGoogle}
                    onClick={handleSyncReviews}
                  >
                    Sync Now
                  </Button>
                  <Button size="sm" variant="danger" onClick={handleDisconnectGoogle}>
                    Disconnect
                  </Button>
                </>
              ) : (
                <Button size="sm" onClick={handleConnectGoogle}>
                  Connect Google Profile
                </Button>
              )}
            </div>
          </div>

          {googleStatus.connected ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-800">
                <span className="text-slate-400 block mb-1">Linked Practice Location</span>
                <div className="font-bold text-slate-900 dark:text-white">
                  {googleStatus.locationName || 'None selected'}
                </div>
                <div className="mt-3">
                  <Button size="sm" variant="ghost" onClick={handleOpenLocationModal}>
                    Change Location ↻
                  </Button>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-800">
                <span className="text-slate-400 block mb-1">Synchronization Status</span>
                <div className="font-bold text-slate-900 dark:text-white capitalize">
                  {googleStatus.lastSyncStatus || 'Idle'}
                </div>
                <div className="text-[11px] text-slate-400 mt-1">
                  {googleStatus.lastSyncedAt
                    ? `Last synced: ${new Date(googleStatus.lastSyncedAt).toLocaleString()}`
                    : 'Awaiting initial review sync'}
                </div>
                {googleStatus.lastSyncError && (
                  <p className="mt-2 text-rose-500 text-[11px]">
                    Error: {googleStatus.lastSyncError}
                  </p>
                )}
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-500 leading-relaxed">
              Connect your Google Business Profile to enable automatic review import and direct response publishing.
            </p>
          )}
        </section>

        {/* 2. BUSINESS PROFILE FORM */}
        <section className="bg-white dark:bg-[#161B22] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-6 sm:p-8 shadow-sm">
          <h2 className="text-base font-bold text-slate-900 dark:text-white mb-1">
            Practice Details
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-6">
            Saved contact information used across your patient invitations.
          </p>

          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Practice Name"
                value={profile.name}
                required
                onChange={(e) => setProfile({ ...profile, name: e.target.value })}
              />
              <Input
                label="Specialty / Industry"
                value={profile.industry}
                onChange={(e) => setProfile({ ...profile, industry: e.target.value })}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Phone Number"
                value={profile.phone}
                onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
              />
              <Input
                label="Email Address"
                type="email"
                value={profile.email}
                onChange={(e) => setProfile({ ...profile, email: e.target.value })}
              />
            </div>

            <Input
              label="Street Address"
              value={profile.address}
              onChange={(e) => setProfile({ ...profile, address: e.target.value })}
            />

            <div className="grid grid-cols-3 gap-3">
              <Input
                label="City"
                value={profile.city}
                onChange={(e) => setProfile({ ...profile, city: e.target.value })}
              />
              <Input
                label="State"
                value={profile.state}
                onChange={(e) => setProfile({ ...profile, state: e.target.value })}
              />
              <Input
                label="Zip Code"
                value={profile.zipCode}
                onChange={(e) => setProfile({ ...profile, zipCode: e.target.value })}
              />
            </div>

            <Input
              label="Website URL"
              value={profile.website}
              onChange={(e) => setProfile({ ...profile, website: e.target.value })}
            />

            {/* AI Voice Preference */}
            <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
              <h3 className="text-xs font-bold text-slate-900 dark:text-white mb-2">
                Default AI Response Voice
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-3">
                {['Warm', 'Professional', 'Friendly', 'Concise'].map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setAiTone(t)}
                    className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-all ${
                      aiTone === t
                        ? 'border-[#0FB5A6] bg-[#ECFFFB] text-[#0FB5A6] dark:bg-[#0B1F25]'
                        : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            {/* Notification Preferences */}
            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2">
              <h3 className="text-xs font-bold text-slate-900 dark:text-white mb-2">
                Email Notifications
              </h3>
              <label className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={notifications.newReviewEmail}
                  onChange={(e) =>
                    setNotifications({ ...notifications, newReviewEmail: e.target.checked })
                  }
                  className="rounded text-[#0FB5A6] focus:ring-[#0FB5A6]"
                />
                Receive email alerts for newly published Google reviews
              </label>

              <label className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={notifications.negativeReviewAlert}
                  onChange={(e) =>
                    setNotifications({ ...notifications, negativeReviewAlert: e.target.checked })
                  }
                  className="rounded text-[#0FB5A6] focus:ring-[#0FB5A6]"
                />
                Immediate escalation alerts for 1★ and 2★ reviews
              </label>
            </div>

            <div className="pt-4 flex justify-end">
              <Button type="submit" loading={saving}>
                Save Changes
              </Button>
            </div>
          </form>
        </section>

        {/* 3. SUBSCRIPTION & BILLING */}
        <section className="bg-white dark:bg-[#161B22] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-6 sm:p-8 shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <span>Subscription & Plan</span>
                <Badge variant={subscription?.status === 'active' ? 'success' : 'warning'}>
                  {subscription?.plan ? subscription.plan.toUpperCase() : 'STARTER'}
                </Badge>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Current monthly usage: {subscription?.aiUsage || 0} / {limits?.maxAiResponsesPerMonth || 50} AI replies
              </p>
            </div>

            <Button size="sm" variant="secondary" onClick={handleOpenBillingPortal}>
              Manage Billing & Invoices
            </Button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50">
              <h3 className="text-xs font-bold text-slate-900 dark:text-white">Growth Plan</h3>
              <p className="text-[11px] text-slate-400 mt-0.5">
                5 locations, 250 AI replies/mo, automated synchronization.
              </p>
              <div className="mt-4">
                <Button
                  size="sm"
                  variant={subscription?.plan === 'growth' ? 'secondary' : 'primary'}
                  disabled={subscription?.plan === 'growth'}
                  onClick={() => handleUpgradePlan('growth')}
                >
                  {subscription?.plan === 'growth' ? 'Current Plan' : 'Upgrade to Growth ($149/mo)'}
                </Button>
              </div>
            </div>

            <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50">
              <h3 className="text-xs font-bold text-slate-900 dark:text-white">Agency / Multi-Clinic</h3>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Unlimited locations, 1,000 AI replies/mo, priority routing.
              </p>
              <div className="mt-4">
                <Button
                  size="sm"
                  variant={subscription?.plan === 'agency' ? 'secondary' : 'primary'}
                  disabled={subscription?.plan === 'agency'}
                  onClick={() => handleUpgradePlan('agency')}
                >
                  {subscription?.plan === 'agency' ? 'Current Plan' : 'Upgrade to Agency ($299/mo)'}
                </Button>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Location Selection Modal */}
      <Modal
        isOpen={locationModalOpen}
        onClose={() => setLocationModalOpen(false)}
        title="Select Google Location"
        description="Pick the verified location to link with this practice workspace."
      >
        <div className="space-y-4">
          {loadingLocations ? (
            <div className="py-6 text-center text-xs text-slate-400">
              Fetching available locations from Google...
            </div>
          ) : googleLocations.length > 0 ? (
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {googleLocations.map((loc) => (
                <div
                  key={loc.name}
                  onClick={() => setSelectedLocation(loc.name)}
                  className={`p-3.5 rounded-xl border cursor-pointer text-xs transition-colors ${
                    selectedLocation === loc.name
                      ? 'border-[#0FB5A6] bg-[#ECFFFB] text-[#0FB5A6]'
                      : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div className="font-bold">{loc.title}</div>
                  <div className="text-[11px] text-slate-400">
                    {loc.storefrontAddress?.addressLines?.join(', ') || 'No address'}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-500 text-center py-4">
              No Google Business locations detected.
            </p>
          )}

          <div className="flex justify-end gap-2 pt-4 border-t border-slate-100 dark:border-slate-800">
            <Button variant="ghost" onClick={() => setLocationModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSaveLocationSelection} loading={saving}>
              Confirm Selection
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

export default function SettingsPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F7FAFD] dark:bg-[#0D1117]" />}>
      <SettingsContent />
    </Suspense>
  );
}
