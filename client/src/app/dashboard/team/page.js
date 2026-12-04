"use client";

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '../../../store/authStore';
import api, { getApiErrorMessage } from '../../../lib/api';
import Button from '../../../components/ui/Button';
import Input from '../../../components/ui/Input';
import Select from '../../../components/ui/Select';
import Badge from '../../../components/ui/Badge';
import Toast from '../../../components/ui/Toast';
import Modal from '../../../components/ui/Modal';
import EmptyState from '../../../components/ui/EmptyState';
import { TableSkeleton } from '../../../components/ui/LoadingSkeleton';

export default function TeamManagementPage() {
  const router = useRouter();
  const { user, loading: authLoading, fetchMe } = useAuthStore();

  const [members, setMembers] = useState([]);
  const [invitations, setInvitations] = useState([]);
  const [loading, setLoading] = useState(true);

  // Invite modal state
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('staff');
  const [inviting, setInviting] = useState(false);

  // Action state
  const [actionLoadingId, setActionLoadingId] = useState(null);
  const [toast, setToast] = useState({ message: '', type: 'info' });

  const fetchTeam = useCallback(async () => {
    try {
      const res = await api.get('/team');
      setMembers(res.data.data.members || []);
      setInvitations(res.data.data.invitations || []);
    } catch (err) {
      setToast({ message: getApiErrorMessage(err), type: 'error' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMe();
  }, [fetchMe]);

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace('/login');
      return;
    }
    if (user) {
      // This callback only updates React state after its API request settles.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      fetchTeam();
    }
  }, [user, authLoading, router, fetchTeam]);

  // Create Invitation
  const handleCreateInvite = async (e) => {
    e.preventDefault();
    if (!inviteEmail.trim()) return;

    try {
      setInviting(true);
      const res = await api.post('/team/invitations', {
        email: inviteEmail.trim(),
        role: inviteRole,
      });

      setToast({ message: res.data.message || 'Invitation sent successfully.', type: 'success' });
      setInviteModalOpen(false);
      setInviteEmail('');
      setInviteRole('staff');
      fetchTeam();
    } catch (err) {
      setToast({ message: getApiErrorMessage(err), type: 'error' });
    } finally {
      setInviting(false);
    }
  };

  // Resend Invitation
  const handleResendInvite = async (id) => {
    try {
      setActionLoadingId(id);
      const res = await api.post(`/team/invitations/${id}/resend`);
      setToast({ message: res.data.message || 'Invitation resent.', type: 'success' });
      fetchTeam();
    } catch (err) {
      setToast({ message: getApiErrorMessage(err), type: 'error' });
    } finally {
      setActionLoadingId(null);
    }
  };

  // Revoke Invitation
  const handleRevokeInvite = async (id) => {
    if (!confirm('Are you sure you want to revoke this invitation?')) return;
    try {
      setActionLoadingId(id);
      await api.delete(`/team/invitations/${id}`);
      setToast({ message: 'Invitation revoked.', type: 'info' });
      fetchTeam();
    } catch (err) {
      setToast({ message: getApiErrorMessage(err), type: 'error' });
    } finally {
      setActionLoadingId(null);
    }
  };

  // Remove Member
  const handleRemoveMember = async (id, name) => {
    if (!confirm(`Are you sure you want to remove ${name} from this practice?`)) return;
    try {
      setActionLoadingId(id);
      await api.delete(`/team/members/${id}`);
      setToast({ message: `${name} has been removed.`, type: 'info' });
      fetchTeam();
    } catch (err) {
      setToast({ message: getApiErrorMessage(err), type: 'error' });
    } finally {
      setActionLoadingId(null);
    }
  };

  // Change Member Role
  const handleChangeRole = async (id, newRole) => {
    try {
      setActionLoadingId(id);
      await api.patch(`/team/members/${id}/role`, { role: newRole });
      setToast({ message: 'Member role updated.', type: 'success' });
      fetchTeam();
    } catch (err) {
      setToast({ message: getApiErrorMessage(err), type: 'error' });
    } finally {
      setActionLoadingId(null);
    }
  };

  const isOwner = user?.role === 'owner';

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
              <Link href="/dashboard/team" className="px-3 py-1.5 rounded-xl bg-[#0FB5A6]/10 text-[#0FB5A6] dark:bg-[#0FB5A6]/20">
                Team
              </Link>
              <Link href="/dashboard/settings" className="px-3 py-1.5 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800">
                Settings
              </Link>
            </nav>
          </div>

          {isOwner && (
            <Button size="sm" onClick={() => setInviteModalOpen(true)}>
              + Invite Team Member
            </Button>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        <div>
          <h1 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
            Practice Team
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Manage practice administrators and staff members who collaborate on review drafting and patient invitations.
          </p>
        </div>

        {/* Members List */}
        <section className="bg-white dark:bg-[#161B22] rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden">
          <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">Active Members</h2>
            <span className="text-xs text-slate-400">{members.length} member(s)</span>
          </div>

          {loading ? (
            <div className="p-6">
              <TableSkeleton rows={3} />
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {members.map((m) => (
                <div
                  key={m._id}
                  className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/50 dark:hover:bg-slate-800/30"
                >
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center font-bold text-slate-700 dark:text-slate-300">
                      {m.name.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <div className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white flex items-center gap-2">
                        <span>{m.name}</span>
                        {m._id === user?.id && <Badge variant="neutral">You</Badge>}
                      </div>
                      <div className="text-[11px] text-slate-400">{m.email}</div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    {isOwner && m.role !== 'owner' ? (
                      <select
                        value={m.role}
                        onChange={(e) => handleChangeRole(m._id, e.target.value)}
                        disabled={actionLoadingId === m._id}
                        className="bg-slate-50 dark:bg-[#0D1117] border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-1 text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:border-[#0FB5A6]"
                      >
                        <option value="admin">Administrator</option>
                        <option value="staff">Staff</option>
                      </select>
                    ) : (
                      <Badge variant={m.role === 'owner' ? 'teal' : m.role === 'admin' ? 'info' : 'neutral'}>
                        {m.role.toUpperCase()}
                      </Badge>
                    )}

                    {isOwner && m.role !== 'owner' && (
                      <Button
                        size="sm"
                        variant="ghost"
                        loading={actionLoadingId === m._id}
                        onClick={() => handleRemoveMember(m._id, m.name)}
                      >
                        Remove
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Pending Invitations */}
        {invitations.length > 0 && (
          <section className="bg-white dark:bg-[#161B22] rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden">
            <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">Pending Invitations</h2>
              <span className="text-xs text-slate-400">{invitations.length} pending</span>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {invitations.map((inv) => (
                <div
                  key={inv._id}
                  className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div>
                    <div className="font-bold text-xs text-slate-900 dark:text-white">
                      {inv.email}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      Invited as {inv.role.toUpperCase()} • Expires {new Date(inv.expiresAt).toLocaleDateString()}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      loading={actionLoadingId === inv._id}
                      onClick={() => handleResendInvite(inv._id)}
                    >
                      Resend
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      loading={actionLoadingId === inv._id}
                      onClick={() => handleRevokeInvite(inv._id)}
                    >
                      Revoke
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>

      {/* Invite Member Modal */}
      <Modal
        isOpen={inviteModalOpen}
        onClose={() => setInviteModalOpen(false)}
        title="Invite Practice Team Member"
        description="Send a secure invitation to an administrator or staff member."
      >
        <form onSubmit={handleCreateInvite} className="space-y-4">
          <Input
            label="Colleague Email Address"
            type="email"
            required
            value={inviteEmail}
            onChange={(e) => setInviteEmail(e.target.value)}
            placeholder="colleague@practice.com"
          />

          <Select
            label="Role Permissions"
            value={inviteRole}
            onChange={(e) => setInviteRole(e.target.value)}
            options={[
              { value: 'staff', label: 'Staff (Can draft AI responses & send review requests)' },
              { value: 'admin', label: 'Admin (Full team & settings access, cannot transfer ownership)' },
            ]}
          />

          <p className="text-[11px] text-slate-400 leading-normal">
            An invitation email with a secure registration link will be sent to the recipient, valid for 7 days.
          </p>

          <div className="flex justify-end gap-2 pt-4 border-t border-slate-100 dark:border-slate-800">
            <Button variant="ghost" onClick={() => setInviteModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={inviting}>
              Send Invitation
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
