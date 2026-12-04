"use client";

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import api, { getApiErrorMessage } from '../../../lib/api';
import Button from '../../../components/ui/Button';
import Input from '../../../components/ui/Input';
import Select from '../../../components/ui/Select';
import Badge from '../../../components/ui/Badge';
import Modal from '../../../components/ui/Modal';
import Toast from '../../../components/ui/Toast';
import EmptyState from '../../../components/ui/EmptyState';
import StatCard from '../../../components/ui/StatCard';
import { TableSkeleton } from '../../../components/ui/LoadingSkeleton';

export default function ReviewRequestsPage() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState('all');
  const [search, setSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  // New Request Modal State
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [newCustomerName, setNewCustomerName] = useState('');
  const [newCustomerEmail, setNewCustomerEmail] = useState('');
  const [newCustomerPhone, setNewCustomerPhone] = useState('');
  const [deliveryChannel, setDeliveryChannel] = useState('email');
  const [consentChecked, setConsentChecked] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState({ message: '', type: 'info' });

  // Action loading states
  const [sendingId, setSendingId] = useState(null);

  const fetchRequests = useCallback(async () => {
    try {
      const params = {
        page: currentPage,
        limit: 15,
      };
      if (filterStatus !== 'all') params.status = filterStatus;
      if (search.trim()) params.search = search.trim();

      const res = await api.get('/review-requests', { params });
      setRequests(res.data.data || []);
      setTotalPages(res.data.pagination?.pages || 1);
      setTotalCount(res.data.pagination?.total || 0);
    } catch (err) {
      setToast({ message: getApiErrorMessage(err), type: 'error' });
    } finally {
      setLoading(false);
    }
  }, [currentPage, filterStatus, search]);

  useEffect(() => {
    // This callback only updates React state after its API request settles.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchRequests();
  }, [fetchRequests]);

  // Create Review Request
  const handleCreateRequest = async (e) => {
    e.preventDefault();
    if (!consentChecked) {
      setToast({
        message: 'Patient consent is required to send messaging invitations.',
        type: 'error',
      });
      return;
    }

    try {
      setSubmitting(true);
      await api.post('/review-requests', {
        customerName: newCustomerName.trim(),
        customerEmail: newCustomerEmail.trim(),
        customerPhone: newCustomerPhone.trim() || undefined,
        deliveryChannel,
        consent: true,
      });

      setToast({ message: 'Review invitation record created successfully.', type: 'success' });
      setCreateModalOpen(false);
      setNewCustomerName('');
      setNewCustomerEmail('');
      setNewCustomerPhone('');
      setConsentChecked(false);
      fetchRequests();
    } catch (err) {
      setToast({ message: getApiErrorMessage(err), type: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  // Dispatch Invitation
  const handleSendRequest = async (id) => {
    try {
      setSendingId(id);
      const res = await api.post(`/review-requests/${id}/send`);
      setToast({ message: res.data.message || 'Invitation sent successfully.', type: 'success' });
      fetchRequests();
    } catch (err) {
      setToast({ message: getApiErrorMessage(err), type: 'error' });
    } finally {
      setSendingId(null);
    }
  };

  // Delete Request
  const handleDeleteRequest = async (id) => {
    if (!confirm('Are you sure you want to delete this review request?')) return;
    try {
      await api.delete(`/review-requests/${id}`);
      setToast({ message: 'Review request deleted.', type: 'info' });
      fetchRequests();
    } catch (err) {
      setToast({ message: getApiErrorMessage(err), type: 'error' });
    }
  };

  // Calculate quick summary metrics
  const sentCount = requests.filter((r) => ['sent', 'opened', 'clicked', 'completed'].includes(r.status)).length;
  const openedCount = requests.filter((r) => ['opened', 'clicked', 'completed'].includes(r.status)).length;
  const completedCount = requests.filter((r) => r.status === 'completed').length;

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
              <Link href="/dashboard/review-requests" className="px-3 py-1.5 rounded-xl bg-[#0FB5A6]/10 text-[#0FB5A6] dark:bg-[#0FB5A6]/20">
                Requests
              </Link>
              <Link href="/dashboard/analytics" className="px-3 py-1.5 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800">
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

          <Button size="sm" onClick={() => setCreateModalOpen(true)}>
            + Send Review Request
          </Button>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div>
          <h1 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
            Review Invitations
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Send compliant, unbiased feedback requests directly to patients following their appointments.
          </p>
        </div>

        {/* Status Metrics */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <StatCard title="Total Created" value={totalCount} icon="📋" />
          <StatCard title="Dispatched / Sent" value={sentCount} icon="✉️" />
          <StatCard title="Opened" value={openedCount} icon="👀" />
          <StatCard title="Completed" value={completedCount} icon="★" />
        </div>

        {/* Filter Bar */}
        <div className="bg-white dark:bg-[#161B22] p-4 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-1.5 overflow-x-auto">
            {['all', 'pending', 'sent', 'opened', 'completed', 'failed'].map((st) => (
              <button
                key={st}
                onClick={() => {
                  setFilterStatus(st);
                  setCurrentPage(1);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold capitalize whitespace-nowrap transition-colors ${
                  filterStatus === st
                    ? 'bg-[#0FB5A6] text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          <div className="w-full sm:w-64">
            <input
              type="text"
              placeholder="Search patient name or email..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full bg-slate-50 dark:bg-[#0D1117] border border-slate-200 dark:border-slate-700/80 rounded-2xl px-3.5 py-2 text-xs text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-[#0FB5A6]"
            />
          </div>
        </div>

        {/* Requests Table */}
        {loading ? (
          <TableSkeleton rows={5} />
        ) : requests.length === 0 ? (
          <EmptyState
            icon="✉️"
            title="No review requests found"
            description="Create your first patient review request to start gathering verified Google reviews."
            actionLabel="Create Review Request"
            onAction={() => setCreateModalOpen(true)}
          />
        ) : (
          <div className="bg-white dark:bg-[#161B22] rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-900 border-b border-slate-100 dark:border-slate-800 text-slate-500 font-semibold">
                  <tr>
                    <th className="px-6 py-4">Patient Name</th>
                    <th className="px-6 py-4">Delivery Channel</th>
                    <th className="px-6 py-4">Status</th>
                    <th className="px-6 py-4">Created Date</th>
                    <th className="px-6 py-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {requests.map((req) => (
                    <tr key={req._id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                      <td className="px-6 py-4">
                        <div className="font-bold text-slate-900 dark:text-white">
                          {req.customerName}
                        </div>
                        <div className="text-[11px] text-slate-400">{req.customerEmail}</div>
                        {req.customerPhone && (
                          <div className="text-[10px] text-slate-400">{req.customerPhone}</div>
                        )}
                      </td>

                      <td className="px-6 py-4 capitalize text-slate-600 dark:text-slate-300">
                        {req.deliveryChannel || 'email'}
                      </td>

                      <td className="px-6 py-4">
                        <Badge
                          variant={
                            req.status === 'completed'
                              ? 'success'
                              : req.status === 'opened' || req.status === 'clicked'
                              ? 'teal'
                              : req.status === 'sent'
                              ? 'info'
                              : req.status === 'failed'
                              ? 'error'
                              : 'warning'
                          }
                        >
                          {req.status.toUpperCase()}
                        </Badge>
                      </td>

                      <td className="px-6 py-4 text-slate-500">
                        {new Date(req.createdAt).toLocaleDateString()}
                      </td>

                      <td className="px-6 py-4 text-right space-x-2">
                        {req.status === 'pending' && (
                          <Button
                            size="sm"
                            loading={sendingId === req._id}
                            onClick={() => handleSendRequest(req._id)}
                          >
                            Send Now
                          </Button>
                        )}
                        {req.status === 'sent' && (
                          <Button
                            size="sm"
                            variant="secondary"
                            loading={sendingId === req._id}
                            onClick={() => handleSendRequest(req._id)}
                          >
                            Resend
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleDeleteRequest(req._id)}
                        >
                          Delete
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between p-4 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500">
                <span>Page {currentPage} of {totalPages}</span>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={currentPage <= 1}
                    onClick={() => setCurrentPage((p) => p - 1)}
                  >
                    Previous
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={currentPage >= totalPages}
                    onClick={() => setCurrentPage((p) => p + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Create Request Modal */}
      <Modal
        isOpen={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        title="Send Patient Review Request"
        description="Invite a patient to share their experience on your Google Business Profile."
      >
        <form onSubmit={handleCreateRequest} className="space-y-4">
          <Input
            label="Patient Name"
            name="customerName"
            required
            value={newCustomerName}
            onChange={(e) => setNewCustomerName(e.target.value)}
            placeholder="e.g. Rachel Greenwald"
          />

          <Input
            label="Patient Email"
            name="customerEmail"
            type="email"
            required
            value={newCustomerEmail}
            onChange={(e) => setNewCustomerEmail(e.target.value)}
            placeholder="rachel@example.com"
          />

          <Input
            label="Mobile Phone (Optional for SMS)"
            name="customerPhone"
            type="tel"
            value={newCustomerPhone}
            onChange={(e) => setNewCustomerPhone(e.target.value)}
            placeholder="(512) 555-0182"
            hint="SMS is delivered if Twilio provider is configured in environment."
          />

          <Select
            label="Delivery Channel"
            name="deliveryChannel"
            value={deliveryChannel}
            onChange={(e) => setDeliveryChannel(e.target.value)}
            options={[
              { value: 'email', label: 'Email Only' },
              { value: 'sms', label: 'SMS Only' },
              { value: 'both', label: 'Both Email & SMS' },
            ]}
          />

          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={consentChecked}
                onChange={(e) => setConsentChecked(e.target.checked)}
                className="mt-0.5 rounded text-[#0FB5A6] focus:ring-[#0FB5A6]"
                required
              />
              <span className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Patient has consented to receive practice communications and review requests in compliance with messaging regulations.
              </span>
            </label>
          </div>

          <div className="flex items-center justify-between pt-4 border-t border-slate-100 dark:border-slate-800">
            <Button variant="ghost" onClick={() => setCreateModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              Create Request
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
