"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import api from "../lib/api";
import { getSocketClient, isSocketSupported } from "../lib/socket";
import Button from "./ui/Button";
import {
  VideoIcon,
  VideoOffIcon,
  MicIcon,
  MicOffIcon,
  PhoneOffIcon,
  ShieldIcon,
} from "./ui/Icons";

const DEFAULT_ICE_SERVERS = [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun1.l.google.com:19302" },
];

const extractSdpFingerprint = (sdp = "") => {
  const match = sdp.match(/a=fingerprint:[^\s]+\s+([A-Fa-f0-9:]+)/);
  return match ? match[1].trim() : "";
};

const computeSafetyCode = async (localSdp, remoteSdp) => {
  const fpA = extractSdpFingerprint(localSdp);
  const fpB = extractSdpFingerprint(remoteSdp);
  if (!fpA || !fpB || typeof window === "undefined" || !window.crypto?.subtle) {
    return null;
  }

  const pair = [fpA, fpB].sort().join("|");
  const digest = await window.crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(pair)
  );
  const hex = Array.from(new Uint8Array(digest))
    .slice(0, 6)
    .map((b) => b.toString(16).padStart(2, "0").toUpperCase())
    .join("");
  return `${hex.slice(0, 4)}-${hex.slice(4, 8)}-${hex.slice(8, 12)}`;
};

const formatDuration = (seconds) => {
  const mins = String(Math.floor(seconds / 60)).padStart(2, "0");
  const secs = String(seconds % 60).padStart(2, "0");
  return `${mins}:${secs}`;
};

export default function VideoCallPanel({
  activeConversation,
  currentUser,
  onToast,
}) {
  const [callState, setCallState] = useState("idle"); // idle | outgoing | incoming | connecting | connected
  const [callMeta, setCallMeta] = useState(null); // { callId, conversationId, peerName, callType }
  const [micMuted, setMicMuted] = useState(false);
  const [camOff, setCamOff] = useState(false);
  const [safetyCode, setSafetyCode] = useState(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const pcRef = useRef(null);
  const localStreamRef = useRef(null);
  const remoteStreamRef = useRef(null);
  const pendingCandidatesRef = useRef([]);
  const ringTimerRef = useRef(null);
  const callMetaRef = useRef(null);
  const callStateRef = useRef("idle");

  useEffect(() => {
    callMetaRef.current = callMeta;
  }, [callMeta]);

  useEffect(() => {
    callStateRef.current = callState;
  }, [callState]);

  const cleanupCall = useCallback(() => {
    if (ringTimerRef.current) {
      clearTimeout(ringTimerRef.current);
      ringTimerRef.current = null;
    }

    if (pcRef.current) {
      pcRef.current.onicecandidate = null;
      pcRef.current.ontrack = null;
      pcRef.current.onconnectionstatechange = null;
      pcRef.current.close();
      pcRef.current = null;
    }

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => track.stop());
      localStreamRef.current = null;
    }

    remoteStreamRef.current = null;
    pendingCandidatesRef.current = [];
    if (localVideoRef.current) localVideoRef.current.srcObject = null;
    if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;

    setCallState("idle");
    setCallMeta(null);
    setMicMuted(false);
    setCamOff(false);
    setSafetyCode(null);
    setElapsedSeconds(0);
  }, []);

  useEffect(() => {
    if (callState !== "connected") return;
    const timer = setInterval(() => setElapsedSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [callState]);

  useEffect(() => {
    return () => cleanupCall();
  }, [cleanupCall]);

  const fetchIceServers = async () => {
    try {
      const res = await api.get("/chat/ice-servers");
      return res.data?.data?.iceServers || DEFAULT_ICE_SERVERS;
    } catch {
      return DEFAULT_ICE_SERVERS;
    }
  };

  const acquireLocalMedia = async () => {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      throw new Error("Camera/microphone access requires a secure HTTPS browser context.");
    }
    const stream = await navigator.mediaDevices.getUserMedia({
      video: true,
      audio: true,
    });
    localStreamRef.current = stream;
    if (localVideoRef.current) {
      localVideoRef.current.srcObject = stream;
    }
    return stream;
  };

  const createPeerConnection = useCallback(async (conversationId, callId) => {
    const iceServers = await fetchIceServers();
    const pc = new RTCPeerConnection({ iceServers });
    const socket = getSocketClient();

    remoteStreamRef.current = new MediaStream();
    if (remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = remoteStreamRef.current;
    }

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => {
        pc.addTrack(track, localStreamRef.current);
      });
    }

    pc.ontrack = (event) => {
      event.streams[0]?.getTracks().forEach((track) => {
        remoteStreamRef.current?.addTrack(track);
      });
      if (remoteVideoRef.current && remoteStreamRef.current) {
        remoteVideoRef.current.srcObject = remoteStreamRef.current;
      }
    };

    pc.onicecandidate = (event) => {
      if (event.candidate && socket) {
        socket.emit("call:ice-candidate", {
          conversationId,
          callId,
          candidate: event.candidate,
        });
      }
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "connected") {
        setCallState("connected");
      } else if (["failed", "disconnected", "closed"].includes(pc.connectionState)) {
        if (callStateRef.current === "connected") {
          onToast?.("Video call disconnected.", "info");
          cleanupCall();
        }
      }
    };

    pcRef.current = pc;
    return pc;
  }, [cleanupCall, onToast]);

  const flushPendingCandidates = async (pc) => {
    while (pendingCandidatesRef.current.length > 0) {
      const cand = pendingCandidatesRef.current.shift();
      try {
        await pc.addIceCandidate(new RTCIceCandidate(cand));
      } catch {
        // Ignore stale candidates after renegotiation
      }
    }
  };

  const handleStartCall = async () => {
    if (!activeConversation || activeConversation.mode !== "provider_live") {
      onToast?.("Connect to a live conversation before starting a video call.", "error");
      return;
    }
    const socket = getSocketClient();
    if (!socket || !isSocketSupported()) {
      onToast?.(
        "Real-time video calling requires a persistent Socket.io backend connection.",
        "error"
      );
      return;
    }

    const callId = `${activeConversation._id}-${Date.now()}`;
    const peerName =
      currentUser?.role === "customer"
        ? activeConversation.organizationId?.name || "Service Provider"
        : activeConversation.customerId?.name || "Customer";

    try {
      await acquireLocalMedia();
      setCallMeta({
        callId,
        conversationId: activeConversation._id,
        peerName,
        callType: "video",
      });
      setCallState("outgoing");

      socket.emit(
        "call:initiate",
        {
          conversationId: activeConversation._id,
          callId,
          callType: "video",
        },
        (ack) => {
          if (ack && !ack.ok) {
            onToast?.(ack.error || "Unable to start video call.", "error");
            cleanupCall();
          }
        }
      );

      ringTimerRef.current = setTimeout(() => {
        if (callStateRef.current === "outgoing") {
          socket.emit("call:end", { conversationId: activeConversation._id, callId });
          socket.emit("call:missed", {
            conversationId: activeConversation._id,
            callId,
            callType: "video",
          });
          onToast?.("No answer. Missed call notification sent.", "info");
          cleanupCall();
        }
      }, 30000);
    } catch (err) {
      onToast?.(err.message || "Could not access camera or microphone.", "error");
      cleanupCall();
    }
  };

  const handleAcceptIncoming = async () => {
    const meta = callMetaRef.current;
    const socket = getSocketClient();
    if (!meta || !socket) return;

    try {
      await acquireLocalMedia();
      await createPeerConnection(meta.conversationId, meta.callId);
      setCallState("connecting");
      socket.emit("call:accept", {
        conversationId: meta.conversationId,
        callId: meta.callId,
      });
    } catch (err) {
      onToast?.(err.message || "Camera/microphone permission denied.", "error");
      socket.emit("call:reject", {
        conversationId: meta.conversationId,
        callId: meta.callId,
        reason: "media_error",
      });
      cleanupCall();
    }
  };

  const handleRejectIncoming = () => {
    const meta = callMetaRef.current;
    const socket = getSocketClient();
    if (meta && socket) {
      socket.emit("call:reject", {
        conversationId: meta.conversationId,
        callId: meta.callId,
        reason: "declined",
      });
    }
    cleanupCall();
  };

  const handleEndCall = () => {
    const meta = callMetaRef.current;
    const socket = getSocketClient();
    if (meta && socket) {
      socket.emit("call:end", {
        conversationId: meta.conversationId,
        callId: meta.callId,
      });
      if (callStateRef.current === "outgoing") {
        socket.emit("call:missed", {
          conversationId: meta.conversationId,
          callId: meta.callId,
          callType: "video",
        });
      }
    }
    cleanupCall();
  };

  const toggleMic = () => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const nextMuted = !micMuted;
    stream.getAudioTracks().forEach((track) => {
      track.enabled = !nextMuted;
    });
    setMicMuted(nextMuted);
  };

  const toggleCamera = () => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const nextOff = !camOff;
    stream.getVideoTracks().forEach((track) => {
      track.enabled = !nextOff;
    });
    setCamOff(nextOff);
  };

  // Attach local & remote MediaStreams whenever the video modal mounts
  useEffect(() => {
    if (callState === "idle" || callState === "incoming") return;
    if (localVideoRef.current && localStreamRef.current) {
      localVideoRef.current.srcObject = localStreamRef.current;
    }
    if (remoteVideoRef.current && remoteStreamRef.current) {
      remoteVideoRef.current.srcObject = remoteStreamRef.current;
    }
  }, [callState]);

  // Listen for WebRTC signaling events on Socket.io
  useEffect(() => {
    if (!currentUser) return;
    const socket = getSocketClient();
    if (!socket) return;

    const onIncoming = (payload) => {
      if (callStateRef.current !== "idle") {
        socket.emit("call:reject", {
          conversationId: payload.conversationId,
          callId: payload.callId,
          reason: "busy",
        });
        return;
      }
      setCallMeta({
        callId: payload.callId,
        conversationId: payload.conversationId,
        peerName: payload.fromName || "Caller",
        callType: payload.callType || "video",
      });
      setCallState("incoming");
    };

    const onAccepted = async (payload) => {
      const meta = callMetaRef.current;
      if (!meta || payload.callId !== meta.callId) return;
      if (ringTimerRef.current) {
        clearTimeout(ringTimerRef.current);
        ringTimerRef.current = null;
      }

      try {
        setCallState("connecting");
        const pc = await createPeerConnection(meta.conversationId, meta.callId);
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        socket.emit("call:offer", {
          conversationId: meta.conversationId,
          callId: meta.callId,
          sdp: offer,
        });
      } catch (err) {
        onToast?.(err.message || "Failed to establish video connection.", "error");
        cleanupCall();
      }
    };

    const onOffer = async (payload) => {
      const meta = callMetaRef.current;
      if (!meta || payload.callId !== meta.callId || !pcRef.current) return;

      try {
        await pcRef.current.setRemoteDescription(new RTCSessionDescription(payload.sdp));
        await flushPendingCandidates(pcRef.current);
        const answer = await pcRef.current.createAnswer();
        await pcRef.current.setLocalDescription(answer);
        socket.emit("call:answer", {
          conversationId: meta.conversationId,
          callId: meta.callId,
          sdp: answer,
        });

        const code = await computeSafetyCode(answer.sdp, payload.sdp.sdp);
        if (code) setSafetyCode(code);
        setCallState("connected");
      } catch (err) {
        onToast?.(err.message || "Error answering video call.", "error");
        cleanupCall();
      }
    };

    const onAnswer = async (payload) => {
      const meta = callMetaRef.current;
      if (!meta || payload.callId !== meta.callId || !pcRef.current) return;

      try {
        await pcRef.current.setRemoteDescription(new RTCSessionDescription(payload.sdp));
        await flushPendingCandidates(pcRef.current);

        const code = await computeSafetyCode(
          pcRef.current.localDescription?.sdp,
          payload.sdp.sdp
        );
        if (code) setSafetyCode(code);
        setCallState("connected");
      } catch (err) {
        onToast?.(err.message || "Error finalizing video connection.", "error");
        cleanupCall();
      }
    };

    const onIceCandidate = async (payload) => {
      const meta = callMetaRef.current;
      if (!meta || payload.callId !== meta.callId || !payload.candidate) return;

      const pc = pcRef.current;
      if (pc && pc.remoteDescription) {
        try {
          await pc.addIceCandidate(new RTCIceCandidate(payload.candidate));
        } catch {
          // Ignore stale candidates
        }
      } else {
        pendingCandidatesRef.current.push(payload.candidate);
      }
    };

    const onRejected = (payload) => {
      const meta = callMetaRef.current;
      if (!meta || payload.callId !== meta.callId) return;
      onToast?.(
        payload.reason === "busy" ? "User is currently on another call." : "Call declined.",
        "info"
      );
      cleanupCall();
    };

    const onEnded = (payload) => {
      const meta = callMetaRef.current;
      if (!meta || payload.callId !== meta.callId) return;
      onToast?.("Video call ended.", "info");
      cleanupCall();
    };

    socket.on("call:incoming", onIncoming);
    socket.on("call:accepted", onAccepted);
    socket.on("call:offer", onOffer);
    socket.on("call:answer", onAnswer);
    socket.on("call:ice-candidate", onIceCandidate);
    socket.on("call:rejected", onRejected);
    socket.on("call:ended", onEnded);

    return () => {
      socket.off("call:incoming", onIncoming);
      socket.off("call:accepted", onAccepted);
      socket.off("call:offer", onOffer);
      socket.off("call:answer", onAnswer);
      socket.off("call:ice-candidate", onIceCandidate);
      socket.off("call:rejected", onRejected);
      socket.off("call:ended", onEnded);
    };
  }, [currentUser, cleanupCall, createPeerConnection, onToast]);

  const canCall = activeConversation?.mode === "provider_live";

  return (
    <>
      {canCall && (
        <Button
          size="sm"
          variant="secondary"
          onClick={handleStartCall}
          disabled={callState !== "idle"}
        >
          <VideoIcon className="w-3.5 h-3.5" />
          <span>Video Call</span>
        </Button>
      )}

      {/* Incoming Call Modal */}
      {callState === "incoming" && callMeta && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-3xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#161B22] p-6 text-center shadow-2xl space-y-5">
            <div className="mx-auto w-14 h-14 rounded-full bg-[#0FB5A6]/15 text-[#0FB5A6] flex items-center justify-center animate-pulse">
              <VideoIcon className="w-7 h-7" />
            </div>
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-[#0FB5A6]">
                Incoming Encrypted Video Call
              </div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white mt-1">
                {callMeta.peerName}
              </h3>
              <p className="text-xs text-slate-500 mt-1 flex items-center justify-center gap-1">
                <ShieldIcon className="w-3.5 h-3.5 text-emerald-500" />
                <span>Peer-to-peer DTLS-SRTP encrypted</span>
              </p>
            </div>
            <div className="flex items-center justify-center gap-3 pt-2">
              <Button variant="danger" onClick={handleRejectIncoming}>
                Decline
              </Button>
              <Button onClick={handleAcceptIncoming}>Accept Call</Button>
            </div>
          </div>
        </div>
      )}

      {/* Active / Outgoing Video Call Overlay */}
      {(callState === "outgoing" ||
        callState === "connecting" ||
        callState === "connected") &&
        callMeta && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md">
            <div className="w-full max-w-3xl rounded-3xl border border-slate-800 bg-[#0D1117] text-white shadow-2xl overflow-hidden flex flex-col">
              {/* Top Bar */}
              <div className="px-5 py-3.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-bold">{callMeta.peerName}</div>
                  <div className="text-[11px] text-slate-400">
                    {callState === "outgoing"
                      ? "Ringing..."
                      : callState === "connecting"
                        ? "Establishing encrypted P2P connection..."
                        : `Connected • ${formatDuration(elapsedSeconds)}`}
                  </div>
                </div>
                <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 px-3 py-1 text-[11px] text-emerald-300 font-medium">
                  <ShieldIcon className="w-3.5 h-3.5" />
                  <span>
                    {safetyCode
                      ? `E2E DTLS-SRTP • ${safetyCode}`
                      : "E2E DTLS-SRTP Encrypted"}
                  </span>
                </div>
              </div>

              {/* Video Stage */}
              <div className="relative bg-black aspect-video w-full flex items-center justify-center overflow-hidden">
                <video
                  ref={remoteVideoRef}
                  autoPlay
                  playsInline
                  className="w-full h-full object-cover"
                />
                {callState !== "connected" && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-900/75 text-center px-4">
                    <div className="w-16 h-16 rounded-full bg-[#0FB5A6]/20 text-[#0FB5A6] flex items-center justify-center mb-3 animate-pulse">
                      <VideoIcon className="w-8 h-8" />
                    </div>
                    <p className="text-sm font-semibold">
                      {callState === "outgoing"
                        ? `Calling ${callMeta.peerName}...`
                        : "Connecting secure video stream..."}
                    </p>
                  </div>
                )}

                {/* Local Picture-in-Picture */}
                <video
                  ref={localVideoRef}
                  autoPlay
                  muted
                  playsInline
                  className="absolute bottom-3 right-3 w-32 sm:w-44 aspect-video rounded-2xl border-2 border-slate-700 bg-slate-900 object-cover shadow-xl"
                />
              </div>

              {/* Call Controls */}
              <div className="px-5 py-4 bg-[#161B22] border-t border-slate-800 flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={toggleMic}
                  aria-label={micMuted ? "Unmute microphone" : "Mute microphone"}
                  className={`p-3 rounded-full transition-colors cursor-pointer ${
                    micMuted
                      ? "bg-rose-500/20 text-rose-400 border border-rose-500/40"
                      : "bg-slate-800 text-slate-200 hover:bg-slate-700"
                  }`}
                >
                  {micMuted ? (
                    <MicOffIcon className="w-5 h-5" />
                  ) : (
                    <MicIcon className="w-5 h-5" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={toggleCamera}
                  aria-label={camOff ? "Turn camera on" : "Turn camera off"}
                  className={`p-3 rounded-full transition-colors cursor-pointer ${
                    camOff
                      ? "bg-rose-500/20 text-rose-400 border border-rose-500/40"
                      : "bg-slate-800 text-slate-200 hover:bg-slate-700"
                  }`}
                >
                  {camOff ? (
                    <VideoOffIcon className="w-5 h-5" />
                  ) : (
                    <VideoIcon className="w-5 h-5" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleEndCall}
                  aria-label="End call"
                  className="px-5 py-3 rounded-full bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <PhoneOffIcon className="w-4 h-4" />
                  <span>End Call</span>
                </button>
              </div>
            </div>
          </div>
        )}
    </>
  );
}
