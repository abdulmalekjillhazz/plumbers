"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuthStore } from "../../store/authStore";
import api, { getApiErrorMessage } from "../../lib/api";
import { getSocketClient } from "../../lib/socket";
import Button from "../../components/ui/Button";
import Badge from "../../components/ui/Badge";
import Toast from "../../components/ui/Toast";
import EmptyState from "../../components/ui/EmptyState";
import BrandLogo from "../../components/BrandLogo";
import NotificationBell from "../../components/NotificationBell";
import VideoCallPanel from "../../components/VideoCallPanel";
import { MessageIcon } from "../../components/ui/Icons";

export default function CustomerChatPage() {
  const router = useRouter();
  const { user, loading, fetchMe, logout } = useAuthStore();

  const [conversations, setConversations] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [activeConversation, setActiveConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState("");
  const [sending, setSending] = useState(false);
  const [connectingKey, setConnectingKey] = useState("");
  const [typingUser, setTypingUser] = useState("");
  const [loadingList, setLoadingList] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [toast, setToast] = useState({ message: "", type: "info" });

  const bottomRef = useRef(null);
  const typingTimerRef = useRef(null);

  const loadConversations = useCallback(async () => {
    try {
      setLoadingList(true);
      const res = await api.get("/chat/conversations");
      const list = res.data?.data?.conversations || [];
      setConversations(list);
      if (list.length > 0) {
        setSelectedId((prev) => prev || list[0]._id);
      }
    } catch (err) {
      setToast({ message: getApiErrorMessage(err), type: "error" });
    } finally {
      setLoadingList(false);
    }
  }, []);

  const loadMessages = useCallback(async (convId) => {
    if (!convId) return;
    try {
      setLoadingMessages(true);
      const res = await api.get(`/chat/conversations/${convId}/messages`);
      setActiveConversation(res.data?.data?.conversation || null);
      setMessages(res.data?.data?.messages || []);
    } catch (err) {
      setToast({ message: getApiErrorMessage(err), type: "error" });
    } finally {
      setLoadingMessages(false);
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
    if (!loading && user && user.role !== "customer") {
      router.replace("/dashboard/inbox");
      return;
    }
    if (user?.role === "customer") {
      loadConversations();
    }
  }, [user, loading, router, loadConversations]);

  useEffect(() => {
    if (selectedId) {
      loadMessages(selectedId);
    }
  }, [selectedId, loadMessages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, typingUser]);

  // Real-time Socket.io setup
  useEffect(() => {
    if (!user || user.role !== "customer") return;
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
      const updatedId = payload?.conversation?._id || payload?.conversationId;
      if (!updatedId) return;

      setConversations((prev) =>
        prev.map((c) => {
          if (c._id !== updatedId) return c;
          if (payload.conversation) return payload.conversation;
          return {
            ...c,
            lastMessagePreview: payload.lastMessagePreview ?? c.lastMessagePreview,
            lastMessageAt: payload.lastMessageAt ?? c.lastMessageAt,
            status: payload.status ?? c.status,
            mode: payload.mode ?? c.mode,
            unreadByCustomer:
              updatedId === selectedId ? 0 : (payload.unreadByCustomer ?? c.unreadByCustomer),
          };
        })
      );

      if (updatedId === selectedId) {
        setActiveConversation((prev) =>
          payload.conversation
            ? payload.conversation
            : prev
              ? { ...prev, ...payload }
              : prev
        );
      }
    };

    const onTyping = ({ conversationId, name, isTyping }) => {
      if (conversationId === selectedId) {
        setTypingUser(isTyping ? `${name || "Provider"} is typing...` : "");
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
    if (!user || user.role !== "customer") return;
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
            const incoming = msgRes.data.data.messages;
            setMessages((prev) => {
              if (
                prev.length === incoming.length &&
                prev[prev.length - 1]?._id === incoming[incoming.length - 1]?._id
              ) {
                return prev;
              }
              return incoming;
            });
          }
        }
      } catch {
        // Ignore transient background poll errors
      }
    }, 3000);

    return () => clearInterval(interval);
  }, [user, selectedId]);

  const handleStartNewAiChat = async () => {
    try {
      const res = await api.post("/chat/conversations", {
        title: "New Service Search",
      });
      const created = res.data?.data?.conversation;
      if (created) {
        setConversations((prev) => [created, ...prev]);
        setSelectedId(created._id);
      }
    } catch (err) {
      setToast({ message: getApiErrorMessage(err), type: "error" });
    }
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!inputText.trim() || !activeConversation) return;

    const text = inputText.trim();
    setInputText("");

    try {
      setSending(true);
      if (activeConversation.mode === "ai_discovery") {
        const res = await api.post(`/chat/conversations/${activeConversation._id}/ai-message`, {
          content: text,
        });
        const { userMessage, aiMessage, conversation } = res.data.data;
        setMessages((prev) => [...prev, userMessage, aiMessage]);
        setActiveConversation((prev) => ({ ...prev, ...conversation }));
        setConversations((prev) =>
          prev.map((c) => (c._id === conversation._id ? { ...c, ...conversation } : c))
        );
      } else if (activeConversation.mode === "provider_live") {
        const socket = getSocketClient();
        socket?.emit("typing", { conversationId: activeConversation._id, isTyping: false });
        const res = await api.post(`/chat/conversations/${activeConversation._id}/messages`, {
          content: text,
        });
        const msg = res.data?.data?.message;
        if (msg) {
          setMessages((prev) => (prev.some((m) => m._id === msg._id) ? prev : [...prev, msg]));
        }
      }
    } catch (err) {
      setInputText(text);
      setToast({ message: getApiErrorMessage(err), type: "error" });
    } finally {
      setSending(false);
    }
  };

  const handleConnectProvider = async (organizationId, serviceId) => {
    if (!activeConversation) return;
    const key = `${organizationId}-${serviceId || "org"}`;
    try {
      setConnectingKey(key);
      const res = await api.post(`/chat/conversations/${activeConversation._id}/connect`, {
        organizationId,
        serviceId,
      });
      const { conversation, systemMessage } = res.data.data;
      setActiveConversation(conversation);
      setConversations((prev) =>
        prev.map((c) => (c._id === conversation._id ? conversation : c))
      );
      if (systemMessage) {
        setMessages((prev) =>
          prev.some((m) => m._id === systemMessage._id) ? prev : [...prev, systemMessage]
        );
      }
      setToast({ message: res.data.message || "Connected to service provider!", type: "success" });
    } catch (err) {
      setToast({ message: getApiErrorMessage(err), type: "error" });
    } finally {
      setConnectingKey("");
    }
  };

  const handleInputTyping = (val) => {
    setInputText(val);
    if (activeConversation?.mode !== "provider_live") return;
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

      <header className="border-b border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-[#161B22]/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <BrandLogo size={36} />
            <div>
              <span className="font-extrabold text-sm sm:text-base text-slate-900 dark:text-white block leading-tight">
                ReviewGrin
              </span>
              <span className="text-[11px] text-slate-400">
                Service discovery &amp; live provider chat
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-3">
            <NotificationBell />
            <span className="hidden sm:inline text-xs text-slate-500 dark:text-slate-400">
              {user?.name}
            </span>
            <Button size="sm" onClick={handleStartNewAiChat}>
              + New Search
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={async () => {
                await logout();
                router.replace("/login");
              }}
            >
              Sign Out
            </Button>
          </div>
        </div>
      </header>

      <div className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 grid grid-cols-1 md:grid-cols-12 gap-6">
        {/* Left Conversation List */}
        <aside className="md:col-span-4 bg-white dark:bg-[#161B22] rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col overflow-hidden max-h-[78vh]">
          <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Your Conversations
            </h2>
            <span className="text-[11px] text-slate-400">{conversations.length}</span>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
            {loadingList ? (
              <div className="p-6 text-center text-xs text-slate-400">Loading chats...</div>
            ) : conversations.length === 0 ? (
              <div className="p-6 text-center space-y-3">
                <p className="text-xs text-slate-500">
                  No chats yet. Start a search to match with a service provider.
                </p>
                <Button size="sm" onClick={handleStartNewAiChat}>
                  Start Service Chat
                </Button>
              </div>
            ) : (
              conversations.map((conv) => (
                <button
                  key={conv._id}
                  type="button"
                  onClick={() => setSelectedId(conv._id)}
                  className={`w-full text-left p-4 transition-colors cursor-pointer ${
                    selectedId === conv._id
                      ? "bg-[#0FB5A6]/10 dark:bg-[#0FB5A6]/15"
                      : "hover:bg-slate-50 dark:hover:bg-slate-800/40"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-xs text-slate-900 dark:text-white truncate">
                      {conv.title}
                    </span>
                    <Badge
                      variant={
                        conv.mode === "provider_live"
                          ? "success"
                          : conv.mode === "closed"
                            ? "neutral"
                            : "teal"
                      }
                    >
                      {conv.mode === "provider_live"
                        ? "Live"
                        : conv.mode === "closed"
                          ? "Closed"
                          : "Matcher"}
                    </Badge>
                  </div>
                  <p className="text-[11px] text-slate-400 truncate mt-1">
                    {conv.lastMessagePreview || "Click to open conversation"}
                  </p>
                </button>
              ))
            )}
          </div>
        </aside>

        {/* Main Chat Panel */}
        <section className="md:col-span-8 bg-white dark:bg-[#161B22] rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col overflow-hidden h-[78vh]">
          {!activeConversation ? (
            <div className="flex-1 flex items-center justify-center p-8">
              <EmptyState
                icon={<MessageIcon className="w-5 h-5" />}
                title="Find the right service provider"
                description="Describe what you need, compare matched providers, and open a live chat directly with their team."
                actionLabel="Start New Search"
                onAction={handleStartNewAiChat}
              />
            </div>
          ) : (
            <>
              <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-4">
                <div>
                  <h1 className="text-sm font-bold text-slate-900 dark:text-white">
                    {activeConversation.organizationId?.name || activeConversation.title}
                  </h1>
                  <p className="text-[11px] text-slate-400">
                    {activeConversation.mode === "ai_discovery"
                      ? "Tell us what you need and we'll match you with available providers"
                      : activeConversation.mode === "provider_live"
                        ? `Live Chat with ${activeConversation.organizationId?.name || "Service Provider"}`
                        : "Conversation Resolved"}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <VideoCallPanel
                    activeConversation={activeConversation}
                    currentUser={user}
                    onToast={(message, type = "info") => setToast({ message, type })}
                  />
                  <Badge
                    variant={
                      activeConversation.mode === "provider_live"
                        ? "success"
                        : activeConversation.mode === "closed"
                          ? "neutral"
                          : "teal"
                    }
                  >
                    {activeConversation.mode === "provider_live"
                      ? "Connected Live"
                      : activeConversation.mode === "closed"
                        ? "Resolved"
                        : "Matching"}
                  </Badge>
                </div>
              </div>

              {/* Messages Feed */}
              <div className="flex-1 overflow-y-auto p-6 space-y-4">
                {loadingMessages ? (
                  <div className="text-center text-xs text-slate-400 py-10">
                    Loading messages...
                  </div>
                ) : (
                  messages.map((msg) => {
                    if (msg.senderType === "system") {
                      return (
                        <div key={msg._id} className="text-center">
                          <span className="inline-block px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-[11px] text-slate-500">
                            {msg.content}
                          </span>
                        </div>
                      );
                    }

                    const isCustomer = msg.senderType === "customer";

                    return (
                      <div
                        key={msg._id}
                        className={`flex flex-col ${isCustomer ? "items-end" : "items-start"}`}
                      >
                        <span className="text-[10px] text-slate-400 mb-1 px-1">
                          {msg.senderName ||
                            (msg.senderType === "ai"
                              ? "Service Assistant"
                              : msg.senderType === "provider"
                                ? activeConversation.organizationId?.name || "Provider"
                                : "You")}
                        </span>
                        <div
                          className={`max-w-[85%] rounded-2xl px-4 py-3 text-xs sm:text-sm leading-relaxed ${
                            isCustomer
                              ? "bg-[#0FB5A6] text-white"
                              : msg.senderType === "ai"
                                ? "bg-slate-100 dark:bg-slate-800/80 text-slate-800 dark:text-slate-100 border border-slate-200/70 dark:border-slate-700"
                                : "bg-sky-50 dark:bg-sky-950/40 text-slate-800 dark:text-slate-100 border border-sky-200 dark:border-sky-800/50"
                          }`}
                        >
                          {msg.content}
                        </div>

                        {/* Matched Provider Suggestion Cards */}
                        {Array.isArray(msg.suggestedProviders) &&
                          msg.suggestedProviders.length > 0 && (
                            <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3 w-full max-w-xl">
                              {msg.suggestedProviders.map((sp, idx) => {
                                const key = `${sp.organizationId}-${sp.serviceId || idx}`;
                                return (
                                  <div
                                    key={key}
                                    className="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1117] shadow-sm space-y-2"
                                  >
                                    <div className="flex items-start justify-between gap-2">
                                      <div>
                                        <div className="text-xs font-bold text-slate-900 dark:text-white">
                                          {sp.serviceTitle}
                                        </div>
                                        <div className="text-[11px] font-semibold text-[#0FB5A6]">
                                          {sp.providerName}
                                        </div>
                                      </div>
                                      <Badge variant="info">{sp.category}</Badge>
                                    </div>
                                    <div className="text-[11px] text-slate-500">
                                      {sp.city} • {sp.serviceMode} • {sp.priceLabel}
                                    </div>
                                    {sp.matchReason && (
                                      <div className="text-[10px] text-slate-400">
                                        {sp.matchReason}
                                      </div>
                                    )}
                                    {activeConversation.mode === "ai_discovery" && (
                                      <Button
                                        size="sm"
                                        loading={connectingKey === `${sp.organizationId}-${sp.serviceId || "org"}`}
                                        onClick={() =>
                                          handleConnectProvider(sp.organizationId, sp.serviceId)
                                        }
                                        className="w-full mt-1"
                                      >
                                        Connect & Live Chat →
                                      </Button>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          )}
                      </div>
                    );
                  })
                )}
                {typingUser && (
                  <div className="text-[11px] text-slate-400 italic px-1">{typingUser}</div>
                )}
                <div ref={bottomRef} />
              </div>

              {/* Input Box */}
              {activeConversation.mode === "closed" ? (
                <div className="p-4 border-t border-slate-100 dark:border-slate-800 text-center text-xs text-slate-400">
                  This conversation has been marked resolved. Start a new AI search anytime.
                </div>
              ) : (
                <form
                  onSubmit={handleSendMessage}
                  className="p-4 border-t border-slate-100 dark:border-slate-800 flex items-center gap-3"
                >
                  <input
                    type="text"
                    value={inputText}
                    onChange={(e) => handleInputTyping(e.target.value)}
                    placeholder={
                      activeConversation.mode === "ai_discovery"
                        ? "Describe the service you need (e.g., dental cleaning in Dhaka, logo design)..."
                        : "Write a live message to the service provider..."
                    }
                    className="flex-1 bg-slate-50 dark:bg-[#0D1117] border border-slate-200 dark:border-slate-700 rounded-2xl px-4 py-2.5 text-xs sm:text-sm focus:outline-none focus:border-[#0FB5A6]"
                  />
                  <Button type="submit" loading={sending} disabled={!inputText.trim()}>
                    {activeConversation.mode === "ai_discovery" ? "Find Match" : "Send"}
                  </Button>
                </form>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
