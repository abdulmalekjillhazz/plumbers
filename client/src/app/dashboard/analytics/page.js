"use client";

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import api, { getApiErrorMessage } from '../../../lib/api';
import StatCard from '../../../components/ui/StatCard';
import Button from '../../../components/ui/Button';
import Toast from '../../../components/ui/Toast';
import EmptyState from '../../../components/ui/EmptyState';
import { StatCardSkeleton } from '../../../components/ui/LoadingSkeleton';

export default function AnalyticsPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState(null);
  const [toast, setToast] = useState({ message: '', type: 'info' });

  const fetchAnalytics = useCallback(async () => {
    try {
      const res = await api.get('/analytics');
      setStats(res.data.data);
    } catch (err) {
      setToast({ message: getApiErrorMessage(err), type: 'error' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // This callback only updates React state after its API request settles.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchAnalytics();
  }, [fetchAnalytics]);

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
              <Link href="/dashboard/analytics" className="px-3 py-1.5 rounded-xl bg-[#0FB5A6]/10 text-[#0FB5A6] dark:bg-[#0FB5A6]/20">
                Analytics
              </Link>
              <Link href="/dashboard/team" className="px-3 py-1.5 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800">
                Team
              </Link>
              <Link href="/dashboard/settings" className="px-3 py-1.5 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800">
                Settings
              </Link>
            </nav>
          </div>

          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              setLoading(true);
              fetchAnalytics();
            }}
          >
            ↻ Refresh Metrics
          </Button>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        <div>
          <h1 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
            Practice Reputation Analytics
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Real-time analytics aggregated directly from your practice reviews and invitations database.
          </p>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCardSkeleton />
            <StatCardSkeleton />
            <StatCardSkeleton />
            <StatCardSkeleton />
          </div>
        ) : !stats || stats.totalReviews === 0 ? (
          <EmptyState
            icon="📊"
            title="No review data available yet"
            description="Once you synchronize reviews from Google Business Profile or send patient requests, analytics and rating trends will appear here."
            actionLabel="Go to Overview"
            onAction={() => router.push('/dashboard')}
          />
        ) : (
          <div className="space-y-8">
            {/* Top Stat Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard
                title="Total Reviews"
                value={stats.totalReviews}
                description="Verified reviews in database"
                icon="💬"
              />
              <StatCard
                title="Average Star Rating"
                value={stats.averageRating > 0 ? `${stats.averageRating}★` : '—'}
                description="Google rating"
                icon="★"
              />
              <StatCard
                title="Response Rate"
                value={`${stats.responseRate}%`}
                description="Published replies"
                icon="✓"
              />
              <StatCard
                title="AI Responses Drafted"
                value={stats.aiResponsesGenerated}
                description="Generated this month"
                icon="✨"
              />
            </div>

            {/* Rating Breakdown & Request Conversion */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Star Rating Distribution */}
              <div className="bg-white dark:bg-[#161B22] p-6 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-4">
                  Rating Distribution
                </h3>
                <div className="space-y-3">
                  {[5, 4, 3, 2, 1].map((star) => {
                    const count = stats.ratingDistribution?.[star] || 0;
                    const percent = stats.totalReviews > 0 ? Math.round((count / stats.totalReviews) * 100) : 0;
                    return (
                      <div key={star} className="flex items-center gap-3 text-xs">
                        <span className="w-12 font-semibold text-slate-700 dark:text-slate-300">
                          {star} Star
                        </span>
                        <div className="flex-1 h-3 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${
                              star >= 4
                                ? 'bg-emerald-500'
                                : star === 3
                                ? 'bg-amber-400'
                                : 'bg-rose-500'
                            }`}
                            style={{ width: `${percent}%` }}
                          />
                        </div>
                        <span className="w-12 text-right font-medium text-slate-400">
                          {count} ({percent}%)
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Review Request Funnel */}
              <div className="bg-white dark:bg-[#161B22] p-6 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-4">
                  Review Invitation Performance
                </h3>
                <div className="space-y-4">
                  <div className="flex justify-between items-center p-3 rounded-2xl bg-slate-50 dark:bg-slate-900 text-xs">
                    <span className="text-slate-600 dark:text-slate-400">Total Invitations Created</span>
                    <span className="font-bold text-slate-900 dark:text-white text-sm">
                      {stats.totalRequests}
                    </span>
                  </div>
                  <div className="flex justify-between items-center p-3 rounded-2xl bg-slate-50 dark:bg-slate-900 text-xs">
                    <span className="text-slate-600 dark:text-slate-400">Completed Reviews</span>
                    <span className="font-bold text-emerald-600 dark:text-emerald-400 text-sm">
                      {stats.completedRequests}
                    </span>
                  </div>
                  <div className="flex justify-between items-center p-3 rounded-2xl bg-slate-50 dark:bg-slate-900 text-xs">
                    <span className="text-slate-600 dark:text-slate-400">Conversion Rate</span>
                    <span className="font-bold text-[#0FB5A6] text-sm">
                      {stats.conversionRate}%
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-normal">
                    Based on patient feedback invitations tracked through verified Google review links.
                  </p>
                </div>
              </div>
            </div>

            {/* Monthly Trend Data */}
            {stats.monthlyTrend && stats.monthlyTrend.length > 0 && (
              <div className="bg-white dark:bg-[#161B22] p-6 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-4">
                  Monthly Review History
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
                  {stats.monthlyTrend.map((m, idx) => (
                    <div
                      key={idx}
                      className="p-3.5 rounded-2xl border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 text-center"
                    >
                      <div className="text-xs font-bold text-slate-500">{m.month} {m.year}</div>
                      <div className="text-lg font-black text-slate-900 dark:text-white mt-1">
                        {m.count}
                      </div>
                      <div className="text-[11px] text-amber-500 font-semibold mt-0.5">
                        {m.avgRating}★ avg
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
