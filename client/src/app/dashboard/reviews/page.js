"use client";

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import api, { getApiErrorMessage } from '../../../lib/api';
import { useAuthStore } from '../../../store/authStore';
import Button from '../../../components/ui/Button';
import Badge from '../../../components/ui/Badge';
import Modal from '../../../components/ui/Modal';
import Toast from '../../../components/ui/Toast';
import EmptyState from '../../../components/ui/EmptyState';
import { TableSkeleton } from '../../../components/ui/LoadingSkeleton';

const FILTERS = [
  { id: 'all', label: 'All Reviews' },
  { id: 'unanswered', label: 'Unanswered' },
  { id: 'responded', label: 'Responded' },
  { id: 'positive', label: 'Positive (4-5★)' },
  { id: 'neutral', label: 'Neutral (3★)' },
  { id: 'negative', label: 'Needs Attention (1-2★)' },
];

export default function ReviewsManagementPage() {
  const { user, organization } = useAuthStore();
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeFilter, setActiveFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  // Response Modal State
  const [activeModalReview, setActiveModalReview] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [draftResponse, setDraftResponse] = useState('');
  const [selectedTone, setSelectedTone] = useState('Warm');
  const [generatingAi, setGeneratingAi] = useState(false);
  const [savingAction, setSavingAction] = useState(false);
  const [toast, setToast] = useState({ message: '', type: 'info' });

  const fetchReviews = useCallback(async () => {
    try {
      const params = {
        page: currentPage,
        limit: 10,
        sort: '-reviewDate',
      };

      if (activeFilter !== 'all') {
        params.status = activeFilter;
      }
      if (searchQuery.trim()) {
        params.search = searchQuery.trim();
      }

      const res = await api.get('/reviews', { params });
      const data = res.data.data;
      setReviews(data.reviews || []);
      setTotalPages(data.pagination?.pages || 1);
      setTotalCount(data.pagination?.total || 0);
    } catch (err) {
      setToast({ message: getApiErrorMessage(err), type: 'error' });
    } finally {
      setLoading(false);
    }
  }, [activeFilter, currentPage, searchQuery]);

  useEffect(() => {
    // This callback only updates React state after its API request settles.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchReviews();
  }, [fetchReviews]);

  // Open response modal
  const handleOpenReplyModal = (review) => {
    setActiveModalReview(review);
    setDraftResponse(review.responseText || '');
    setSelectedTone(organization?.aiTone || 'Warm');
    setModalOpen(true);
  };

  // Generate AI Draft
  const handleGenerateAi = async () => {
    if (!activeModalReview) return;
    try {
      setGeneratingAi(true);
      const res = await api.post(`/reviews/${activeModalReview._id}/generate-response`, {
        tone: selectedTone,
      });
      setDraftResponse(res.data.data.suggestedResponse);
      setToast({ message: 'AI response suggestion generated.', type: 'info' });
    } catch (err) {
      setToast({ message: getApiErrorMessage(err), type: 'error' });
    } finally {
      setGeneratingAi(false);
    }
  };

  // Save Draft locally
  const handleSaveDraftLocally = async () => {
    if (!activeModalReview || !draftResponse.trim()) {
      setToast({ message: 'Please enter response text', type: 'error' });
      return;
    }

    try {
      setSavingAction(true);
      await api.patch(`/reviews/${activeModalReview._id}`, {
        responseText: draftResponse.trim(),
        publishStatus: 'draft',
      });
      setToast({ message: 'Response draft saved locally.', type: 'success' });
      setModalOpen(false);
      fetchReviews();
    } catch (err) {
      setToast({ message: getApiErrorMessage(err), type: 'error' });
    } finally {
      setSavingAction(false);
    }
  };

  // Publish Directly to Google Business Profile
  const handlePublishToGoogle = async () => {
    if (!activeModalReview || !draftResponse.trim()) {
      setToast({ message: 'Please enter response text', type: 'error' });
      return;
    }

    try {
      setSavingAction(true);
      const res = await api.post(`/reviews/${activeModalReview._id}/respond`, {
        responseText: draftResponse.trim(),
        publishToGoogle: true,
      });

      setToast({
        message: res.data.message || 'Response published directly to Google Business Profile!',
        type: 'success',
      });
      setModalOpen(false);
      fetchReviews();
    } catch (err) {
      setToast({ message: getApiErrorMessage(err), type: 'error' });
    } finally {
      setSavingAction(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7FAFD] dark:bg-[#0D1117] text-slate-800 dark:text-slate-100">
      <Toast
        message={toast.message}
        type={toast.type}
        onClose={() => setToast({ message: '', type: 'info' })}
      />

      {/* Top Header */}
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
              <Link
                href="/dashboard"
                className="px-3 py-1.5 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Overview
              </Link>
              <Link
                href="/dashboard/reviews"
                className="px-3 py-1.5 rounded-xl bg-[#0FB5A6]/10 text-[#0FB5A6] dark:bg-[#0FB5A6]/20"
              >
                Reviews
              </Link>
              <Link
                href="/dashboard/review-requests"
                className="px-3 py-1.5 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Requests
              </Link>
              <Link
                href="/dashboard/analytics"
                className="px-3 py-1.5 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Analytics
              </Link>
              <Link
                href="/dashboard/team"
                className="px-3 py-1.5 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Team
              </Link>
              <Link
                href="/dashboard/settings"
                className="px-3 py-1.5 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Settings
              </Link>
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <Link href="/dashboard">
              <Button size="sm" variant="secondary">
                ← Back to Dashboard
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div>
          <h1 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
            Patient Reviews
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Manage feedback, draft healthcare-compliant AI responses, and publish replies directly to your Google Business Profile.
          </p>
        </div>

        {/* Filters and Search Bar */}
        <div className="bg-white dark:bg-[#161B22] p-4 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          {/* Filter Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-2 sm:pb-0">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                onClick={() => {
                  setActiveFilter(f.id);
                  setCurrentPage(1);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
                  activeFilter === f.id
                    ? 'bg-[#0FB5A6] text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {/* Search box */}
          <div className="relative w-full sm:w-72">
            <input
              type="text"
              placeholder="Search reviewer or keywords..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full bg-slate-50 dark:bg-[#0D1117] border border-slate-200 dark:border-slate-700/80 rounded-2xl px-4 py-2 text-xs text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-[#0FB5A6]"
            />
          </div>
        </div>

        {/* Reviews List */}
        {loading ? (
          <TableSkeleton rows={5} />
        ) : reviews.length === 0 ? (
          <EmptyState
            icon="💬"
            title="No reviews match your filter"
            description="Try changing the filter or search query, or synchronize reviews from your Google Business Profile."
            actionLabel="Reset Filters"
            onAction={() => {
              setActiveFilter('all');
              setSearchQuery('');
            }}
          />
        ) : (
          <div className="space-y-4">
            {reviews.map((rev) => (
              <div
                key={rev._id}
                className="bg-white dark:bg-[#161B22] p-6 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col md:flex-row md:items-start justify-between gap-6"
              >
                <div className="space-y-3 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-slate-900 dark:text-white">
                      {rev.customerDisplayName || 'Verified Google Reviewer'}
                    </span>
                    <span className="text-amber-500 font-bold text-xs">
                      {'★'.repeat(rev.rating)}
                      <span className="text-slate-300 dark:text-slate-700">
                        {'★'.repeat(5 - rev.rating)}
                      </span>
                    </span>
                    <span className="text-xs text-slate-400">
                      • {new Date(rev.reviewDate).toLocaleDateString()}
                    </span>
                    <Badge variant={rev.source === 'google' ? 'info' : 'neutral'}>
                      {rev.source === 'google' ? 'Google Business Profile' : 'Practice Demo'}
                    </Badge>
                  </div>

                  <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                    {rev.reviewText ? `"${rev.reviewText}"` : 'No written review text provided.'}
                  </p>

                  {/* Published or Draft Response Display */}
                  {rev.responseText && (
                    <div
                      className={`p-4 rounded-2xl border text-xs leading-relaxed ${
                        rev.publishStatus === 'published'
                          ? 'bg-emerald-50/60 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/80 text-emerald-900 dark:text-emerald-300'
                          : rev.publishStatus === 'failed'
                          ? 'bg-rose-50/60 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800/80 text-rose-900 dark:text-rose-300'
                          : 'bg-amber-50/60 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800/80 text-amber-900 dark:text-amber-300'
                      }`}
                    >
                      <div className="font-bold mb-1 flex items-center gap-2">
                        {rev.publishStatus === 'published' && '✓ Published on Google Maps:'}
                        {rev.publishStatus === 'draft' && '📝 Local Draft (Not yet live on Google):'}
                        {rev.publishStatus === 'failed' && '⚠️ Publication Failed (Needs Retry):'}
                      </div>
                      <p>&ldquo;{rev.responseText}&rdquo;</p>
                      {rev.publishError && (
                        <p className="mt-2 text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                          Error: {rev.publishError}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row md:flex-col items-start md:items-end gap-3 shrink-0">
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
                      ? 'Live on Google'
                      : rev.publishStatus === 'draft'
                      ? 'Draft Saved'
                      : rev.publishStatus === 'failed'
                      ? 'Failed'
                      : 'Unanswered'}
                  </Badge>

                  <Button
                    size="sm"
                    variant={rev.responseStatus === 'responded' ? 'secondary' : 'primary'}
                    onClick={() => handleOpenReplyModal(rev)}
                  >
                    {rev.publishStatus === 'failed'
                      ? 'Retry Publication'
                      : rev.responseStatus === 'responded'
                      ? 'Edit Response'
                      : 'Reply with AI'}
                  </Button>
                </div>
              </div>
            ))}

            {/* Pagination Controls */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between p-4 bg-white dark:bg-[#161B22] rounded-2xl border border-slate-200 dark:border-slate-800 text-xs">
                <span className="text-slate-500">
                  Showing page {currentPage} of {totalPages} ({totalCount} total)
                </span>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={currentPage <= 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={currentPage >= totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Reply & AI Generator Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Review Response Workflow"
        description="Craft a healthcare-compliant response and publish it to Google Business Profile."
      >
        {activeModalReview && (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs">
              <div className="flex items-center justify-between mb-1">
                <span className="font-bold text-slate-900 dark:text-white">
                  {activeModalReview.customerDisplayName}
                </span>
                <span className="text-amber-500 font-bold">
                  {'★'.repeat(activeModalReview.rating)}
                </span>
              </div>
              <p className="text-slate-600 dark:text-slate-300">
                {activeModalReview.reviewText ? `"${activeModalReview.reviewText}"` : 'Star rating only.'}
              </p>
            </div>

            {/* Tone selector */}
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                AI Voice:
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
              onClick={handleGenerateAi}
              className="w-full"
            >
              ✨ Generate Compliant Draft
            </Button>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Practice Reply
              </label>
              <textarea
                rows={4}
                value={draftResponse}
                onChange={(e) => setDraftResponse(e.target.value)}
                placeholder="Write or edit your practice reply here..."
                className="w-full bg-slate-50 dark:bg-[#0D1117] border border-slate-200 dark:border-slate-700 rounded-xl p-3 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:border-[#0FB5A6]"
              />
              <p className="mt-1 text-[11px] text-slate-400 leading-normal">
                Strict privacy rule: Never confirm patient status or describe medical procedures in public replies.
              </p>
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-slate-100 dark:border-slate-800">
              <Button
                variant="ghost"
                size="sm"
                onClick={handleSaveDraftLocally}
                loading={savingAction}
              >
                Save Local Draft
              </Button>
              <Button
                size="sm"
                onClick={handlePublishToGoogle}
                loading={savingAction}
              >
                Publish to Google Business
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
