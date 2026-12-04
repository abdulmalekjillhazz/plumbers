"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuthStore } from "../../store/authStore";
import api, { getApiErrorMessage } from "../../lib/api";
import BrandLogo from "../../components/BrandLogo";
import Button from "../../components/ui/Button";
import Badge from "../../components/ui/Badge";
import StatCard from "../../components/ui/StatCard";
import Toast from "../../components/ui/Toast";
import {
  InboxIcon, ClipboardIcon, EyeIcon,
  ShieldIcon,
  WrenchIcon,
  MessageIcon,
  ChartIcon,
} from "../../components/ui/Icons";

const TABS = [
  { id: "overview", label: "Overview", icon: ChartIcon, hint: "See platform activity and check which services are connected." },
  { id: "organizations", label: "Providers & plans", icon: ClipboardIcon, hint: "Change a provider’s plan, listing visibility or chat availability." },
  { id: "users", label: "User access", icon: ShieldIcon, hint: "Find an account and manage its access to ReviewGrin." },
  { id: "services", label: "Services", icon: WrenchIcon, hint: "Review provider listings and manage the services customers can find." },
  { id: "conversations", label: "Conversations", icon: InboxIcon, hint: "Review customer conversations and close or reopen a thread." },
  { id: "logs", label: "Usage & audit", icon: EyeIcon, hint: "Trace recent usage and administrative changes." },
];

export default function CentralAdminPage() {
  const router = useRouter();
  const { user, loading, fetchMe, logout } = useAuthStore();

  const [activeTab, setActiveTab] = useState("overview");
  const [overview, setOverview] = useState(null);
  const [organizations, setOrganizations] = useState([]);
  const [users, setUsers] = useState([]);
  const [services, setServices] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [logs, setLogs] = useState({ usageLogs: [], auditLogs: [] });

  const [search, setSearch] = useState("");
  const [tabLoading, setTabLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [toast, setToast] = useState({ message: "", type: "info" });

  const loadTab = useCallback(async (tab, q = "") => {
    try {
      setTabLoading(true);
      if (tab === "overview") {
        const res = await api.get("/admin/overview");
        setOverview(res.data?.data || null);
      } else if (tab === "organizations") {
        const res = await api.get("/admin/organizations", { params: { search: q } });
        setOrganizations(res.data?.data?.organizations || []);
      } else if (tab === "users") {
        const res = await api.get("/admin/users", { params: { search: q } });
        setUsers(res.data?.data?.users || []);
      } else if (tab === "services") {
        const res = await api.get("/admin/services", { params: { search: q } });
        setServices(res.data?.data?.services || []);
      } else if (tab === "conversations") {
        const res = await api.get("/admin/conversations");
        setConversations(res.data?.data?.conversations || []);
      } else if (tab === "logs") {
        const res = await api.get("/admin/logs");
        setLogs(res.data?.data || { usageLogs: [], auditLogs: [] });
      }
    } catch (err) {
      setToast({ message: getApiErrorMessage(err), type: "error" });
    } finally {
      setTabLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMe();
  }, [fetchMe]);

  useEffect(() => {
    if (!loading && !user) {
      router.replace("/login");
      return;
    }
    if (!loading && user && user.role !== "superadmin") {
      router.replace(user.role === "customer" ? "/chat" : "/dashboard");
      return;
    }
    if (user?.role === "superadmin") {
      loadTab(activeTab, search);
    }
  }, [user, loading, router, activeTab, search, loadTab]);

  const handleOrgUpdate = async (orgId, payload) => {
    try {
      setBusyId(orgId);
      await api.patch(`/admin/organizations/${orgId}`, payload);
      setToast({ message: "Provider updated.", type: "success" });
      await loadTab("organizations", search);
    } catch (err) {
      setToast({ message: getApiErrorMessage(err), type: "error" });
    } finally {
      setBusyId("");
    }
  };

  const handleUserLockToggle = async (targetUser) => {
    const isLocked = targetUser.lockUntil && new Date(targetUser.lockUntil) > new Date();
    try {
      setBusyId(targetUser._id);
      await api.patch(`/admin/users/${targetUser._id}`, { locked: !isLocked });
      setToast({
        message: isLocked ? "User account unlocked." : "User account suspended.",
        type: "info",
      });
      await loadTab("users", search);
    } catch (err) {
      setToast({ message: getApiErrorMessage(err), type: "error" });
    } finally {
      setBusyId("");
    }
  };

  const handleServiceToggle = async (svc) => {
    try {
      setBusyId(svc._id);
      await api.patch(`/admin/services/${svc._id}`, { active: !svc.active });
      setToast({ message: "Service status updated.", type: "success" });
      await loadTab("services", search);
    } catch (err) {
      setToast({ message: getApiErrorMessage(err), type: "error" });
    } finally {
      setBusyId("");
    }
  };

  const handleServiceDelete = async (id) => {
    if (!confirm("Remove this service permanently?")) return;
    try {
      setBusyId(id);
      await api.delete(`/admin/services/${id}`);
      setToast({ message: "Service removed.", type: "info" });
      await loadTab("services", search);
    } catch (err) {
      setToast({ message: getApiErrorMessage(err), type: "error" });
    } finally {
      setBusyId("");
    }
  };

  const handleConversationStatus = async (conv) => {
    const nextStatus = conv.status === "resolved" ? "active" : "resolved";
    try {
      setBusyId(conv._id);
      await api.patch(`/admin/conversations/${conv._id}`, { status: nextStatus });
      setToast({ message: "Conversation status updated.", type: "success" });
      await loadTab("conversations");
    } catch (err) {
      setToast({ message: getApiErrorMessage(err), type: "error" });
    } finally {
      setBusyId("");
    }
  };

  if (loading || !user || user.role !== "superadmin") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F7FAFD] dark:bg-[#0D1117]">
        <div className="h-8 w-8 border-3 border-[#0FB5A6]/20 border-t-[#0FB5A6] rounded-full animate-spin" />
      </div>
    );
  }

  const section = TABS.find((tab) => tab.id === activeTab);
  const switchSection = (id) => {
    setSearch("");
    setActiveTab(id);
  };
  const counts = overview?.counts || {};
  const health = overview?.systemHealth || {};
  const usage30d = overview?.usage30d || {};

  return (
    <div className="min-h-screen bg-[#F7FAFD] dark:bg-[#0D1117] text-slate-800 dark:text-slate-100">
      <Toast
        message={toast.message}
        type={toast.type}
        onClose={() => setToast({ message: "", type: "info" })}
      />

      <header className="sticky top-0 z-40 border-b border-slate-200/80 dark:border-slate-800 bg-white/95 dark:bg-[#161B22]/95 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link href="/" className="flex items-center gap-2.5">
              <BrandLogo size={34} />
              <div>
                <span className="font-extrabold text-sm sm:text-base text-slate-900 dark:text-white block leading-none">
                  ReviewGrin
                </span>
                <span className="text-[11px] font-semibold text-[#0FB5A6]">
                  Central Admin
                </span>
              </div>
            </Link>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden sm:inline text-xs text-slate-500">
              {user.email}
            </span>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => loadTab(activeTab, search)}
            >
              Refresh
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={async () => {
                await logout();
                router.replace("/login");
              }}
            >
              Sign out
            </Button>
          </div>
        </div>
      </header>

      <div className="admin-layout">
        <nav aria-label="Administration" className="admin-nav">
          <label htmlFor="admin-section">Administration</label>
          <select id="admin-section" value={activeTab} onChange={(e) => switchSection(e.target.value)}>
            {TABS.map((tab) => <option key={tab.id} value={tab.id}>{tab.label}</option>)}
          </select>
          <div className="admin-links">
            {TABS.map(({ id, label, icon: Icon }) => (
              <button type="button" key={id} aria-current={activeTab === id ? "page" : undefined} onClick={() => switchSection(id)}>
                <Icon />{label}
              </button>
            ))}
          </div>
        </nav>
        <main className="admin-content space-y-6">
          <div className="admin-heading">
            <div>
              <h1>{activeTab === "overview" ? "Platform overview" : section.label}</h1>
              <p>{section.hint}</p>
            </div>
            {["organizations", "users", "services"].includes(activeTab) && (
              <input type="search" aria-label={`Search ${section.label}`} value={search}
                placeholder={`Search ${activeTab === "organizations" ? "providers" : activeTab}…`}
                onChange={(e) => setSearch(e.target.value)} />
            )}
          </div>
        {tabLoading ? (
          <div className="py-12 text-center text-xs text-slate-400">Loading platform data...</div>
        ) : (
          <>
            {activeTab === "overview" && (
              <div className="space-y-6">
                <div className="workspace-metrics">
                  <StatCard
                    title="Service Providers"
                    value={counts.totalOrganizations || 0}
                    description={`${counts.listedOrganizations || 0} listed publicly`}
                    icon={<ShieldIcon />}
                  />
                  <StatCard
                    title="Total Accounts"
                    value={counts.totalUsers || 0}
                    description={`Customers: ${counts.usersByRole?.customer || 0} • Owners: ${counts.usersByRole?.owner || 0}`}
                    icon={<ChartIcon />}
                  />
                  <StatCard
                    title="Active Services"
                    value={counts.activeServices || 0}
                    description={`${counts.totalServices || 0} total listed`}
                    icon={<WrenchIcon />}
                  />
                  <StatCard
                    title="Live Conversations"
                    value={counts.liveConversations || 0}
                    description={`${counts.totalMessages || 0} total messages`}
                    icon={<MessageIcon />}
                  />
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <section className="bg-white dark:bg-[#161B22] rounded-2xl border border-slate-200/80 dark:border-slate-800 p-6 space-y-4">
                    <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                      Usage in the last 30 days
                    </h2>
                    <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                      {[
                        { key: "ai_service_match", label: "Service Finder Queries" },
                        { key: "provider_connect", label: "Customer–Provider Connections" },
                        { key: "chat_message", label: "Live Chat Messages" },
                        { key: "ai_reply_draft", label: "Draft Reply Suggestions" },
                      ].map((row) => (
                        <div key={row.key} className="py-3 flex items-center justify-between">
                          <span className="text-slate-600 dark:text-slate-300">{row.label}</span>
                          <span className="font-bold text-slate-900 dark:text-white">
                            {usage30d[row.key]?.events || 0} events ({usage30d[row.key]?.units || 0} units)
                          </span>
                        </div>
                      ))}
                    </div>
                  </section>

                  <section className="bg-white dark:bg-[#161B22] rounded-2xl border border-slate-200/80 dark:border-slate-800 p-6 space-y-4">
                    <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                      Connected services
                    </h2>
                    <div className="grid grid-cols-1 xl:grid-cols-2 gap-3 text-sm">
                      {[
                        { label: "MongoDB Database", ok: health.databaseReady },
                        { label: "Google OAuth", ok: health.googleOAuthConfigured },
                        { label: "Resend / Email", ok: health.emailConfigured },
                        { label: "Gemini Engine", ok: health.geminiConfigured },
                        { label: "Twilio SMS", ok: health.smsConfigured },
                        { label: "Stripe Billing", ok: health.stripeConfigured },
                      ].map((item) => (
                        <div
                          key={item.label}
                          className="p-3 rounded-xl border border-slate-100 dark:border-slate-800 flex items-center justify-between"
                        >
                          <span className="text-slate-600 dark:text-slate-300">{item.label}</span>
                          <Badge variant={item.ok ? "success" : "neutral"}>
                            {item.ok ? "Ready" : "Off"}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  </section>
                </div>
              </div>
            )}

            {activeTab === "organizations" && (
              <div className="bg-white dark:bg-[#161B22] rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-x-auto">
                <table className="workspace-table w-full text-left text-xs">
                  <thead className="border-b border-slate-100 dark:border-slate-800 text-slate-500">
                    <tr>
                      <th scope="col" className="px-5 py-3.5">Provider</th>
                      <th scope="col" className="px-5 py-3.5">Category</th>
                      <th scope="col" className="px-5 py-3.5">Services / Chats</th>
                      <th scope="col" className="px-5 py-3.5">Plan</th>
                      <th scope="col" className="px-5 py-3.5">Marketplace</th>
                      <th scope="col" className="px-5 py-3.5">Live Chat</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {organizations.map((org) => (
                      <tr key={org._id}>
                        <td data-label="Provider" className="px-5 py-4">
                          <div className="font-bold text-slate-900 dark:text-white">{org.name}</div>
                          <div className="text-[11px] text-slate-400">
                            Owner: {org.ownerId?.email || "—"}
                          </div>
                        </td>
                        <td data-label="Category" className="px-5 py-4">{org.category || org.industry}</td>
                        <td data-label="Services / Chats" className="px-5 py-4">
                          {org.serviceCount} services • {org.conversationCount} chats
                        </td>
                        <td data-label="Plan" className="px-5 py-4">
                          <select
                            aria-label={`Plan for ${org.name}`}
                            value={org.subscription?.plan || "starter"}
                            disabled={busyId === org._id}
                            onChange={(e) => handleOrgUpdate(org._id, { plan: e.target.value })}
                            className="bg-slate-50 dark:bg-[#0D1117] border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1 text-xs"
                          >
                            <option value="starter">Starter</option>
                            <option value="growth">Growth</option>
                            <option value="agency">Agency</option>
                          </select>
                        </td>
                        <td data-label="Marketplace" className="px-5 py-4">
                          <Button
                            size="sm"
                            variant={org.isListedInMarketplace !== false ? "secondary" : "danger"}
                            loading={busyId === org._id}
                            onClick={() =>
                              handleOrgUpdate(org._id, {
                                isListedInMarketplace: org.isListedInMarketplace === false,
                              })
                            }
                          >
                            {org.isListedInMarketplace !== false ? "Listed" : "Hidden"}
                          </Button>
                        </td>
                        <td data-label="Live Chat" className="px-5 py-4">
                          <Button
                            size="sm"
                            variant={org.chatEnabled !== false ? "secondary" : "ghost"}
                            loading={busyId === org._id}
                            onClick={() =>
                              handleOrgUpdate(org._id, {
                                chatEnabled: org.chatEnabled === false,
                              })
                            }
                          >
                            {org.chatEnabled !== false ? "Enabled" : "Paused"}
                          </Button>
                        </td>
                      </tr>
                    ))}
                    {organizations.length === 0 && (
                      <tr><td colSpan={6} className="p-8 text-center text-slate-500">{search ? "No matches. Try another search." : "No providers yet."}</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {activeTab === "users" && (
              <div className="bg-white dark:bg-[#161B22] rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-x-auto">
                <table className="workspace-table w-full text-left text-xs">
                  <thead className="border-b border-slate-100 dark:border-slate-800 text-slate-500">
                    <tr>
                      <th scope="col" className="px-5 py-3.5">User</th>
                      <th scope="col" className="px-5 py-3.5">Role</th>
                      <th scope="col" className="px-5 py-3.5">Organization</th>
                      <th scope="col" className="px-5 py-3.5">Status</th>
                      <th scope="col" className="px-5 py-3.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {users.map((u) => {
                      const isLocked = u.lockUntil && new Date(u.lockUntil) > new Date();
                      return (
                        <tr key={u._id}>
                          <td data-label="User" className="px-5 py-4">
                            <div className="font-bold text-slate-900 dark:text-white">{u.name}</div>
                            <div className="text-[11px] text-slate-400">{u.email}</div>
                          </td>
                          <td data-label="Role" className="px-5 py-4">
                            <Badge variant={u.role === "superadmin" ? "teal" : "info"}>
                              {u.role}
                            </Badge>
                          </td>
                          <td data-label="Organization" className="px-5 py-4 text-slate-500">
                            {u.organizationId?.name || "—"}
                          </td>
                          <td data-label="Status" className="px-5 py-4">
                            <Badge variant={isLocked ? "error" : "success"}>
                              {isLocked ? "Suspended" : "Active"}
                            </Badge>
                          </td>
                          <td data-label="Action" className="px-5 py-4 text-right">
                            {u.role !== "superadmin" && (
                              <Button
                                size="sm"
                                variant={isLocked ? "secondary" : "danger"}
                                loading={busyId === u._id}
                                onClick={() => handleUserLockToggle(u)}
                              >
                                {isLocked ? "Unlock" : "Suspend"}
                              </Button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                    {users.length === 0 && (
                      <tr><td colSpan={5} className="p-8 text-center text-slate-500">{search ? "No matches. Try another search." : "No accounts yet."}</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {activeTab === "services" && (
              <div className="bg-white dark:bg-[#161B22] rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-x-auto">
                <table className="workspace-table w-full text-left text-xs">
                  <thead className="border-b border-slate-100 dark:border-slate-800 text-slate-500">
                    <tr>
                      <th scope="col" className="px-5 py-3.5">Service</th>
                      <th scope="col" className="px-5 py-3.5">Provider</th>
                      <th scope="col" className="px-5 py-3.5">City / Mode</th>
                      <th scope="col" className="px-5 py-3.5">Status</th>
                      <th scope="col" className="px-5 py-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {services.map((s) => (
                      <tr key={s._id}>
                        <td data-label="Service" className="px-5 py-4">
                          <div className="font-bold text-slate-900 dark:text-white">{s.title}</div>
                          <div className="text-[11px] text-slate-400">{s.category}</div>
                        </td>
                        <td data-label="Provider" className="px-5 py-4">{s.organizationId?.name || "—"}</td>
                        <td data-label="City / Mode" className="px-5 py-4">
                          {s.city || "Flexible"} • {s.serviceMode}
                        </td>
                        <td data-label="Status" className="px-5 py-4">
                          <Badge variant={s.active ? "success" : "neutral"}>
                            {s.active ? "Active" : "Paused"}
                          </Badge>
                        </td>
                        <td data-label="Actions" className="px-5 py-4 text-right space-x-2">
                          <Button
                            size="sm"
                            variant="secondary"
                            loading={busyId === s._id}
                            onClick={() => handleServiceToggle(s)}
                          >
                            {s.active ? "Pause" : "Activate"}
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            loading={busyId === s._id}
                            onClick={() => handleServiceDelete(s._id)}
                          >
                            Delete
                          </Button>
                        </td>
                      </tr>
                    ))}
                    {services.length === 0 && (
                      <tr><td colSpan={5} className="p-8 text-center text-slate-500">{search ? "No matches. Try another search." : "No services yet."}</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {activeTab === "conversations" && (
              <div className="bg-white dark:bg-[#161B22] rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-x-auto">
                <table className="workspace-table w-full text-left text-xs">
                  <thead className="border-b border-slate-100 dark:border-slate-800 text-slate-500">
                    <tr>
                      <th scope="col" className="px-5 py-3.5">Customer</th>
                      <th scope="col" className="px-5 py-3.5">Provider / Service</th>
                      <th scope="col" className="px-5 py-3.5">Mode</th>
                      <th scope="col" className="px-5 py-3.5">Last Activity</th>
                      <th scope="col" className="px-5 py-3.5 text-right">Control</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {conversations.map((c) => (
                      <tr key={c._id}>
                        <td data-label="Customer" className="px-5 py-4">
                          <div className="font-bold text-slate-900 dark:text-white">
                            {c.customerId?.name || "—"}
                          </div>
                          <div className="text-[11px] text-slate-400">{c.customerId?.email}</div>
                        </td>
                        <td data-label="Provider / Service" className="px-5 py-4">
                          <div className="font-semibold">{c.organizationId?.name || "Unmatched"}</div>
                          <div className="text-[11px] text-slate-400">
                            {c.matchedServiceId?.title || c.lastMessagePreview || "—"}
                          </div>
                        </td>
                        <td data-label="Mode" className="px-5 py-4">
                          <Badge
                            variant={
                              c.mode === "provider_live"
                                ? "success"
                                : c.mode === "closed"
                                  ? "neutral"
                                  : "teal"
                            }
                          >
                            {c.mode}
                          </Badge>
                        </td>
                        <td data-label="Last Activity" className="px-5 py-4 text-slate-400">
                          {new Date(c.lastMessageAt).toLocaleString()}
                        </td>
                        <td data-label="Control" className="px-5 py-4 text-right">
                          <Button
                            size="sm"
                            variant="secondary"
                            loading={busyId === c._id}
                            onClick={() => handleConversationStatus(c)}
                          >
                            {c.status === "resolved" ? "Reopen" : "Close"}
                          </Button>
                        </td>
                      </tr>
                    ))}
                    {conversations.length === 0 && (
                      <tr><td colSpan={5} className="p-8 text-center text-slate-500">{search ? "No matches. Try another search." : "No conversations yet."}</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {activeTab === "logs" && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <section className="bg-white dark:bg-[#161B22] rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 space-y-3">
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                    Recent usage
                  </h2>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs max-h-96 overflow-y-auto">
                    {!logs.usageLogs?.length && <p className="py-4 text-slate-500">No usage recorded yet.</p>}
                    {logs.usageLogs?.map((u) => (
                      <div key={u._id} className="py-2.5 flex items-center justify-between gap-3">
                        <div>
                          <div className="font-semibold text-slate-800 dark:text-slate-100">
                            {u.eventType}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {u.organizationId?.name || u.userId?.email || "System"}
                          </div>
                        </div>
                        <span className="text-[11px] text-slate-400">
                          {new Date(u.createdAt).toLocaleTimeString()}
                        </span>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="bg-white dark:bg-[#161B22] rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 space-y-3">
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                    Admin activity
                  </h2>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs max-h-96 overflow-y-auto">
                    {!logs.auditLogs?.length && <p className="py-4 text-slate-500">No admin activity yet.</p>}
                    {logs.auditLogs?.map((a) => (
                      <div key={a._id} className="py-2.5 flex items-center justify-between gap-3">
                        <div>
                          <div className="font-semibold text-slate-800 dark:text-slate-100">
                            {a.action} ({a.resource})
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {a.userId?.email || "Anonymous"} • {a.status}
                          </div>
                        </div>
                        <span className="text-[11px] text-slate-400">
                          {new Date(a.createdAt).toLocaleTimeString()}
                        </span>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            )}
          </>
        )}
        </main>
      </div>
    </div>
  );
}
