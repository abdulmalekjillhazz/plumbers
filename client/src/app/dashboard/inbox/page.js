"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuthStore } from "../../../store/authStore";
import api, { getApiErrorMessage } from "../../../lib/api";
import { getSocketClient } from "../../../lib/socket";
import Button from "../../../components/ui/Button";
import Badge from "../../../components/ui/Badge";
import Toast from "../../../components/ui/Toast";
import EmptyState from "../../../components/ui/EmptyState";
import BrandLogo from "../../../components/BrandLogo";

export default function ProviderInboxPage() {
  const router = useRouter();
  const { user, organization, loading, fetchMe } = useAuthStore();

  const [conversations, setConversations] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [activeConversation, setActiveConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [replyText, setReplyText] = useState("");
  const [sending, setSending] = useState(false);
  const [draftingAi, setDraftingAi] = useState(false);
  const [typingUser, setTypingUser] = useState("");
  const [loadingList, setLoadingList] = useState(true);
  const [toast, setToast] = useState({ message: "", type: "info" });

  const bottomRef = useRef(null);
  const typingTimerRef = useRef(null);

  const loadInbox = useCallback(async () => {
    try {
      setLoadingList(true);
      const res = await api.get("/chat/conversations");
      const list = res.data?.data?.conversations || [];
      setConversations(list);
      if (list.length > 0 && !selectedId) {
        setSelectedId(list[0]._id);
      }
    } catch (err) {
      setToast({ message: getApiErrorMessage(err), type: "error" });
    } finally {
      setLoadingList(false);
    }
  }, [selectedId]);

  const loadMessages = useCallback(async (convId) => {
    if (!convId) return;
    try {
      const res = await api.get(`/chat/conversations/${convId}/messages`);
      setActiveConversation(res.data?.data?.conversation || null);
      setMessages(res.data?.data?.messages || []);
    } catch (err) {
      setToast({ message: getApiErrorMessage(err), type: "error" });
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
    if (!loading && user?.role === "customer") {
      router.replace("/chat");
      return;
    }
    if (user && user.role !== "customer") {
      loadInbox();
    }
  }, [user, loading, router, loadInbox]);

  useEffect(() => {
    if (selectedId) {
      loadMessages(selectedId);
    }
  }, [selectedId, loadMessages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, typingUser]);

  useEffect(() => {
    if (!user || user.role === "customer") return;
    const socket = getSocketClient();
    if (!socket) return;

    if (selectedId) {
      socket.emit("join_conversation", { conversationId: selectedId });
    }

    const onNewMessage = ({ conversationId, message }) => {
      if (conversationId === selectedId && message) {
        setMessages((prev) =>
          prev.some((m) => m._id === message._id) ? prev : [...prev, message]
        );
        setTypingUser("");
      }
    };

    const onConvUpdated = (payload) => {
      const updated = payload?.conversation;
      const updatedId = updated?._id || payload?.conversationId;
      if (!updatedId) return;

      setConversations((prev) => {
        const exists = prev.some((c) => c._id === updatedId);
        if (!exists && updated) {
          return [updated, ...prev];
        }
        return prev.map((c) => {
          if (c._id !== updatedId) return c;
          if (updated) return updated;
          return {
            ...c,
            lastMessagePreview: payload.lastMessagePreview ?? c.lastMessagePreview,
            lastMessageAt: payload.lastMessageAt ?? c.lastMessageAt,
            status: payload.status ?? c.status,
            mode: payload.mode ?? c.mode,
            unreadByProvider:
              updatedId === selectedId ? 0 : (payload.unreadByProvider ?? c.unreadByProvider),
          };
        });
      });

      if (updatedId === selectedId && updated) {
        setActiveConversation(updated);
      }
    };

    const onTyping = ({ conversationId, name, isTyping }) => {
      if (conversationId === selectedId) {
        setTypingUser(isTyping ? `${name || "Customer"} is typing...` : "");
      }
    };

    socket.on("new_message", onNewMessage);
    socket.on("conversation_updated", onConvUpdated);
    socket.on("user_typing", onTyping);

    return () => {
      if (selectedId) {
        socket.emit("leave_conversation", { conversationId: selectedId });
      }
      socket.off("new_message", onNewMessage);
      socket.off("conversation_updated", onConvUpdated);
      socket.off("user_typing", onTyping);
    };
  }, [user, selectedId]);

  // Silent live polling fallback when running on serverless backends (e.g. Vercel)
  useEffect(() => {
    if (!user || user.role === "customer") return;
    const interval = setInterval(async () => {
      if (typeof document !== "undefined" && document.visibilityState !== "visible") return;
      const socket = getSocketClient();
      if (socket?.connected) return;

      try {
        const listRes = await api.get("/chat/conversations");
        if (listRes.data?.data?.conversations) {
          setConversations(listRes.data.data.conversations);
        }
        if (selectedId) {
          const msgRes = await api.get(`/chat/conversations/${selectedId}/messages`);
          if (msgRes.data?.data?.conversation) {
            setActiveConversation(msgRes.data.data.conversation);
          }
          if (msgRes.data?.data?.messages) {
            setMessages(msgRes.data.data.messages);
          }
        }
      } catch {
        // Ignore transient background poll errors
      }
    }, 3000);

    return () => clearInterval(interval);
  }, [user, selectedId]);

  const handleSendReply = async (e) => {
    e.preventDefault();
    if (!replyText.trim() || !activeConversation) return;
    const text = replyText.trim();
    setReplyText("");

    try {
      setSending(true);
      const socket = getSocketClient();
      socket?.emit("typing", { conversationId: activeConversation._id, isTyping: false });
      const res = await api.post(`/chat/conversations/${activeConversation._id}/messages`, {
        content: text,
      });
      const msg = res.data?.data?.message;
      if (msg) {
        setMessages((prev) => (prev.some((m) => m._id === msg._id) ? prev : [...prev, msg]));
      }
    } catch (err) {
      setReplyText(text);
      setToast({ message: getApiErrorMessage(err), type: "error" });
    } finally {
      setSending(false);
    }
  };

  const handleDraftWithAi = async () => {
    if (!activeConversation) return;
    try {
      setDraftingAi(true);
      const res = await api.post(`/chat/conversations/${activeConversation._id}/provider-ai-draft`);
      if (res.data?.data?.draft) {
        setReplyText(res.data.data.draft);
      }
    } catch (err) {
      setToast({ message: getApiErrorMessage(err), type: "error" });
    } finally {
      setDraftingAi(false);
    }
  };

  const handleToggleStatus = async () => {
    if (!activeConversation) return;
    const nextStatus = activeConversation.status === "resolved" ? "active" : "resolved";
    try {
      const res = await api.patch(`/chat/conversations/${activeConversation._id}/status`, {
        status: nextStatus,
      });
      setActiveConversation((prev) => ({ ...prev, ...res.data.data.conversation }));
      setToast({
        message: nextStatus === "resolved" ? "Conversation marked resolved." : "Conversation reopened.",
        type: "success",
      });
    } catch (err) {
      setToast({ message: getApiErrorMessage(err), type: "error" });
    }
  };

  const handleTyping = (val) => {
    setReplyText(val);
    if (!activeConversation) return;
    const socket = getSocketClient();
    socket?.emit("typing", { conversationId: activeConversation._id, isTyping: true });
    clearTimeout(typingTimerRef.current);
    typingTimerRef.current = setTimeout(() => {
      socket?.emit("typing", { conversationId: activeConversation._id, isTyping: false });
    }, 1500);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F7FAFD] dark:bg-[#0D1117]">
        <div className="h-8 w-8 border-3 border-[#0FB5A6]/20 border-t-[#0FB5A6] rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F7FAFD] dark:bg-[#0D1117] text-slate-800 dark:text-slate-100">
      <Toast
        message={toast.message}
        type={toast.type}
        onClose={() => setToast({ message: "", type: "info" })}
      />

      <header className="sticky top-0 z-40 border-b border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-[#161B22]/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-6">
            <Link href="/dashboard" className="flex items-center gap-2.5">
              <BrandLogo size={36} />
              <span className="font-extrabold text-base text-slate-900 dark:text-white">
                {organization?.name || "Provider"}
              </span>
            </Link>

            <nav className="hidden md:flex items-center gap-1 text-xs font-semibold">
              <Link href="/dashboard" className="px-3 py-1.5 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800">
                Overview
              </Link>
              <Link href="/dashboard/inbox" className="px-3 py-1.5 rounded-xl bg-[#0FB5A6]/10 text-[#0FB5A6] dark:bg-[#0FB5A6]/20">
                Live Inbox
              </Link>
              <Link href="/dashboard/services" className="px-3 py-1.5 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800">
                Services
              </Link>
              <Link href="/dashboard/reviews" className="px-3 py-1.5 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800">
                Reviews
              </Link>
              <Link href="/dashboard/settings" className="px-3 py-1.5 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800">
                Settings
              </Link>
            </nav>
          </div>

          <Link href="/dashboard/services">
            <Button size="sm" variant="secondary">
              Manage Services
            </Button>
          </Link>
        </div>
      </header>

      <div className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 grid grid-cols-1 md:grid-cols-12 gap-6">
        <aside className="md:col-span-4 bg-white dark:bg-[#161B22] rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col overflow-hidden max-h-[78vh]">
          <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Customer Inquiries
            </h2>
            <span className="text-[11px] text-slate-400">{conversations.length}</span>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
            {loadingList ? (
              <div className="p-6 text-center text-xs text-slate-400">Loading inbox...</div>
            ) : conversations.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400">
                No customer chats yet. Make sure your services are listed in Services!
              </div>
            ) : (
              conversations.map((c) => (
                <button
                  key={c._id}
                  type="button"
                  onClick={() => setSelectedId(c._id)}
                  className={`w-full text-left p-4 transition-colors cursor-pointer ${
                    selectedId === c._id
                      ? "bg-[#0FB5A6]/10 dark:bg-[#0FB5A6]/15"
                      : "hover:bg-slate-50 dark:hover:bg-slate-800/40"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-xs text-slate-900 dark:text-white truncate">
                      {c.customerId?.name || "Customer"}
                    </span>
                    {c.unreadByProvider > 0 && (
                      <Badge variant="teal">{c.unreadByProvider} new</Badge>
                    )}
                  </div>
                  <div className="text-[11px] text-[#0FB5A6] truncate mt-0.5">
                    {c.matchedServiceId?.title || "General Service Inquiry"}
                  </div>
                  <p className="text-[11px] text-slate-400 truncate mt-1">
                    {c.lastMessagePreview}
                  </p>
                </button>
              ))
            )}
          </div>
        </aside>

        <section className="md:col-span-8 bg-white dark:bg-[#161B22] rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col overflow-hidden h-[78vh]">
          {!activeConversation ? (
            <div className="flex-1 flex items-center justify-center p-8">
              <EmptyState
                icon="📥"
                title="Provider Live Chat Inbox"
                description="When customers find your services through AI Concierge and click Connect, their live messages will appear here in real time."
              />
            </div>
          ) : (
            <>
              <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-4">
                <div>
                  <h1 className="text-sm font-bold text-slate-900 dark:text-white">
                    {activeConversation.customerId?.name || "Customer"}{" "}
                    <span className="text-xs font-normal text-slate-400">
                      ({activeConversation.customerId?.email})
                    </span>
                  </h1>
                  <p className="text-[11px] text-slate-400">
                    Service: {activeConversation.matchedServiceId?.title || "General Inquiry"}
                  </p>
                </div>

                <Button size="sm" variant="secondary" onClick={handleToggleStatus}>
                  {activeConversation.status === "resolved" ? "Reopen Chat" : "Mark Resolved"}
                </Button>
              </div>

              {activeConversation.aiContextSummary && (
                <div className="mx-6 mt-4 p-3.5 rounded-2xl bg-[#0FB5A6]/10 border border-[#0FB5A6]/25 text-xs text-slate-700 dark:text-slate-200">
                  <span className="font-bold text-[#0FB5A6]">AI Handoff Summary: </span>
                  {activeConversation.aiContextSummary}
                </div>
              )}

              <div className="flex-1 overflow-y-auto p-6 space-y-3">
                {messages.map((msg) => {
                  if (msg.senderType === "system") {
                    return (
                      <div key={msg._id} className="text-center">
                        <span className="inline-block px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-[11px] text-slate-500">
                          {msg.content}
                        </span>
                      </div>
                    );
                  }

                  const isProvider = msg.senderType === "provider";
                  return (
                    <div
                      key={msg._id}
                      className={`flex flex-col ${isProvider ? "items-end" : "items-start"}`}
                    >
                      <span className="text-[10px] text-slate-400 mb-1 px-1">
                        {msg.senderName || msg.senderType}
                      </span>
                      <div
                        className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-xs sm:text-sm ${
                          isProvider
                            ? "bg-[#0FB5A6] text-white"
                            : "bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100"
                        }`}
                      >
                        {msg.content}
                      </div>
                    </div>
                  );
                })}
                {typingUser && (
                  <div className="text-[11px] text-slate-400 italic">{typingUser}</div>
                )}
                <div ref={bottomRef} />
              </div>

              <form
                onSubmit={handleSendReply}
                className="p-4 border-t border-slate-100 dark:border-slate-800 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <Button
                    size="sm"
                    variant="ghost"
                    loading={draftingAi}
                    onClick={handleDraftWithAi}
                  >
                    ✨ Draft Reply with AI
                  </Button>
                </div>
                <div className="flex items-center gap-3">
                  <input
                    type="text"
                    value={replyText}
                    onChange={(e) => handleTyping(e.target.value)}
                    placeholder="Write a live reply to the customer..."
                    className="flex-1 bg-slate-50 dark:bg-[#0D1117] border border-slate-200 dark:border-slate-700 rounded-2xl px-4 py-2.5 text-xs sm:text-sm focus:outline-none focus:border-[#0FB5A6]"
                  />
                  <Button type="submit" loading={sending} disabled={!replyText.trim()}>
                    Send
                  </Button>
                </div>
              </form>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
