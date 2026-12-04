"use client";

import { useEffect, useState, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import api, { getApiErrorMessage } from '../../../lib/api';
import { useAuthStore } from '../../../store/authStore';
import Button from '../../../components/ui/Button';
import Badge from '../../../components/ui/Badge';
import Modal from '../../../components/ui/Modal';
import Toast from '../../../components/ui/Toast';
import EmptyState from '../../../components/ui/EmptyState';
import { TableSkeleton } from '../../../components/ui/LoadingSkeleton';
import BrandLogo from '../../../components/BrandLogo';
import { MessageIcon, EditIcon } from '../../../components/ui/Icons';
import WorkspaceFilters from '../../../components/WorkspaceFilters';
import WorkspaceNav from '../../../components/WorkspaceNav';

const FILTERS = [
  { id: 'all', label: 'All Reviews' },
  { id: 'unanswered', label: 'Unanswered' },
  { id: 'responded', label: 'Responded' },
  { id: 'positive', label: 'Positive (4-5★)' },
  { id: 'neutral', label: 'Neutral (3★)' },
  { id: 'negative', label: 'Needs Attention (1-2★)' },
];

export default function ReviewsManagementPage() {
  return <Suspense fallback={<TableSkeleton rows={4} />}><ReviewsContent /></Suspense>;
}

function ReviewsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, organization } = useAuthStore();
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const status = searchParams.get('status');
  const activeFilter = FILTERS.some((filter) => filter.id === status) ? status : 'all';
  function setActiveFilter(filter) {
    const url = new URL(window.location.href);
    if (filter === 'all') url.searchParams.delete('status');
    else url.searchParams.set('status', filter);
    window.history.replaceState(null, '', url);
  }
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

  const [loadError, setLoadError] = useState('');
  const [revision, setRevision] = useState(0);
  const filtered = activeFilter !== 'all' || Boolean(searchQuery.trim());

  useEffect(() => {
    const controller = new AbortController();
    async function loadReviews() {
      setLoading(true);
      setLoadError('');
      try {
        const params = { page: currentPage, limit: 10, sort: '-reviewDate' };
        if (activeFilter !== 'all') params.status = activeFilter;
        if (searchQuery.trim()) params.search = searchQuery.trim();
        const res = await api.get('/reviews', { params, signal: controller.signal });
        if (controller.signal.aborted) return;
        const data = res.data.data;
        setReviews(data.reviews || []);
        setTotalPages(data.pagination?.pages || 1);
        setTotalCount(data.pagination?.total || 0);
      } catch (err) {
        if (!controller.signal.aborted) setLoadError(getApiErrorMessage(err));
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    const timer = setTimeout(loadReviews, searchQuery.trim() ? 250 : 0);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [activeFilter, currentPage, searchQuery, revision]);

  function refreshReviews() {
    setRevision((value) => value + 1);
  }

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
      refreshReviews();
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
      refreshReviews();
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
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-wrap items-center justify-between gap-2 min-h-16 py-2">
          <div className="flex items-center gap-6">
            <Link href="/dashboard" className="flex items-center gap-2.5">
              <BrandLogo size={36} />
              <span className="font-extrabold text-base tracking-tight text-slate-900 dark:text-white">
                ReviewGrin
              </span>
            </Link>
          </div>

          <div className="flex items-center gap-3">
            <Link href="/dashboard">
              <Button size="sm" variant="secondary">
                ← Back to Dashboard
              </Button>
            </Link>
          </div>
        </div>
        <WorkspaceNav />
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div>
          <h1 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
            Patient reviews
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Read what people are saying about your practice. Open a review to write a reply or pick up a saved draft.
          </p>
        </div>

        <WorkspaceFilters
          label="Filter reviews"
          options={FILTERS}
          value={activeFilter}
          onFilter={(value) => {
            setActiveFilter(value);
            setCurrentPage(1);
          }}
          query={searchQuery}
          onSearch={(value) => {
            setSearchQuery(value);
            setCurrentPage(1);
          }}
          placeholder="Search by name or keyword"
        />

        {/* Reviews List */}
        {loading ? (
          <TableSkeleton rows={5} />
        ) : loadError ? (
          <EmptyState title="We couldn’t load your reviews" description={loadError} actionLabel="Try again" onAction={refreshReviews} />
        ) : reviews.length === 0 ? (
          <EmptyState
            icon={<MessageIcon />}
            title={filtered ? 'No matching reviews' : 'Your Google reviews will appear here'}
            description={filtered ? 'Try another name or keyword, or clear the filters to see all reviews.' : 'Check your Google Business Profile connection in Settings, then sync your reviews from the overview.'}
            actionLabel={filtered ? 'Clear filters' : 'Open settings'}
            onAction={() => {
              if (!filtered) return router.push('/dashboard/settings');
              setCurrentPage(1);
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
                        {rev.publishStatus === 'published' && 'Published on Google Maps:'}
                        {rev.publishStatus === 'draft' && 'Local Draft (Not yet live on Google):'}
                        {rev.publishStatus === 'failed' && 'Publication Failed (Needs Retry):'}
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
                      : 'Write Reply'}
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
                Tone:
              </span>
              <div className="flex gap-1.5">
                {['Warm', 'Professional', 'Friendly', 'Concise'].map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setSelectedTone(t)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
                      selectedTone === t
                        ? 'bg-teal-800 text-white'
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
              <EditIcon className="w-3.5 h-3.5" />
              Suggest compliant reply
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
