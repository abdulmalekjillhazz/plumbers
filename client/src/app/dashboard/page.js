"use client";

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuthStore } from '../../store/authStore';
import api, { getApiErrorMessage } from '../../lib/api';
import Button from '../../components/ui/Button';
import Badge from '../../components/ui/Badge';
import StatCard from '../../components/ui/StatCard';
import Modal from '../../components/ui/Modal';
import Toast from '../../components/ui/Toast';
import EmptyState from '../../components/ui/EmptyState';
import { StatCardSkeleton, TableSkeleton } from '../../components/ui/LoadingSkeleton';
import BrandLogo from '../../components/BrandLogo';

export default function DashboardOverviewPage() {
  const router = useRouter();
  const { user, organization, loading, fetchMe, logout } = useAuthStore();

  const [metrics, setMetrics] = useState({
    totalReviews: 0,
    averageRating: 0,
    unansweredCount: 0,
    responseRate: 0,
    syncStatus: { googleConnected: false, lastSyncedAt: null },
  });
  const [recentReviews, setRecentReviews] = useState([]);
  const [pageLoading, setPageLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [toast, setToast] = useState({ message: '', type: 'info' });

  // AI Quick Response Modal State
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [selectedReview, setSelectedReview] = useState(null);
  const [selectedTone, setSelectedTone] = useState('Warm');
  const [responseText, setResponseText] = useState('');
  const [generatingAi, setGeneratingAi] = useState(false);
  const [publishing, setPublishing] = useState(false);

  const loadDashboardData = useCallback(async () => {
    try {
      const [analyticsRes, reviewsRes] = await Promise.all([
        api.get('/analytics'),
        api.get('/reviews', { params: { limit: 5, sort: '-reviewDate' } }),
      ]);

      if (analyticsRes.data.data) {
        setMetrics(analyticsRes.data.data);
      }
      if (reviewsRes.data.data?.reviews) {
        setRecentReviews(reviewsRes.data.data.reviews);
      }
    } catch (err) {
      console.error('Failed to load dashboard data:', err);
      setToast({ message: getApiErrorMessage(err), type: 'error' });
    } finally {
      setPageLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMe();
  }, [fetchMe]);

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login');
      return;
    }
    if (!loading && user?.role === 'customer') {
      router.replace('/chat');
      return;
    }
    if (user && user.role !== 'customer') {
      // This callback only updates React state after its API requests settle.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      loadDashboardData();
    }
  }, [user, loading, router, loadDashboardData]);

  // Sync reviews manually
  const handleSyncNow = async () => {
    try {
      setSyncing(true);
      const res = await api.post('/google/sync');
      setToast({ message: res.data.message || 'Reviews synchronized successfully', type: 'success' });
      await loadDashboardData();
    } catch (err) {
      setToast({ message: getApiErrorMessage(err), type: 'error' });
    } finally {
      setSyncing(false);
    }
  };

  // Open quick reply modal
  const handleOpenQuickReply = (review) => {
    setSelectedReview(review);
    setResponseText(review.responseText || '');
    setSelectedTone(organization?.aiTone || 'Warm');
    setAiModalOpen(true);
  };

  // Generate AI Response Draft
  const handleGenerateAiDraft = async () => {
    if (!selectedReview) return;
    try {
      setGeneratingAi(true);
      const res = await api.post(`/reviews/${selectedReview._id}/generate-response`, {
        tone: selectedTone,
      });
      setResponseText(res.data.data.suggestedResponse);
      setToast({ message: 'AI response suggestion ready for review.', type: 'info' });
    } catch (err) {
      setToast({ message: getApiErrorMessage(err), type: 'error' });
    } finally {
      setGeneratingAi(false);
    }
  };

  // Publish response to Google
  const handlePublishReply = async () => {
    if (!selectedReview || !responseText.trim()) {
      setToast({ message: 'Please provide response text', type: 'error' });
      return;
    }

    try {
      setPublishing(true);
      const res = await api.post(`/reviews/${selectedReview._id}/respond`, {
        responseText: responseText.trim(),
        publishToGoogle: true,
      });

      setToast({ message: res.data.message || 'Response published!', type: 'success' });
      setAiModalOpen(false);
      await loadDashboardData();
    } catch (err) {
      setToast({ message: getApiErrorMessage(err), type: 'error' });
    } finally {
      setPublishing(false);
    }
  };

  // Save local draft
  const handleSaveDraft = async () => {
    if (!selectedReview || !responseText.trim()) return;

    try {
      setPublishing(true);
      await api.patch(`/reviews/${selectedReview._id}`, {
        responseText: responseText.trim(),
        publishStatus: 'draft',
      });
      setToast({ message: 'Draft saved locally.', type: 'success' });
      setAiModalOpen(false);
      await loadDashboardData();
    } catch (err) {
      setToast({ message: getApiErrorMessage(err), type: 'error' });
    } finally {
      setPublishing(false);
    }
  };

  // Greeting by time of day
  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
  };

  const practiceName = organization?.name || user?.name || 'Doctor';

  return (
    <div className="min-h-screen bg-[#F7FAFD] dark:bg-[#0D1117] text-slate-800 dark:text-slate-100">
      <Toast
        message={toast.message}
        type={toast.type}
        onClose={() => setToast({ message: '', type: 'info' })}
      />

      {/* Top Navigation */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-[#161B22]/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between h-16">
          <div className="flex items-center gap-6">
            <Link href="/dashboard" className="flex items-center gap-2.5">
              <BrandLogo size={36} />
              <span className="font-extrabold text-base tracking-tight text-slate-900 dark:text-white">
                ReviewPilot
              </span>
            </Link>

            <nav className="hidden md:flex items-center gap-1 text-xs font-semibold">
              <Link
                href="/dashboard"
                className="px-3 py-1.5 rounded-xl bg-[#0FB5A6]/10 text-[#0FB5A6] dark:bg-[#0FB5A6]/20"
              >
                Overview
              </Link>
              <Link
                href="/dashboard/inbox"
                className="px-3 py-1.5 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                Live Inbox
              </Link>
              <Link
                href="/dashboard/services"
                className="px-3 py-1.5 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                Services
              </Link>
              <Link
                href="/dashboard/reviews"
                className="px-3 py-1.5 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                Reviews
              </Link>
              <Link
                href="/dashboard/review-requests"
                className="px-3 py-1.5 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                Requests
              </Link>
              <Link
                href="/dashboard/analytics"
                className="px-3 py-1.5 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                Analytics
              </Link>
              <Link
                href="/dashboard/team"
                className="px-3 py-1.5 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                Team
              </Link>
              <Link
                href="/dashboard/settings"
                className="px-3 py-1.5 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                Settings
              </Link>
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <Button
              size="sm"
              variant="secondary"
              loading={syncing}
              onClick={handleSyncNow}
            >
              ↻ Sync Google
            </Button>
            <div className="text-right hidden sm:block">
              <div className="text-xs font-bold text-slate-900 dark:text-white truncate max-w-[150px]">
                {practiceName}
              </div>
              <div className="text-[10px] text-slate-400 capitalize">
                {user?.role || 'Owner'}
              </div>
            </div>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => logout().then(() => router.replace('/login'))}
            >
              Sign out
            </Button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {pageLoading ? (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCardSkeleton />
              <StatCardSkeleton />
              <StatCardSkeleton />
              <StatCardSkeleton />
            </div>
            <TableSkeleton rows={4} />
          </div>
        ) : (
          <div className="space-y-8">
            {/* Top Greeting & Health Summary */}
            <div className="bg-white dark:bg-[#161B22] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-6 sm:p-8 shadow-sm">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div>
                  <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
                    {getGreeting()}, {practiceName}
                  </h1>
                  <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                    Your Google rating is{' '}
                    <strong className="text-amber-500 font-bold">
                      {metrics.averageRating > 0 ? `${metrics.averageRating}★` : 'N/A'}
                    </strong>{' '}
                    from{' '}
                    <strong>{metrics.totalReviews}</strong> verified patient reviews.
                  </p>
                  <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
                    {metrics.syncStatus?.lastSyncedAt
                      ? `Last synchronized: ${new Date(metrics.syncStatus.lastSyncedAt).toLocaleTimeString()}`
                      : 'Sync not run recently'}
                  </p>
                </div>

                {/* Primary Action Callout */}
                {metrics.unansweredCount > 0 ? (
                  <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/80 p-4 sm:p-5 flex items-center justify-between gap-4">
                    <div>
                      <div className="text-xs font-bold text-amber-900 dark:text-amber-200">
                        Action Required
                      </div>
                      <div className="text-sm font-black text-amber-950 dark:text-amber-100">
                        {metrics.unansweredCount} review{metrics.unansweredCount > 1 ? 's' : ''} still need a response
                      </div>
                    </div>
                    <Link href="/dashboard/reviews?status=unanswered">
                      <Button size="sm">Review Feedback →</Button>
                    </Link>
                  </div>
                ) : (
                  <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/80 p-4 sm:p-5 flex items-center gap-3">
                    <span className="text-2xl">✓</span>
                    <div>
                      <div className="text-xs font-bold text-emerald-900 dark:text-emerald-200">
                        All Caught Up!
                      </div>
                      <div className="text-xs text-emerald-700 dark:text-emerald-300">
                        100% of your patient reviews have published responses.
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Core Metrics Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard
                title="Total Google Reviews"
                value={metrics.totalReviews}
                description="Verified patient feedback"
                icon="💬"
              />
              <StatCard
                title="Average Star Rating"
                value={metrics.averageRating > 0 ? `${metrics.averageRating}★` : '—'}
                description="Out of 5.0 maximum"
                icon="★"
              />
              <StatCard
                title="Response Rate"
                value={`${metrics.responseRate}%`}
                description="Reviews with published replies"
                icon="📈"
              />
              <StatCard
                title="Pending Unanswered"
                value={metrics.unansweredCount}
                description="Waiting for practice reply"
                icon="⏳"
              />
            </div>

            {/* Recent Reviews Section */}
            <div className="bg-white dark:bg-[#161B22] rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden">
              <div className="p-6 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    Recent Patient Feedback
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Latest reviews pulled from your Google Business Profile
                  </p>
                </div>
                <Link
                  href="/dashboard/reviews"
                  className="text-xs font-bold text-[#0FB5A6] hover:underline"
                >
                  View all reviews →
                </Link>
              </div>

              {recentReviews.length === 0 ? (
                <div className="p-8">
                  <EmptyState
                    icon="💬"
                    title="No reviews found yet"
                    description="Connect your Google Business Profile and sync reviews, or send your first review request to a patient."
                    actionLabel="Sync Google Reviews"
                    onAction={handleSyncNow}
                  />
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {recentReviews.map((rev) => (
                    <div
                      key={rev._id}
                      className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors"
                    >
                      <div className="space-y-1.5 max-w-2xl">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-slate-900 dark:text-white">
                            {rev.customerDisplayName || 'Patient'}
                          </span>
                          <span className="text-xs text-amber-500 font-bold">
                            {'★'.repeat(rev.rating)}
                            <span className="text-slate-300 dark:text-slate-700">
                              {'★'.repeat(5 - rev.rating)}
                            </span>
                          </span>
                          <span className="text-[11px] text-slate-400">
                            {new Date(rev.reviewDate).toLocaleDateString()}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                          {rev.reviewText ? `"${rev.reviewText}"` : 'No written review text provided.'}
                        </p>
                        {rev.responseStatus === 'responded' && rev.responseText && (
                          <div className="mt-2 text-[11px] text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/30 p-2.5 rounded-xl border border-emerald-200 dark:border-emerald-800/60">
                            <strong>Published Response:</strong> &ldquo;{rev.responseText}&rdquo;
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2 self-start sm:self-center">
                        <Badge
                          variant={
                            rev.publishStatus === 'published'
                              ? 'success'
                              : rev.publishStatus === 'draft'
                              ? 'warning'
                              : rev.publishStatus === 'failed'
                              ? 'error'
                              : 'neutral'
                          }
                        >
                          {rev.publishStatus === 'published'
                            ? 'Published'
                            : rev.publishStatus === 'draft'
                            ? 'Draft Saved'
                            : rev.publishStatus === 'failed'
                            ? 'Publish Failed'
                            : 'Unanswered'}
                        </Badge>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => handleOpenQuickReply(rev)}
                        >
                          {rev.responseStatus === 'responded' ? 'Edit Reply' : 'Reply with AI'}
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* AI Quick Reply Modal */}
      <Modal
        isOpen={aiModalOpen}
        onClose={() => setAiModalOpen(false)}
        title="AI-Assisted Review Response"
        description="Review, refine, and publish a compliant reply directly to Google Maps."
      >
        {selectedReview && (
          <div className="space-y-4">
            <div className="bg-slate-50 dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 text-xs">
              <div className="flex items-center justify-between mb-1.5">
                <span className="font-bold text-slate-900 dark:text-white">
                  {selectedReview.customerDisplayName}
                </span>
                <span className="text-amber-500 font-bold">
                  {'★'.repeat(selectedReview.rating)}
                </span>
              </div>
              <p className="text-slate-600 dark:text-slate-300">
                {selectedReview.reviewText ? `"${selectedReview.reviewText}"` : 'Star rating only.'}
              </p>
            </div>

            {/* Tone selector */}
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                AI Tone:
              </span>
              <div className="flex gap-1.5">
                {['Warm', 'Professional', 'Friendly', 'Concise'].map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setSelectedTone(t)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
                      selectedTone === t
                        ? 'bg-[#0FB5A6] text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            <Button
              size="sm"
              variant="secondary"
              loading={generatingAi}
              onClick={handleGenerateAiDraft}
              className="w-full"
            >
              ✨ Generate AI Suggestion
            </Button>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Draft Response (Human Review Required)
              </label>
              <textarea
                rows={4}
                value={responseText}
                onChange={(e) => setResponseText(e.target.value)}
                placeholder="Write or edit your practice reply here..."
                className="w-full bg-slate-50 dark:bg-[#0D1117] border border-slate-200 dark:border-slate-700 rounded-xl p-3 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:border-[#0FB5A6]"
              />
              <p className="mt-1 text-[11px] text-slate-400">
                Never disclose patient health details or clinical diagnosis in online responses.
              </p>
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-slate-100 dark:border-slate-800">
              <Button variant="ghost" size="sm" onClick={handleSaveDraft} loading={publishing}>
                Save Draft Locally
              </Button>
              <Button size="sm" onClick={handlePublishReply} loading={publishing}>
                Publish Directly to Google
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
