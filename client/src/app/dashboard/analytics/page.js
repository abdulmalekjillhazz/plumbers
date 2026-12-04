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
import BrandLogo from '../../../components/BrandLogo';
import { ChartIcon, MessageIcon, StarIcon, CheckIcon, EditIcon } from '../../../components/ui/Icons';
import WorkspaceNav from '../../../components/WorkspaceNav';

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
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-wrap items-center justify-between gap-2 min-h-16 py-2">
          <div className="flex items-center gap-6">
            <Link href="/dashboard" className="flex items-center gap-2.5">
              <BrandLogo size={36} />
              <span className="font-extrabold text-base tracking-tight text-slate-900 dark:text-white">
                ReviewGrin
              </span>
            </Link>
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
        <WorkspaceNav />
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        <div>
          <h1 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
            Review analytics
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Track ratings, replies and invitations over time.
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
            icon={<ChartIcon />}
            title="No review data available yet"
            description="Once you synchronize reviews from Google Business Profile or send invitations, analytics and rating trends will appear here."
            actionLabel="Go to Overview"
            onAction={() => router.push('/dashboard')}
          />
        ) : (
          <div className="space-y-8">
            {/* Top Stat Cards */}
            <div className="workspace-metrics">
              <StatCard
                title="Total Reviews"
                value={stats.totalReviews}
                description="Verified reviews in database"
                icon={<MessageIcon />}
              />
              <StatCard
                title="Average Star Rating"
                value={stats.averageRating > 0 ? `${stats.averageRating}` : '—'}
                description="Google rating"
                icon={<StarIcon />}
              />
              <StatCard
                title="Response Rate"
                value={`${stats.responseRate}%`}
                description="Published replies"
                icon={<CheckIcon />}
              />
              <StatCard
                title="Reply Drafts Created"
                value={stats.aiResponsesGenerated}
                description="Created this month"
                icon={<EditIcon />}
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
