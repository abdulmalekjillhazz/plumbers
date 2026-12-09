"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { useRouter, usePathname } from "next/navigation";
import api from "../lib/api";
import { getSocketClient } from "../lib/socket";
import { useAuthStore } from "../store/authStore";
import { BellIcon, VideoIcon } from "./ui/Icons";

const formatRelativeTime = (dateValue) => {
  if (!dateValue) return "";
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(dateValue).getTime()) / 1000));
  if (diffSec < 60) return "just now";
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
};

export default function NotificationBell({ darkBar = false }) {
  const router = useRouter();
  const pathname = usePathname();
  const { user } = useAuthStore();

  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [incomingCallBanner, setIncomingCallBanner] = useState(null);
  const containerRef = useRef(null);

  const fetchNotifications = useCallback(async () => {
    if (!user) return;
    try {
      const res = await api.get("/notifications");
      const data = res.data?.data;
      if (data) {
        setNotifications(data.notifications || []);
        setUnreadCount(data.unreadCount || 0);
      }
    } catch {
      // Silent failure keeps header resilient if user is offline
    }
  }, [user]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    api
      .get("/notifications")
      .then((res) => {
        if (!active) return;
        const data = res.data?.data;
        if (data) {
          setNotifications(data.notifications || []);
          setUnreadCount(data.unreadCount || 0);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user]);

  useEffect(() => {
    if (!user) return;
    const socket = getSocketClient();
    if (!socket) return;

    const onNewNotification = ({ notification }) => {
      if (!notification) return;
      setNotifications((prev) =>
        prev.some((n) => n._id === notification._id)
          ? prev
          : [notification, ...prev].slice(0, 30)
      );
      setUnreadCount((prev) => prev + 1);
    };

    const onIncomingCall = (payload) => {
      if (!payload) return;
      const isCallPage = pathname === "/dashboard/inbox" || pathname === "/chat";
      if (!isCallPage) {
        setIncomingCallBanner(payload);
      }
    };

    const onCallCleared = () => setIncomingCallBanner(null);

    socket.on("notification:new", onNewNotification);
    socket.on("call:incoming", onIncomingCall);
    socket.on("call:ended", onCallCleared);
    socket.on("call:rejected", onCallCleared);

    return () => {
      socket.off("notification:new", onNewNotification);
      socket.off("call:incoming", onIncomingCall);
      socket.off("call:ended", onCallCleared);
      socket.off("call:rejected", onCallCleared);
    };
  }, [user, pathname]);

  // Polling fallback when Socket.io is unavailable (e.g. serverless deployment)
  useEffect(() => {
    if (!user) return;
    const isCallPage = pathname === "/dashboard/inbox" || pathname === "/chat";

    const timer = setInterval(async () => {
      if (typeof document !== "undefined" && document.visibilityState !== "visible") return;
      const socket = getSocketClient();
      if (socket?.connected) return;
      fetchNotifications();

      if (!isCallPage) {
        try {
          const callRes = await api.get("/chat/calls/poll");
          setIncomingCallBanner(callRes.data?.data?.incomingCall || null);
        } catch {
          // Ignore transient poll errors
        }
      }
    }, 6000);
    return () => clearInterval(timer);
  }, [user, pathname, fetchNotifications]);

  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  const handleOpenNotification = async (item) => {
    if (!item.read) {
      setNotifications((prev) =>
        prev.map((n) => (n._id === item._id ? { ...n, read: true } : n))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
      api.patch(`/notifications/${item._id}/read`).catch(() => {});
    }
    setOpen(false);
    if (item.link) {
      router.push(item.link);
    }
  };

  const handleMarkAllRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    setUnreadCount(0);
    try {
      await api.patch("/notifications/read-all");
    } catch {
      fetchNotifications();
    }
  };

  if (!user) return null;

  return (
    <div ref={containerRef} className="relative flex items-center">
      {incomingCallBanner && (
        <button
          type="button"
          onClick={() => {
            setIncomingCallBanner(null);
            router.push(user.role === "customer" ? "/chat" : "/dashboard/inbox");
          }}
          className="mr-2 inline-flex items-center gap-1.5 rounded-full bg-emerald-500 px-3 py-1.5 text-[11px] font-bold text-white shadow-lg animate-pulse cursor-pointer"
        >
          <VideoIcon className="w-3.5 h-3.5" />
          <span>Incoming call from {incomingCallBanner.fromName || "User"}</span>
        </button>
      )}

      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Notifications"
        aria-expanded={open}
        className={`relative p-2 rounded-xl transition-colors cursor-pointer ${
          darkBar
            ? "text-[#e1ebe3] hover:bg-[#2b5548]"
            : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
        }`}
      >
        <BellIcon className="w-4 h-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[17px] h-[17px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center leading-none">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 w-80 sm:w-96 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#161B22] shadow-2xl z-50 overflow-hidden text-slate-800 dark:text-slate-100">
          <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Notifications {unreadCount > 0 ? `(${unreadCount})` : ""}
            </span>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="text-[11px] font-semibold text-[#0FB5A6] hover:underline cursor-pointer"
              >
                Mark all read
              </button>
            )}
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
            {notifications.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400">
                No notifications yet.
              </div>
            ) : (
              notifications.map((item) => (
                <button
                  key={item._id}
                  type="button"
                  onClick={() => handleOpenNotification(item)}
                  className={`w-full text-left px-4 py-3 transition-colors cursor-pointer flex items-start gap-2.5 ${
                    item.read
                      ? "hover:bg-slate-50 dark:hover:bg-slate-800/40"
                      : "bg-[#0FB5A6]/8 hover:bg-[#0FB5A6]/12"
                  }`}
                >
                  <span
                    className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${
                      item.read ? "bg-transparent" : "bg-[#0FB5A6]"
                    }`}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {item.title}
                      </span>
                      <span className="text-[10px] text-slate-400 shrink-0">
                        {formatRelativeTime(item.createdAt)}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 mt-0.5">
                      {item.body}
                    </p>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
